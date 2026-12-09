import assert from 'node:assert/strict'
import test from 'node:test'
import { atualizarListaCondominios, validarCondominio } from '../src/condominios/dadosCondominio.js'
import { createAuthService } from '../src/services/auth.js'
import { createCondominioService } from '../src/services/condominios.js'

const rota = '/api/admin/condominios'
const dados = {
  nome: 'Residencial de Teste',
  cep: '01234056',
  logradouro: 'Rua das Flores',
  numero: '20-B',
  bairro: 'Centro',
  cidade: 'São Paulo',
  uf: 'SP',
}
const condominio = { id: 42, ...dados }
const csrf = (token) => [200, { token, headerName: 'X-TOKEN-DO-SERVIDOR' }]

function comApiSimulada(...etapas) {
  const chamadas = []
  const auth = createAuthService(async (url, options) => {
    chamadas.push({ url, ...options })
    const etapa = etapas.shift()
    if (etapa instanceof Error) throw etapa
    const [status, resposta] = etapa
    return status === 204 ? new Response(null, { status }) : Response.json(resposta, { status })
  })
  return { api: createCondominioService(auth), auth, chamadas, etapas }
}

test('lista, consulta, cadastra, edita e exclui com as rotas e métodos corretos', async () => {
  const dadosAtualizados = { ...dados, nome: 'Nome atualizado' }
  const atualizado = { id: condominio.id, ...dadosAtualizados }
  const { api, chamadas, etapas } = comApiSimulada(
    [200, []], csrf('teste'), [201, condominio], [200, condominio], [200, atualizado], [204],
  )

  assert.deepEqual(await api.listar(), [])
  assert.deepEqual(await api.cadastrar(dados), condominio)
  assert.deepEqual(await api.consultar(42), condominio)
  assert.deepEqual(await api.atualizar(42, dadosAtualizados), atualizado)
  assert.equal(await api.excluir(42), undefined)

  assert.deepEqual(chamadas.map(({ method = 'GET', url }) => [method, url]), [
    ['GET', rota], ['GET', '/api/auth/csrf'], ['POST', rota],
    ['GET', `${rota}/42`], ['PUT', `${rota}/42`], ['DELETE', `${rota}/42`],
  ])
  assert.ok(chamadas.every(({ credentials, cache }) => credentials === 'include' && cache === 'no-store'))
  const [, , cadastro, consulta, edicao, exclusao] = chamadas
  assert.equal(consulta.headers['X-TOKEN-DO-SERVIDOR'], undefined)
  assert.equal(cadastro.headers['Content-Type'], 'application/json')
  assert.deepEqual(JSON.parse(cadastro.body), dados)
  assert.deepEqual(JSON.parse(edicao.body), dadosAtualizados)
  assert.ok([cadastro, edicao, exclusao].every(({ headers }) => headers['X-TOKEN-DO-SERVIDOR'] === 'teste'))
  assert.equal(exclusao.body, undefined)
  assert.equal(etapas.length, 0)
})

test('atualiza a lista a partir dos resultados confirmados pela API, sem consultar de novo', async () => {
  const existente = { ...condominio, id: 30 }
  const editado = { ...condominio, nome: 'Nome atualizado' }
  const { api, chamadas } = comApiSimulada([200, [existente]], csrf('teste'), [201, condominio], [200, editado], [204])

  let lista = await api.listar()
  const criado = await api.cadastrar(dados)
  lista = atualizarListaCondominios(lista, criado.id, criado)
  assert.deepEqual(lista, [existente, condominio])

  const alterado = await api.atualizar(criado.id, dados)
  lista = atualizarListaCondominios(lista, alterado.id, alterado)
  assert.deepEqual(lista, [existente, editado])

  await api.excluir(alterado.id)
  lista = atualizarListaCondominios(lista, alterado.id)
  assert.deepEqual(lista, [existente])
  assert.equal(chamadas.filter(({ method, url }) => url === rota && method === 'GET').length, 1)
})

test('aproveita mensagens de campos conhecidos no 400 e ignora detalhes internos', async () => {
  const { api } = comApiSimulada(csrf('teste'), [400, {
    erro: 'dados_invalidos',
    mensagem: 'detalhe que não deve chegar à tela',
    campos: { cep: 'Informe oito dígitos.', uf: 'Informe duas letras.', stack: 'detalhe interno' },
  }])

  await assert.rejects(api.cadastrar(dados), {
    message: 'validacao',
    code: 'validacao',
    campos: { cep: 'Informe oito dígitos.', uf: 'Informe duas letras.' },
  })
})

