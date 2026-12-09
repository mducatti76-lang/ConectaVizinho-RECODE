import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { createAuthService } from '../src/services/auth.js'
import { createUsuarioService } from '../src/services/usuarios.js'
import { validarUsuario, valoresUsuario } from '../src/usuarios/dadosUsuario.js'

const rota = '/api/admin/usuarios'
const hoje = new Date(2026, 11, 1)
const condominio = { id: 42, nome: 'Residencial de Teste', logradouro: 'Rua de Teste', numero: '10' }
const condominios = [condominio]
const dados = {
  nome: 'Moradora de Teste', email: 'moradora@example.test', celular: null,
  apartamento: '21', bloco: 'B', dataNascimento: '1966-12-01', perfil: 'RECEBEDOR',
  condominioId: 42, disponivel: true, sugestaoHorarios: 'Após as 18h', ativo: true,
}
const usuario = { id: 7, ...dados, criadoEm: '2026-12-01T10:00:00' }
const senha = 'senha-ficticia'
const csrf = (token) => [200, { token, headerName: 'X-CSRF-TOKEN' }]

function comApiSimulada(...etapas) {
  const chamadas = []
  const auth = createAuthService(async (url, opcoes) => {
    chamadas.push({ url, ...opcoes })
    const etapa = etapas.shift()
    if (etapa instanceof Error) throw etapa
    const [status, resposta] = etapa
    return status === 204 ? new Response(null, { status }) : Response.json(resposta, { status })
  })
  return { api: createUsuarioService(auth), chamadas, etapas }
}

test('lista, consulta, cadastra, edita a situação e exclui pela API com sessão e CSRF', async () => {
  const inativo = { ...usuario, ativo: false }
  const { api, chamadas, etapas } = comApiSimulada(
    [200, [usuario]], [200, usuario], csrf('teste'), [201, usuario], [200, inativo], [200, usuario], [204],
  )

  assert.deepEqual(await api.listar(), [usuario])
  assert.deepEqual(await api.consultar(7), usuario)
  assert.deepEqual(await api.cadastrar({ ...dados, senha }), usuario)
  assert.deepEqual(await api.atualizar(7, { ...dados, ativo: false }), inativo)
  assert.deepEqual(await api.atualizar(7, dados), usuario)
  assert.equal(await api.excluir(7), undefined)
  assert.deepEqual(chamadas.map(({ method = 'GET', url }) => [method, url]), [
    ['GET', rota], ['GET', rota + '/7'], ['GET', '/api/auth/csrf'],
    ['POST', rota], ['PUT', rota + '/7'], ['PUT', rota + '/7'], ['DELETE', rota + '/7'],
  ])
  assert.ok(chamadas.every(({ credentials, cache }) => credentials === 'include' && cache === 'no-store'))
  assert.ok(chamadas.slice(3).every(({ headers }) => headers['X-CSRF-TOKEN'] === 'teste'))
  assert.deepEqual(JSON.parse(chamadas[3].body), { ...dados, senha })
  assert.deepEqual(JSON.parse(chamadas[4].body), { ...dados, ativo: false })
  assert.deepEqual(JSON.parse(chamadas[5].body), dados)
  assert.equal(chamadas[6].body, undefined)
  assert.equal(etapas.length, 0)
})

test('apresenta os campos de um 400 e distingue duplicidade, vínculos e conflito genérico', async () => {
  const { api } = comApiSimulada(csrf('teste'),
    [400, { erro: 'dados_invalidos', campos: { dataNascimento: 'Idade inválida.', condominioId: 'Condomínio não encontrado.', detalheInterno: 'Ignorar' } }],
    [409, { erro: 'email_ja_cadastrado' }],
    [409, { erro: 'usuario_com_vinculos' }],
    [409, { erro: 'dados_conflitantes' }],
  )
  await assert.rejects(api.cadastrar({ ...dados, senha }), {
    code: 'validacao', campos: { dataNascimento: 'Idade inválida.', condominioId: 'Condomínio não encontrado.' },
  })
  await assert.rejects(api.atualizar(7, dados), {
    code: 'email_duplicado', campos: { email: 'Já existe um usuário com este e-mail.' },
  })
  await assert.rejects(api.excluir(7), { code: 'vinculado' })
  await assert.rejects(api.atualizar(7, dados), { code: 'conflito' })
})

