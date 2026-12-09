import assert from 'node:assert/strict'
import test from 'node:test'
import { createAuthService } from '../src/services/auth.js'

const conta = { id: 42, nome: 'Pessoa de Teste', perfil: 'ADMINISTRADOR' }
const credenciais = ['admin@example.test', 'senha-ficticia+ &!']
const token = (valor) => ({ token: valor, headerName: 'X-CSRF-DO-SERVIDOR' })

function apiSimulada(...etapas) {
  const chamadas = []
  const auth = createAuthService(async (url, options) => {
    chamadas.push({ url, ...options })
    const etapa = etapas.shift()
    if (etapa instanceof Error) throw etapa
    const [status, body] = etapa
    return Response.json(body, { status })
  })
  return { auth, chamadas, etapas }
}

test('envia o formulário e renova o CSRF depois do login e do logout', async () => {
  const { auth, chamadas, etapas } = apiSimulada(
    [200, token('antes-do-login')],
    [200, { autenticado: true }],
    [200, token('depois-do-login')],
    [200, conta],
    [200, { autenticado: false }],
    [200, token('depois-do-logout')],
  )

  assert.deepEqual(await auth.login(...credenciais), { usuario: conta, csrfAtualizado: true })
  assert.deepEqual(await auth.logout(), { sessaoExpirada: false, csrfAtualizado: true })

  assert.deepEqual(chamadas.map(({ url }) => url), [
    '/api/auth/csrf', '/api/auth/login', '/api/auth/csrf',
    '/api/auth/me', '/api/auth/logout', '/api/auth/csrf',
  ])
  assert.ok(chamadas.every(({ credentials, cache }) => credentials === 'include' && cache === 'no-store'))
  const login = chamadas[1]
  assert.equal(login.method, 'POST')
  assert.equal(login.headers['Content-Type'], 'application/x-www-form-urlencoded')
  assert.equal(login.headers['X-CSRF-DO-SERVIDOR'], 'antes-do-login')
  assert.deepEqual([...login.body.entries()], credenciais.map((valor, i) => [['username', 'password'][i], valor]))
  assert.equal(chamadas[4].method, 'POST')
  assert.equal(chamadas[4].headers['X-CSRF-DO-SERVIDOR'], 'depois-do-login')
  assert.equal(etapas.length, 0)
})

test('recupera a sessão em /me e reconhece 401 como sessão ausente ou expirada', async () => {
  const { auth, chamadas } = apiSimulada([200, conta], [401, {}])
  assert.deepEqual(await auth.checkSession(), conta)
  assert.equal(await auth.checkSession(), null)
  assert.ok(chamadas.every(({ url }) => url === '/api/auth/me'))
})

test('distingue credenciais inválidas de falha de conexão e não reenvia a senha', async () => {
  const { auth, chamadas } = apiSimulada(
    [200, token('primeiro')], [401, { erro: 'detalhe interno' }],
    [200, token('segundo')], new TypeError('mensagem interna de rede'),
  )
  await assert.rejects(auth.login(...credenciais), { code: 'credenciais', message: 'credenciais' })
  await assert.rejects(auth.login(...credenciais), { code: 'indisponivel', message: 'indisponivel' })
  assert.equal(chamadas.length, 4)
})

test('renova e tenta mais uma vez após 403 com CSRF obsoleto', async () => {
  const { auth, chamadas } = apiSimulada(
    [200, token('obsoleto')], [403, {}],
    [200, token('novo')], [200, { autenticado: true }],
    [200, token('rotacionado')], [200, conta],
  )
  assert.equal((await auth.login(...credenciais)).csrfAtualizado, true)
  assert.equal(chamadas[1].headers['X-CSRF-DO-SERVIDOR'], 'obsoleto')
  assert.equal(chamadas[3].headers['X-CSRF-DO-SERVIDOR'], 'novo')
})

test('interrompe o login se 403 persistir após renovar o CSRF', async () => {
  const { auth, chamadas } = apiSimulada([200, token('um')], [403, {}], [200, token('dois')], [403, {}])
  await assert.rejects(auth.login(...credenciais), { code: 'acesso' })
  assert.equal(chamadas.length, 4)
})

test('trata indisponibilidade, bloqueio e conteúdo inesperado durante /me', async () => {
  const { auth } = apiSimulada([502, {}], [403, {}], [200, {}])
  await assert.rejects(auth.checkSession(), { code: 'indisponivel' })
  await assert.rejects(auth.checkSession(), { code: 'acesso' })
  await assert.rejects(auth.checkSession(), { code: 'indisponivel' })
})

test('não presume sessão ativa se o login aceito não for seguido de /me válido', async () => {
  const { auth } = apiSimulada(
    [200, token('um')], [200, { autenticado: true }], [200, token('dois')], [503, {}],
  )
  await assert.rejects(auth.login(...credenciais), { code: 'consulta_pendente' })
})

test('permite voltar ao login quando /me confirma que a sessão já encerrou', async () => {
  const { auth } = apiSimulada([200, token('um')], [401, {}], [401, {}], [200, token('anonimo')])
  assert.deepEqual(await auth.logout(), { sessaoExpirada: true, csrfAtualizado: true })
})

test('não confirma logout quando a API falha e /me ainda retorna a conta', async () => {
  const { auth } = apiSimulada([200, token('um')], [503, {}], [200, conta])
  await assert.rejects(auth.logout(), { code: 'indisponivel' })
})
