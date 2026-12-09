import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { createAuthService } from '../src/services/auth.js'
import { consultarDisponibilidade } from '../src/services/disponibilidadeRecebedor.js'
import { agruparPedidosRecebedor } from '../src/solicitacoes/navegacaoRecebedor.js'

const usuario = { id: 10, nome: 'Rui Recebedor', perfil: 'RECEBEDOR' }
const solicitante = { id: 20, nome: 'Ana Solicitante' }
const pedido = (id, status, recebedor = usuario) => ({
  id, status, solicitante, recebedor, descricao: `Encomenda ${id}`, dataPrevista: '2027-01-20',
})
const pedidos = [
  pedido(31, 'PENDENTE'), pedido(32, 'ACEITA'), pedido(33, 'RECEBIDA'),
  pedido(34, 'CONCLUIDA'), pedido(35, 'RECUSADA'), pedido(999, 'PENDENTE', { id: 99, nome: 'Outro recebedor' }),
]

let servidor
let componentes

before(async () => {
  servidor = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom' })
  const [area, conteudo, solicitacoes, disponibilidade] = await Promise.all([
    servidor.ssrLoadModule('/src/components/AuthenticatedArea.jsx'),
    servidor.ssrLoadModule('/src/components/RecebedorConteudo.jsx'),
    servidor.ssrLoadModule('/src/components/SolicitacoesArea.jsx'),
    servidor.ssrLoadModule('/src/components/DisponibilidadeRecebedor.jsx'),
  ])
  componentes = { Area: area.default, Conteudo: conteudo.default, ...solicitacoes, ...disponibilidade }
})

after(async () => { await servidor?.close() })

const renderizar = (componente, props) => renderToStaticMarkup(createElement(componente, props))
const ids = (html) => [...html.matchAll(/aria-label="Consultar solicitação (\d+)"/g)].map(([, id]) => Number(id))

function renderizarSecao(secao, lista, filtro = 'TODAS') {
  return renderizar(componentes.Conteudo, { secao, lista, usuario, filtro, Lista: componentes.ListaSolicitacoes })
}

test('separa pedidos pelos cinco status e ignora registros de outro recebedor', () => {
  const grupos = agruparPedidosRecebedor(pedidos, usuario.id)
  assert.deepEqual(grupos, { recebidas: [pedidos[0]], entregas: pedidos.slice(1, 3), historico: pedidos.slice(3, 5) })
})

test('abre a visão geral com os quatro destinos exclusivos do recebedor', () => {
  const html = renderizar(componentes.Area, { usuario })
  const menu = html.match(/<nav class="sidebar-nav">(.*?)<\/nav>/)?.[1]
  assert.ok(menu)
  assert.deepEqual([...menu.matchAll(/<button[^>]*>([^<]+)<\/button>/g)].map(([, titulo]) => titulo), [
    'Visão geral', 'Solicitações recebidas', 'Minhas entregas', 'Histórico',
  ])
  assert.match(menu, /aria-current="page">Visão geral/)
  assert.equal([...menu.matchAll(/aria-current="page"/g)].length, 1)
  assert.match(html, /Olá, Rui!/)
  assert.match(html, /Minha disponibilidade para recebimentos/)
  assert.match(html, /Consultando sua disponibilidade/)
  assert.doesNotMatch(html, /Editar horários|Nova solicitação|Meus pedidos/)
})

test('mostra horários reais e disponibilidade no card apenas para leitura', () => {
  const html = renderizar(componentes.CardDisponibilidadeRecebedor, {
    dados: { disponivel: true, sugestaoHorarios: 'Segunda e quarta, das 14h às 17h' },
  })
  assert.match(html, /Minha disponibilidade para recebimentos/)
  assert.match(html, /Disponível para novas encomendas/)
  assert.match(html, /Segunda e quarta, das 14h às 17h/)
  assert.match(html, /A disponibilidade e os horários são gerenciados pela administração/)
  assert.doesNotMatch(html, /<button|<input|<textarea|<a\s|Editar/)
})

test('distingue indisponibilidade de horários ausentes e mantém horários cadastrados', () => {
  for (const horariosAusentes of [null, '   ']) {
    const html = renderizar(componentes.CardDisponibilidadeRecebedor, {
      dados: { disponivel: false, sugestaoHorarios: horariosAusentes },
    })
    assert.match(html, /Indisponível para novas encomendas/)
    assert.match(html, /Nenhum horário cadastrado/)
    assert.doesNotMatch(html, /conta inativa/i)
  }
  const html = renderizar(componentes.CardDisponibilidadeRecebedor, {
    dados: { disponivel: false, sugestaoHorarios: 'Aos sábados' },
  })
  assert.match(html, /Indisponível para novas encomendas/)
  assert.match(html, /Aos sábados/)
})