test('trata 401, 403 e 404 e reaproveita uma única renovação de CSRF após rejeição', async () => {
  const { api, chamadas } = comApiSimulada([401, {}], [403, {}], [404, {}],
    csrf('antigo'), [403, {}], csrf('novo'), [204], [401, {}])
  await assert.rejects(api.listar(), { code: 'sessao' })
  await assert.rejects(api.listar(), { code: 'acesso' })
  await assert.rejects(api.consultar(7), { code: 'nao_encontrado' })
  await api.excluir(7)
  assert.equal(chamadas[4].headers['X-CSRF-TOKEN'], 'antigo')
  assert.equal(chamadas[6].headers['X-CSRF-TOKEN'], 'novo')
  await assert.rejects(api.atualizar(7, dados), { code: 'sessao' })
  assert.equal(chamadas.length, 8)
})

test('não repete escrita depois de falha de conexão', async () => {
  const { api, chamadas } = comApiSimulada(csrf('teste'), new TypeError('Falha simulada'))
  await assert.rejects(api.cadastrar({ ...dados, senha }), { code: 'indisponivel' })
  assert.deepEqual(chamadas.map(({ url }) => url), ['/api/auth/csrf', rota])
})

test('a API do frontend descarta credenciais inesperadas e exclui administradores das respostas', async () => {
  const administrador = { ...usuario, id: 8, perfil: 'ADMINISTRADOR' }
  const { api } = comApiSimulada(
    [200, [{ ...usuario, senha, senhaHash: 'hash-ficticio' }, administrador]], [200, administrador],
  )
  assert.deepEqual(await api.listar(), [usuario])
  await assert.rejects(api.consultar(8), { code: 'indisponivel' })
})

test('valida campos obrigatórios, condomínio existente e perfis de morador', () => {
  const { erros } = validarUsuario(valoresUsuario(), condominios, false, hoje)
  assert.deepEqual(Object.keys(erros).sort(), ['condominioId', 'dataNascimento', 'email', 'nome', 'perfil', 'senha'])
  const invalidos = validarUsuario({
    ...valoresUsuario(usuario), perfil: 'ADMINISTRADOR', condominioId: '500', email: 'inválido',
  }, condominios, true, hoje)
  assert.deepEqual(Object.keys(invalidos.erros).sort(), ['condominioId', 'email', 'perfil'])
})

test('calcula a idade pelo aniversário dos dois perfis e rejeita datas que não existem', () => {
  const valores = valoresUsuario(usuario)
  for (const [perfil, ano, minimo] of [['SOLICITANTE', 2008, 18], ['RECEBEDOR', 1966, 60]]) {
    const naData = validarUsuario({ ...valores, perfil, dataNascimento: `${ano}-12-01` }, condominios, true, hoje)
    assert.deepEqual(naData.erros, {})
    const antes = validarUsuario({ ...valores, perfil, dataNascimento: `${ano}-12-02` }, condominios, true, hoje)
    assert.match(antes.erros.dataNascimento, new RegExp(`${minimo} anos`))
  }
  assert.ok(validarUsuario({ ...valores, dataNascimento: '1966-02-30' }, condominios, true, hoje).erros.dataNascimento)
  assert.ok(validarUsuario({ ...valores, dataNascimento: '2026-12-02' }, condominios, true, hoje).erros.dataNascimento)
})

test('prepara somente campos do DTO e preserva a senha quando a edição fica em branco', () => {
  const valores = valoresUsuario({ ...usuario, senhaHash: 'hash-ficticio' })
  assert.equal(valores.senha, '')
  assert.deepEqual(validarUsuario(valores, condominios, true, hoje), { dados, erros: {} })
  assert.ok(validarUsuario(valores, condominios, false, hoje).erros.senha)
  for (const invalida of ['abcdefg', 'á'.repeat(37)]) {
    assert.ok(validarUsuario({ ...valores, senha: invalida }, condominios, false, hoje).erros.senha)
  }
  const resultado = validarUsuario({
    ...valores, perfil: 'SOLICITANTE', ativo: false, senha: ' senha-ficticia ',
  }, condominios, false, hoje)
  assert.deepEqual(resultado, {
    dados: { ...dados, perfil: 'SOLICITANTE', disponivel: false, sugestaoHorarios: null, ativo: false, senha: ' senha-ficticia ' },
    erros: {},
  })
})

let servidor
let componentes

before(async () => {
  servidor = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom' })
  const [area, gestao, form] = await Promise.all([
    servidor.ssrLoadModule('/src/components/AuthenticatedArea.jsx'),
    servidor.ssrLoadModule('/src/components/UsuariosAdmin.jsx'),
    servidor.ssrLoadModule('/src/components/UsuarioForm.jsx'),
  ])
  componentes = { Area: area.default, Form: form.default, ...gestao }
})

after(async () => {
  await servidor?.close()
})

