import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { createAuthService } from '../src/services/auth.js'
import { createSolicitacaoService } from '../src/services/solicitacoes.js'
import { acoesPermitidas, recarregarAposConflito, validarSolicitacao } from '../src/solicitacoes/dadosSolicitacao.js'

const rota = '/api/solicitacoes'
const solicitante = { id: 1, nome: 'Ana Solicitante', perfil: 'SOLICITANTE' }
const recebedor = { id: 2, nome: 'Rui Recebedor', perfil: 'RECEBEDOR' }
const participantes = [{ id: 2, nome: recebedor.nome }, { id: 3, nome: 'Outro Recebedor' }]
const dados = { recebedorId: 2, descricao: 'Caixa de livros', dataPrevista: '2027-01-20' }
const pedido = {
  id: 10,
  solicitante: { id: solicitante.id, nome: solicitante.nome },
  recebedor: participantes[0],
  descricao: dados.descricao,
  dataPrevista: dados.dataPrevista,
  status: 'PENDENTE',
  criadoEm: '2026-12-01T10:00:00',
  atualizadoEm: '2026-12-01T10:00:00',
}
const comStatus = (status) => ({ ...pedido, status })
const csrf = (token) => [200, { token, headerName: 'X-CSRF-TOKEN' }]

function comApiSimulada(...etapas) {
  const chamadas = []
  const transporte = createAuthService(async (url, opcoes) => {
    chamadas.push({ url, ...opcoes })
    const etapa = etapas.shift()
    if (etapa instanceof Error) throw etapa
    assert.ok(etapa, `Requisição inesperada: ${opcoes.method} ${url}`)
    const [status, resposta] = etapa
    return status === 204 ? new Response(null, { status }) : Response.json(resposta, { status })
  })
  return { api: createSolicitacaoService(transporte), chamadas, etapas }
}

test('lista, consulta, cadastra, edita e exclui com o contrato e CSRF existentes', async () => {
  const atualizacao = { ...dados, descricao: 'Uma caixa pequena', dataPrevista: null }
  const editado = { ...pedido, descricao: atualizacao.descricao, dataPrevista: null }
  const { api, chamadas, etapas } = comApiSimulada(
    [200, participantes], [200, []], csrf('protecao'), [201, pedido], [200, pedido], [200, editado], [204],
  )
  assert.deepEqual(await api.listarRecebedoresDisponiveis(), participantes)
  assert.deepEqual(await api.listar(), [])
  assert.deepEqual(await api.cadastrar({ ...dados, solicitanteId: 9, status: 'ACEITA' }), pedido)
  assert.deepEqual(await api.consultar(10), pedido)
  assert.deepEqual(await api.atualizar(10, { ...atualizacao, status: 'RECEBIDA' }), editado)
  assert.equal(await api.excluir(10), undefined)
  assert.deepEqual(chamadas.map(({ method = 'GET', url }) => [method, url]), [
    ['GET', rota + '/recebedores-disponiveis'], ['GET', rota], ['GET', '/api/auth/csrf'],
    ['POST', rota], ['GET', rota + '/10'], ['PUT', rota + '/10'], ['DELETE', rota + '/10'],
  ])
  assert.ok(chamadas.every(({ credentials, cache }) => credentials === 'include' && cache === 'no-store'))
  assert.ok([3, 5, 6].every((i) => chamadas[i].headers['X-CSRF-TOKEN'] === 'protecao'))
  assert.deepEqual(JSON.parse(chamadas[3].body), dados)
  assert.deepEqual(JSON.parse(chamadas[5].body), atualizacao)
  assert.equal(chamadas[6].body, undefined)
  assert.equal(etapas.length, 0)
})

test('envia cada transição à sua rota e usa o status retornado', async () => {
  const transicoes = [
    ['aceitar', 'ACEITA'], ['confirmar-recebimento', 'RECEBIDA'],
    ['confirmar-retirada', 'CONCLUIDA'], ['recusar', 'RECUSADA'],
  ]
  const { api, chamadas } = comApiSimulada(csrf('teste'), ...transicoes.map(([, status]) => [200, comStatus(status)]))
  for (const [acao, status] of transicoes) assert.deepEqual(await api.transicionar(10, acao), comStatus(status))
  assert.deepEqual(chamadas.slice(1).map(({ method, url, body }) => [method, url, body]), transicoes.map(
    ([acao]) => ['POST', `${rota}/10/${acao}`, undefined],
  ))
  await assert.rejects(api.transicionar(10, 'editar'), { code: 'validacao' })
  assert.equal(chamadas.length, 5)
})