test('distingue 401 de 403 e 404 em consultas', async () => {
  const { api, chamadas } = comApiSimulada([401, {}], [403, {}], [404, {}])
  await assert.rejects(api.listar(), { code: 'sessao' })
  await assert.rejects(api.listar(), { code: 'acesso' })
  await assert.rejects(api.consultar(42), { code: 'nao_encontrado' })
  assert.equal(chamadas.length, 3)
})

test('reutiliza a renovação de CSRF da autenticação e limita a repetição após 403', async () => {
  const { api, chamadas } = comApiSimulada(csrf('antigo'), [403, {}], csrf('novo'), [403, {}])
  await assert.rejects(api.excluir(42), { code: 'acesso' })
  assert.equal(chamadas.length, 4)
  assert.equal(chamadas[1].headers['X-TOKEN-DO-SERVIDOR'], 'antigo')
  assert.equal(chamadas[3].headers['X-TOKEN-DO-SERVIDOR'], 'novo')
})

test('usa no CRUD o token gerado no login e descarta esse token quando a sessão expira', async () => {
  const { auth, api, chamadas } = comApiSimulada(
    csrf('anonimo'), [200, { autenticado: true }], csrf('autenticado'),
    [200, { id: 1, nome: 'Pessoa de teste', perfil: 'ADMINISTRADOR' }],
    [201, condominio], [401, {}], csrf('nova-sessao'), [401, {}],
  )

  await auth.login('admin@example.test', 'senha-ficticia')
  await api.cadastrar(dados)
  assert.equal(chamadas[4].headers['X-TOKEN-DO-SERVIDOR'], 'autenticado')
  await assert.rejects(api.listar(), { code: 'sessao' })
  await assert.rejects(api.excluir(42), { code: 'sessao' })
  assert.equal(chamadas[6].url, '/api/auth/csrf')
  assert.equal(chamadas[7].headers['X-TOKEN-DO-SERVIDOR'], 'nova-sessao')
})

test('não envia escrita se a tela for fechada durante a obtenção de CSRF', async () => {
  const controller = new AbortController()
  let chamadas = 0
  const auth = createAuthService(async () => {
    chamadas += 1
    controller.abort()
    return Response.json({ token: 'teste', headerName: 'X-CSRF-TOKEN' })
  })

  await assert.rejects(createCondominioService(auth).cadastrar(dados, controller.signal), {
    code: 'indisponivel',
  })
  assert.equal(chamadas, 1)
})

test('mantém o registro na lista se usuários vinculados bloquearem a exclusão', async () => {
  const { api, chamadas } = comApiSimulada([200, [condominio]], csrf('teste'), [409, {
    erro: 'condominio_com_usuarios_vinculados',
  }])
  const lista = await api.listar()
  const excluirDaLista = async () => {
    await api.excluir(condominio.id)
    return atualizarListaCondominios(lista, condominio.id)
  }

  await assert.rejects(excluirDaLista(), { code: 'vinculado' })
  assert.deepEqual(lista, [condominio])
  assert.equal(chamadas.length, 3)
})

test('trata falha de rede, 503 e resposta incompatível sem exibir informações da API', async () => {
  const { api } = comApiSimulada(new TypeError('detalhe interno'), [503, {}], [200, { erro: 'formato incorreto' }])
  for (let i = 0; i < 3; i += 1) {
    await assert.rejects(api.listar(), { code: 'indisponivel', message: 'indisponivel' })
  }
})

test('valida campos obrigatórios, tamanho, CEP e UF', () => {
  assert.deepEqual(Object.keys(validarCondominio({}).erros), Object.keys(dados))
  const { erros } = validarCondominio({ ...dados, nome: 'X'.repeat(151), cep: '1234abcd', uf: 'S1' })
  assert.deepEqual(Object.keys(erros).sort(), ['cep', 'nome', 'uf'])
})

test('normaliza o CEP sem perder o zero inicial e mantém apenas os campos do DTO', () => {
  const resultado = validarCondominio({
    ...dados,
    id: 42,
    nome: '  Residencial de Teste ',
    cep: '01234-056',
    uf: 'sp',
  })
  assert.deepEqual(resultado, { dados, erros: {} })
})
