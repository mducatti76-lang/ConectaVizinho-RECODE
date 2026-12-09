import { useCallback, useEffect, useState } from 'react'
import AuthenticatedArea from './components/AuthenticatedArea.jsx'
import ConnectionCheck from './components/ConnectionCheck.jsx'
import LandingPage from './components/LandingPage.jsx'
import LoginForm from './components/LoginForm.jsx'
import { auth } from './services/auth.js'
import './App.css'

const mensagens = {
  credenciais: 'E-mail ou senha inválidos. Confira os dados e tente novamente.',
  sessao: 'Não foi possível manter a sessão. Entre novamente.',
  acesso: 'Não foi possível validar a segurança da sessão. Tente novamente.',
  consulta_pendente: 'O login foi aceito, mas não foi possível consultar a sessão. Tente verificar novamente.',
  indisponivel: 'Não foi possível conectar ao serviço de autenticação. Tente novamente em instantes.',
}

const avisoCsrf = 'Não foi possível atualizar a proteção da sessão. A próxima ação tentará renová-la.'
const mensagemDeErro = (error) => mensagens[error.code] ?? mensagens.indisponivel

function App() {
  const [usuario, setUsuario] = useState(null)
  const [consulta, setConsulta] = useState('carregando')
  const [tentativa, setTentativa] = useState(0)
  const [acao, setAcao] = useState(null)
  const [aviso, setAviso] = useState('')
  const [diagnostico, setDiagnostico] = useState(false)
  const [adminGravando, setAdminGravando] = useState(false)
  const [mostrarLogin, setMostrarLogin] = useState(false)

  const encerrarSessao = useCallback(() => {
    setUsuario(null)
    setMostrarLogin(true)
    setAviso('Sua sessão expirou ou foi encerrada. Entre novamente.')
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    auth.checkSession(controller.signal).then((conta) => {
      if (controller.signal.aborted) return
      setUsuario(conta)
      setConsulta('pronta')
    }).catch((error) => {
      if (controller.signal.aborted) return
      setAviso(mensagemDeErro(error))
      setConsulta('falha')
    })
    return () => controller.abort()
  }, [tentativa])

  useEffect(() => {
    if (!usuario || acao || adminGravando) return
    const controller = new AbortController()
    let consultando = false

    async function conferirSessao() {
      if (consultando) return
      consultando = true
      try {
        const conta = await auth.checkSession(controller.signal)
        if (controller.signal.aborted) return
        if (!conta) {
          encerrarSessao()
        } else if (conta.id !== usuario.id || conta.nome !== usuario.nome || conta.perfil !== usuario.perfil) {
          setUsuario(conta)
        }
      } catch (error) {
        if (!controller.signal.aborted) setAviso(mensagemDeErro(error))
      } finally {
        consultando = false
      }
    }

    window.addEventListener('focus', conferirSessao)
    window.addEventListener('pageshow', conferirSessao)
    return () => {
      controller.abort()
      window.removeEventListener('focus', conferirSessao)
      window.removeEventListener('pageshow', conferirSessao)
    }
  }, [usuario, acao, adminGravando, encerrarSessao])

  function verificarNovamente() {
    setAviso('')
    setConsulta('carregando')
    setTentativa((anterior) => anterior + 1)
  }

  async function entrar(email, senha) {
    setAcao('entrando')
    setAviso('')
    try {
      const { usuario: conta, csrfAtualizado } = await auth.login(email, senha)
      setUsuario(conta)
      if (!csrfAtualizado) setAviso(avisoCsrf)
    } catch (error) {
      if (error.code === 'consulta_pendente') setConsulta('falha')
      setAviso(mensagemDeErro(error))
    } finally {
      setAcao(null)
    }
  }

  async function sair() {
    setAcao('saindo')
    setAviso('')
    try {
      const { sessaoExpirada, csrfAtualizado } = await auth.logout()
      setUsuario(null)
      setMostrarLogin(false)
      if (sessaoExpirada) setAviso('Sua sessão já havia sido encerrada.')
      else if (!csrfAtualizado) setAviso(avisoCsrf)
    } catch (error) {
      setAviso(`Não foi possível confirmar a saída. ${mensagemDeErro(error)}`)
    } finally {
      setAcao(null)
    }
  }

  let conteudo
  if (diagnostico) {
    conteudo = <ConnectionCheck />
  } else if (consulta === 'carregando') {
    conteudo = (
      <section className="session-panel" aria-labelledby="sessao-titulo">
        <h1 id="sessao-titulo" role="status">Verificando sua sessão…</h1>
      </section>
    )
  } else if (consulta === 'falha') {
    conteudo = (
      <section className="session-panel" aria-labelledby="sessao-titulo">
        <h1 id="sessao-titulo">Sessão indisponível</h1>
        <p className="auth-alert" role="alert">{aviso}</p>
        <button className="auth-primary" type="button" onClick={verificarNovamente}>Tentar novamente</button>
      </section>
    )
  } else if (usuario) {
    conteudo = (
      <AuthenticatedArea key={`${usuario.id}:${usuario.perfil}`} usuario={usuario} onLogout={sair} saindo={acao === 'saindo'}
        aviso={aviso} adminGravando={adminGravando} onGravando={setAdminGravando}
        onSessaoExpirada={encerrarSessao} />
    )
  } else {
    if (!mostrarLogin) {
      return <LandingPage onEntrar={() => setMostrarLogin(true)} onDiagnostico={() => setDiagnostico(true)} />
    }
    conteudo = (
      <LoginForm onLogin={entrar} ocupado={acao === 'entrando'} aviso={aviso}
        onVoltar={() => { setAviso(''); setMostrarLogin(false) }} />
    )
  }

  return (
    <div className={`app-shell${usuario ? ' app-shell--authenticated' : ''}`}>
      <header className="app-header">
        <div className="app-brand">
          <span className="app-brand-mark" aria-hidden="true"><span /><span /><span /></span>
          <span>ConectaVizinho</span>
        </div>
      </header>
      <main className="app-main">{conteudo}</main>
      <footer className="app-footer">
        <span>ConectaVizinho · Projeto acadêmico</span>
        <button className="app-diagnostic" type="button" disabled={adminGravando || acao === 'saindo'}
          onClick={() => setDiagnostico((atual) => !atual)}>
          {diagnostico ? 'Voltar ao ConectaVizinho' : 'Diagnóstico de conexão'}
        </button>
      </footer>
    </div>
  )
}

export default App