test('reconcilia 409 de status consultando a lista e encerra edição obsoleta', async () => {
  const aceito = comStatus('ACEITA')
  const { api, chamadas } = comApiSimulada(csrf('teste'), [409, { erro: 'estado_invalido' }], [200, [aceito]])
  await assert.rejects(api.atualizar(10, dados), { code: 'estado_invalido', status: 409 })
  assert.deepEqual(await recarregarAposConflito(api, solicitante, { modo: 'edicao', registro: pedido }), {
    lista: [aceito], tela: { modo: 'detalhe', registro: aceito },
  })
  assert.deepEqual(chamadas.map(({ method = 'GET', url }) => [method, url]), [
    ['GET', '/api/auth/csrf'], ['PUT', rota + '/10'], ['GET', rota],
  ])
  assert.deepEqual(acoesPermitidas(solicitante, aceito), [])
})

test('atualiza opções após 409 de elegibilidade e mantém formulário pendente', async () => {
  const { api, chamadas } = comApiSimulada(csrf('teste'), [409, { erro: 'participantes_inelegiveis' }],
    [200, [pedido]], [200, [participantes[0]]])
  await assert.rejects(api.atualizar(10, { ...dados, recebedorId: 3 }), { code: 'participantes_inelegiveis', status: 409 })
  assert.deepEqual(await recarregarAposConflito(api, solicitante, { modo: 'edicao', registro: pedido }), {
    lista: [pedido], tela: { modo: 'edicao', registro: pedido, recebedores: [participantes[0]] },
  })
  assert.deepEqual(chamadas.slice(2).map(({ method, url }) => [method, url]), [
    ['GET', rota], ['GET', rota + '/recebedores-disponiveis'],
  ])
})

test('conflito no aceite recarrega o histórico sem consultar opções de seleção', async () => {
  const { api, chamadas } = comApiSimulada(csrf('teste'), [409, { erro: 'solicitacao_concorrente' }],
    [200, [comStatus('RECUSADA')]])
  await assert.rejects(api.transicionar(10, 'aceitar'), { code: 'solicitacao_concorrente', status: 409 })
  const atual = await recarregarAposConflito(api, recebedor, { modo: 'confirmacao', registro: pedido })
  assert.equal(atual.tela.modo, 'detalhe')
  assert.deepEqual(acoesPermitidas(recebedor, atual.tela.registro), [])
  assert.equal(chamadas.at(-1).url, rota)
})

test('valida os campos e mantém a data opcional no formato do backend', () => {
  assert.deepEqual(validarSolicitacao({
    ...dados, descricao: '  Caixa de livros  ', recebedorId: '2', dataPrevista: '',
  }, participantes), { dados: { ...dados, dataPrevista: null }, erros: {} })
  assert.deepEqual(Object.keys(validarSolicitacao({
    recebedorId: '', descricao: ' ', dataPrevista: '2027-02-30',
  }, participantes).erros), ['recebedorId', 'descricao', 'dataPrevista'])
  assert.ok(validarSolicitacao({ ...dados, descricao: 'x'.repeat(501) }, participantes).erros.descricao)
  assert.ok(validarSolicitacao({ ...dados, dataPrevista: '0999-12-31' }, participantes).erros.dataPrevista)
})

let servidor
let componentes

before(async () => {
  servidor = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom' })
  const [area, gestao, form] = await Promise.all([
    servidor.ssrLoadModule('/src/components/AuthenticatedArea.jsx'),
    servidor.ssrLoadModule('/src/components/SolicitacoesArea.jsx'),
    servidor.ssrLoadModule('/src/components/SolicitacaoForm.jsx'),
  ])
  componentes = { Area: area.default, Form: form.default, ...gestao }
})

after(async () => {
  await servidor?.close()
})

const renderizar = (componente, props) => renderToStaticMarkup(createElement(componente, props))