const renderizar = (componente, props) => renderToStaticMarkup(createElement(componente, props))

test('mostra Gerenciar usuários apenas ao administrador na área autenticada', () => {
  for (const perfil of ['ADMINISTRADOR', 'SOLICITANTE', 'RECEBEDOR']) {
    const html = renderizar(componentes.Area, { usuario: { nome: 'Conta de teste', perfil } })
    assert.equal(html.includes('Gerenciar usuários'), perfil === 'ADMINISTRADOR')
    assert.equal(html.includes('Gerenciar condomínios'), perfil === 'ADMINISTRADOR')
  }
})

test('renderiza listagem e detalhes com condomínio, situação e dados do recebedor', () => {
  const lista = renderizar(componentes.ListaUsuarios, { lista: [{ ...usuario, ativo: false }], condominios })
  for (const texto of [usuario.nome, usuario.email, 'Recebedor', condominio.nome, 'Inativo', 'Consultar', 'Editar', 'Excluir']) {
    assert.ok(lista.includes(texto), texto)
  }
  const detalhe = renderizar(componentes.DetalhesUsuario, {
    usuario: { ...usuario, senhaHash: 'hash-ficticio' }, condominios,
  })
  for (const texto of ['01/12/1966', 'Disponível', 'Após as 18h', 'Ativo', condominio.nome]) {
    assert.ok(detalhe.includes(texto), texto)
  }
  assert.doesNotMatch(detalhe, /senha|hash-ficticio/)
})

test('renderiza o formulário com condomínios, perfis de morador, erros por campo e senha só exigida no cadastro', () => {
  const cadastro = renderizar(componentes.Form, { condominios })
  assert.match(cadastro, /<option value="42">Residencial de Teste/)
  assert.match(cadastro, /value="SOLICITANTE"/)
  assert.match(cadastro, /value="RECEBEDOR"/)
  assert.doesNotMatch(cadastro, /ADMINISTRADOR|Sugestão de horários/)
  assert.match(cadastro, /<input(?=[^>]*name="senha")(?=[^>]*type="password")[^>]*required/)

  const edicao = renderizar(componentes.Form, {
    usuario: { ...usuario, senhaHash: 'hash-ficticio' },
    condominios,
    errosApi: { email: 'Já existe um usuário com este e-mail.' },
  })
  assert.match(edicao, /<option value="42" selected=""/)
  assert.match(edicao, /Nova senha \(opcional\)/)
  assert.match(edicao, /Sugestão de horários/)
  assert.match(edicao, /aria-describedby="usuario-email-ajuda"/)
  assert.match(edicao, /id="usuario-email-ajuda"[^>]*>Já existe um usuário/)
  assert.doesNotMatch(edicao, /<input(?=[^>]*name="senha")[^>]*required|hash-ficticio/)
})

test('a edição exibe o acesso da conta separado da disponibilidade e usa PUT nas duas transições', async () => {
  const inativo = { ...usuario, ativo: false }
  const { api, chamadas } = comApiSimulada([200, usuario], csrf('teste'), [200, inativo],
    [200, [inativo]], [200, usuario], [200, [usuario]])
  let registro = await api.consultar(usuario.id)

  for (const ativo of [false, true]) {
    const edicao = renderizar(componentes.Form, { usuario: registro, condominios })
    const acesso = edicao.match(/<select[^>]*name="ativo"[^>]*>.*?<\/select>/)?.[0]
    assert.match(edicao, /<label for="usuario-ativo">Acesso à conta<\/label>/)
    assert.match(edicao, /<label for="usuario-disponivel">Disponibilidade para receber encomendas<\/label>/)
    assert.match(acesso, /Ativo \(permite login\)/)
    assert.match(acesso, /Inativo \(bloqueia login\)/)
    assert.ok(acesso.includes(`<option value="${registro.ativo}" selected="">`))

    const atualizacao = validarUsuario({ ...valoresUsuario(registro), ativo }, condominios, true, hoje)
    assert.deepEqual(atualizacao, { dados: { ...dados, ativo }, erros: {} })
    registro = await api.atualizar(registro.id, atualizacao.dados)
    assert.deepEqual(await api.listar(), [{ ...usuario, ativo }])
  }

  const escritas = chamadas.filter(({ method }) => method !== 'GET' && method !== undefined)
  assert.deepEqual(escritas.map(({ url, method, body, headers }) => ({
    url, method, dados: JSON.parse(body), csrf: headers['X-CSRF-TOKEN'],
  })), [false, true].map((ativo) => ({
    url: rota + '/7', method: 'PUT', dados: { ...dados, ativo }, csrf: 'teste',
  })))
})
