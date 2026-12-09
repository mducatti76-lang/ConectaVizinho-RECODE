class AuthError extends Error {
  constructor(code) {
    super(code)
    this.code = code
  }
}

export function createAuthService(fetchRequest = fetch) {
  let csrf = null

  async function request(path, { signal, ...options } = {}) {
    const timeout = AbortSignal.timeout(8000)
    let response
    try {
      response = await fetchRequest(path, {
        ...options,
        credentials: 'include',
        cache: 'no-store',
        redirect: 'error',
        headers: { Accept: 'application/json', ...options.headers },
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      })
    } catch {
      throw new AuthError('indisponivel')
    }

    if (signal?.aborted) throw new AuthError('indisponivel')
    if (response.status === 401) {
      csrf = null
      throw new AuthError(path === '/api/auth/login' ? 'credenciais' : 'sessao')
    }
    if (response.status === 403) throw new AuthError('acesso')
    return response
  }

  async function authJson(response) {
    if (!response.ok) throw new AuthError('indisponivel')
    try {
      return await response.json()
    } catch {
      throw new AuthError('indisponivel')
    }
  }

  async function refreshCsrf(signal) {
    csrf = null
    const data = await authJson(await request('/api/auth/csrf', { signal }))
    if (signal?.aborted || typeof data?.token !== 'string' || !data.token ||
        typeof data?.headerName !== 'string' || !data.headerName) {
      throw new AuthError('indisponivel')
    }
    csrf = { token: data.token, headerName: data.headerName }
    return csrf
  }

  async function requestWithCsrf(path, options, tentarNovamente = true) {
    const { token, headerName } = csrf ?? await refreshCsrf(options.signal)
    // A tela pode ter sido fechada enquanto o token era solicitado.
    if (options.signal?.aborted) throw new AuthError('indisponivel')
    try {
      return await request(path, {
        ...options,
        headers: { ...options.headers, [headerName]: token },
      })
    } catch (error) {
      // Uma outra aba pode ter renovado a sessão e invalidado este token.
      if (error.code !== 'acesso') throw error
      csrf = null
      if (!tentarNovamente || options.signal?.aborted) throw error
      return requestWithCsrf(path, options, false)
    }
  }

  async function post(action, body) {
    try {
      const response = await requestWithCsrf(`/api/auth/${action}`, {
        method: 'POST',
        body,
        headers: body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : undefined,
      })
      return await authJson(response)
    } finally {
      csrf = null
    }
  }

  async function checkSession(signal) {
    try {
      const usuario = await authJson(await request('/api/auth/me', { signal }))
      if (!Number.isInteger(usuario?.id) || typeof usuario.nome !== 'string' ||
          !['ADMINISTRADOR', 'SOLICITANTE', 'RECEBEDOR'].includes(usuario.perfil)) {
        throw new AuthError('indisponivel')
      }
      return { id: usuario.id, nome: usuario.nome, perfil: usuario.perfil }
    } catch (error) {
      if (error.code === 'sessao') {
        csrf = null
        return null
      }
      throw error
    }
  }

  async function refreshAfterChange() {
    try {
      await refreshCsrf()
      return true
    } catch {
      // Uma falha na renovação não desfaz o login ou logout já aceito.
      return false
    }
  }

  async function login(email, password) {
    const result = await post('login', new URLSearchParams({ username: email, password }))
    if (result?.autenticado !== true) throw new AuthError('indisponivel')

    const csrfAtualizado = await refreshAfterChange()
    let usuario
    try {
      usuario = await checkSession()
    } catch {
      throw new AuthError('consulta_pendente')
    }
    if (!usuario) throw new AuthError('sessao')
    return { usuario, csrfAtualizado }
  }

  async function logout() {
    let sessaoExpirada = false
    try {
      const result = await post('logout')
      if (result?.autenticado !== false) throw new AuthError('indisponivel')
    } catch (error) {
      const usuario = await checkSession().catch(() => undefined)
      if (usuario !== null) throw error
      sessaoExpirada = true
    }
    const csrfAtualizado = await refreshAfterChange()
    return { sessaoExpirada, csrfAtualizado }
  }

  return { checkSession, login, logout, request, requestWithCsrf }
}

export const auth = createAuthService()