test('monta a área correta de cada perfil, com logout', () => {
  const htmlSolicitante = renderizar(componentes.Area, { usuario: solicitante })
  const htmlRecebedor = renderizar(componentes.Area, { usuario: recebedor })
  const htmlAdmin = renderizar(componentes.Area, { usuario: { perfil: 'ADMINISTRADOR', nome: 'Pessoa Administradora' } })
  const menu = htmlSolicitante.match(/<nav class="sidebar-nav">(.*?)<\/nav>/)?.[1]
  assert.ok(menu)
  assert.deepEqual([...menu.matchAll(/<button[^>]*>([^<]+)<\/button>/g)].map(([, rotulo]) => rotulo), [
    'Visão geral', 'Nova solicitação', 'Meus pedidos', 'Histórico',
  ])
  assert.match(menu, /aria-current="page">Visão geral/)
  assert.equal([...menu.matchAll(/aria-current="page"/g)].length, 1)
  assert.match(htmlSolicitante, /Ana Solicitante.*solicitacoes-titulo[^>]*>Visão geral.*aria-label="Acesso rápido"/)
  assert.match(htmlRecebedor, /Rui Recebedor.*Solicitações recebidas/)
  assert.doesNotMatch(htmlRecebedor, /Nova solicitação|Meus pedidos/)
  for (const html of [htmlSolicitante, htmlRecebedor]) {
    assert.match(html, />Sair</)
    assert.doesNotMatch(html, /Gerenciar usuários|Gerenciar condomínios/)
  }
  assert.match(htmlAdmin, /Gerenciar usuários/)
  assert.doesNotMatch(htmlAdmin, /Nova solicitação|Meus pedidos|>Histórico<|Solicitações recebidas/)
})

test('separa pedidos em andamento de histórico e oferece apenas filtros da seção', () => {
  const status = ['PENDENTE', 'ACEITA', 'RECEBIDA', 'CONCLUIDA', 'RECUSADA']
  const lista = status.map((valor, id) => ({ ...comStatus(valor), id: id + 10 }))
  const renderizarSecao = (secao, filtro = 'TODAS') => renderizar(componentes.ListaSolicitante, {
    secao, lista, filtro, usuario: solicitante,
  })
  const ids = (html) => [...html.matchAll(/aria-label="Consultar solicitação (\d+)"/g)].map(([, id]) => Number(id))
  const opcoes = (html) => [...html.matchAll(/<option value="([A-Z]+)"/g)].map(([, valor]) => valor)

  const pedidos = renderizarSecao('pedidos')
  assert.deepEqual(ids(pedidos), [10, 11, 12])
  assert.deepEqual(opcoes(pedidos), ['TODAS', 'PENDENTE', 'ACEITA', 'RECEBIDA'])
  assert.deepEqual(ids(renderizarSecao('pedidos', 'RECEBIDA')), [12])
  const historico = renderizarSecao('historico')
  assert.deepEqual(ids(historico), [13, 14])
  assert.deepEqual(opcoes(historico), ['TODAS', 'CONCLUIDA', 'RECUSADA'])
  assert.deepEqual(ids(renderizarSecao('historico', 'RECUSADA')), [14])
})

test('distingue uma seção vazia de um filtro sem resultados', () => {
  const renderizarSecao = (secao, lista, filtro = 'TODAS') => renderizar(componentes.ListaSolicitante, {
    secao, lista, filtro, usuario: solicitante,
  })
  assert.match(renderizarSecao('pedidos', [comStatus('CONCLUIDA')]), /Nenhuma solicitação em andamento/)
  assert.match(renderizarSecao('historico', [pedido]), /Nenhuma solicitação encerrada no histórico/)
  assert.match(renderizarSecao('pedidos', [pedido], 'ACEITA'), /Nenhuma solicitação encontrada com este status/)
  assert.match(renderizarSecao('historico', [comStatus('RECUSADA')], 'CONCLUIDA'), /Nenhuma solicitação encontrada com este status/)
})

test('renderiza lista e detalhe com status, data e identificação do participante', () => {
  const lista = renderizar(componentes.ListaSolicitacoes, {
    usuario: recebedor, lista: [pedido, { ...comStatus('CONCLUIDA'), id: 11 }],
  })
  assert.match(lista, /Pendente.*Caixa de livros.*Ana Solicitante.*20\/01\/2027/)
  assert.match(lista, /Concluída/)
  const detalhe = renderizar(componentes.DetalhesSolicitacao, { registro: pedido, usuario: recebedor })
  assert.match(detalhe, /Solicitante<\/dt><dd>Ana Solicitante/)
  assert.match(detalhe, /Recebedor<\/dt><dd>Rui Recebedor/)
})