test('anuncia carregamento e erro sem exibir status ou horários incorretos', () => {
  const carregando = renderizar(componentes.CardDisponibilidadeRecebedor, {})
  const falha = renderizar(componentes.CardDisponibilidadeRecebedor, { falhou: true })
  assert.match(carregando, /role="status">Consultando sua disponibilidade/)
  assert.match(falha, /role="alert">Não foi possível consultar sua disponibilidade/)
  for (const html of [carregando, falha]) {
    assert.doesNotMatch(html, /para novas encomendas|Nenhum horário cadastrado/)
  }
})

test('consulta a disponibilidade pela sessão existente e sem enviar id', async () => {
  const transporte = createAuthService(async (rota, opcoes) => {
    assert.equal(rota, '/api/recebedor/disponibilidade')
    assert.equal(opcoes.method, 'GET')
    assert.equal(opcoes.credentials, 'include')
    assert.equal(opcoes.cache, 'no-store')
    assert.equal(opcoes.body, undefined)
    return Response.json({ disponivel: false, sugestaoHorarios: null })
  })
  assert.deepEqual(await consultarDisponibilidade(undefined, transporte), { disponivel: false, sugestaoHorarios: null })
})

test('rejeita respostas de erro, inválidas ou sem os campos da disponibilidade', async () => {
  const respostas = [
    [new Response(null, { status: 401 }), { code: 'sessao' }],
    [new Response(null, { status: 503 })],
    [new Response('inválido')],
    [Response.json({ disponivel: false })],
    [Response.json({ disponivel: 'false', sugestaoHorarios: null })],
  ]
  for (const [resposta, erro] of respostas) {
    const transporte = createAuthService(async () => resposta)
    await assert.rejects(consultarDisponibilidade(undefined, transporte), erro)
  }
})

test('resume somente pedidos atribuídos e limita as prévias da visão geral', () => {
  const html = renderizarSecao('geral', [...pedidos, pedido(36, 'PENDENTE'), pedido(37, 'PENDENTE')])
  assert.deepEqual(ids(html), [31, 36, 32, 33])
  assert.match(html, /<dt>Aguardando resposta<\/dt><dd>3<\/dd>/)
  assert.match(html, /<dt>Em andamento<\/dt><dd>2<\/dd>/)
  assert.match(html, /<dt>Encerradas<\/dt><dd>2<\/dd>/)
  assert.doesNotMatch(renderizarSecao('geral', null), /Resumo dos pedidos|Nenhuma entrega em andamento/)
  assert.match(renderizarSecao('geral', []), /<dt>Aguardando resposta<\/dt><dd>0<\/dd>/)
})

test('mostra só os pedidos e filtros do destino ativo, com estados vazios próprios', () => {
  const recebidas = renderizarSecao('recebidas', pedidos)
  assert.deepEqual(ids(recebidas), [31])
  assert.doesNotMatch(recebidas, /Filtrar por status/)
  assert.match(renderizarSecao('recebidas', []), /Nenhuma solicitação aguarda sua resposta/)

  const entregas = renderizarSecao('entregas', pedidos)
  assert.deepEqual(ids(entregas), [32, 33])
  assert.deepEqual(ids(renderizarSecao('entregas', pedidos, 'RECEBIDA')), [33])
  assert.match(renderizarSecao('entregas', [pedidos[1]], 'RECEBIDA'), /Nenhuma solicitação encontrada com este status/)
  assert.match(renderizarSecao('entregas', []), /Nenhuma entrega em andamento/)

  const historico = renderizarSecao('historico', pedidos)
  assert.deepEqual(ids(historico), [34, 35])
  assert.deepEqual(ids(renderizarSecao('historico', pedidos, 'RECUSADA')), [35])
  assert.match(historico, /<dt>Total encerrado<\/dt><dd>2<\/dd>/)
  assert.doesNotMatch(historico, /R\$|ganhos|remuneração|Confirmar recebimento/)
  assert.match(renderizarSecao('historico', []), /Nenhuma solicitação encerrada no histórico/)
  for (const html of [recebidas, entregas, historico]) {
    assert.doesNotMatch(html, /Minha disponibilidade para recebimentos/)
  }
})

test('detalhe identifica a etapa atual e mantém as ações do recebedor por estado', () => {
  for (const [registro, etapa, acoes] of [
    [pedidos[0], 'Pendente', ['Aceitar', 'Recusar']], [pedidos[1], 'Aceita', ['Confirmar recebimento']],
    [pedidos[2], 'Recebida', []], [pedidos[3], 'Concluída', []], [pedidos[4], null, []],
  ]) {
    const html = renderizar(componentes.DetalhesSolicitacao, { registro, usuario })
    assert.deepEqual([...html.matchAll(/<button[^>]*>([^<]+)<\/button>/g)].map(([, rotulo]) => rotulo), acoes)
    assert.match(html, /<h3[^>]*>Orientação<\/h3>/)
    if (etapa) assert.match(html, new RegExp(`aria-current="step"><span[^>]*>\\d</span>${etapa}</li>`))
    else {
      assert.doesNotMatch(html, /aria-current="step"/)
      assert.match(html, /encerrada após a recusa/)
    }
  }
})