test('mostra somente os botões permitidos pelo perfil, identidade e estado', () => {
  const cenarios = [
    [solicitante, 'PENDENTE', ['Editar', 'Excluir']],
    [solicitante, 'ACEITA', []],
    [solicitante, 'RECEBIDA', ['Confirmar retirada']],
    [recebedor, 'PENDENTE', ['Aceitar', 'Recusar']],
    [recebedor, 'ACEITA', ['Confirmar recebimento']],
    [recebedor, 'RECEBIDA', []],
    [solicitante, 'RECUSADA', []],
    [recebedor, 'RECUSADA', []],
    [solicitante, 'CONCLUIDA', []],
    [recebedor, 'CONCLUIDA', []],
    [{ ...solicitante, id: 9 }, 'PENDENTE', []],
    [{ ...recebedor, perfil: 'SOLICITANTE' }, 'PENDENTE', []],
  ]
  for (const [usuario, status, rotulos] of cenarios) {
    const html = renderizar(componentes.DetalhesSolicitacao, { registro: comStatus(status), usuario })
    assert.deepEqual([...html.matchAll(/<button[^>]*>([^<]+)<\/button>/g)].map((m) => m[1]), rotulos)
  }
})

test('pede confirmação para excluir, aceitar ou recusar e desabilita ações enquanto ocupado', () => {
  for (const [acao, rotulo] of [['excluir', 'exclusão'], ['aceitar', 'aceite'], ['recusar', 'recusa']]) {
    const html = renderizar(componentes.ConfirmacaoSolicitacao, { registro: pedido, acao, bloqueado: true })
    assert.match(html, new RegExp(`<button[^>]*disabled[^>]*>Confirmar ${rotulo}<`))
    assert.match(html, /<button[^>]*disabled[^>]*>Cancelar</)
  }
})

test('formulário usa opções da API e permite manter o recebedor original em edição', () => {
  const cadastro = renderizar(componentes.Form, { recebedores: participantes, errosApi: { descricao: 'Preencha a descrição.' } })
  assert.match(cadastro, /<option value="2">Rui Recebedor<\/option>/)
  assert.match(cadastro, /aria-describedby="solicitacao-descricao-erro"/)
  assert.match(cadastro, /<input[^>]*type="date"/)
  assert.doesNotMatch(cadastro, /name="status"|name="solicitanteId"/)
  const edicao = renderizar(componentes.Form, { registro: pedido, recebedores: [] })
  assert.match(edicao, /<option value="2" selected="">Rui Recebedor \(atual, indisponível\)<\/option>/)
  assert.match(edicao, /Nenhum recebedor disponível no momento/)
  assert.doesNotMatch(edicao, /<button[^>]*disabled[^>]*>Salvar alterações/)
})

test('trata dados inválidos, sessão, permissão e registro inacessível', async () => {
  const { api } = comApiSimulada(csrf('teste'), [400, {
    erro: 'dados_invalidos', campos: { descricao: 'Informe a descrição.', detalheInterno: 'Ignorar' },
  }], [401, {}], [403, {}], [404, {}])
  await assert.rejects(api.cadastrar(dados), { code: 'validacao', campos: { descricao: 'Informe a descrição.' } })
  await assert.rejects(api.listar(), { code: 'sessao' })
  await assert.rejects(api.listar(), { code: 'acesso' })
  await assert.rejects(api.consultar(10), { code: 'nao_encontrada', status: 404 })
})

test('renova CSRF após rejeição e mantém uma única tentativa em falha de rede', async () => {
  const { api, chamadas } = comApiSimulada(csrf('antigo'), [403, {}], csrf('novo'),
    [200, comStatus('ACEITA')], new TypeError('Conexão interrompida'))
  await api.transicionar(10, 'aceitar')
  assert.equal(chamadas[1].headers['X-CSRF-TOKEN'], 'antigo')
  assert.equal(chamadas[3].headers['X-CSRF-TOKEN'], 'novo')
  await assert.rejects(api.cadastrar(dados), { code: 'indisponivel' })
  assert.equal(chamadas.length, 5)
})
