import { useState } from 'react'

export default function LoginForm({ onLogin, ocupado, aviso, onVoltar }) {
  const [erro, setErro] = useState(null)

  function enviar(event) {
    event.preventDefault()
    if (ocupado) return

    const email = event.currentTarget.elements.namedItem('email')
    const senha = event.currentTarget.elements.namedItem('senha')
    if (!email.value.trim() || !email.validity.valid) {
      setErro({ campo: 'email', mensagem: 'Informe um e-mail válido.' })
      email.focus()
      return
    }
    if (!senha.value) {
      setErro({ campo: 'senha', mensagem: 'Informe sua senha.' })
      senha.focus()
      return
    }

    setErro(null)
    const valorSenha = senha.value
    senha.value = ''
    onLogin(email.value.trim(), valorSenha)
  }

  return (
    <div className="login-layout">
      <aside className="login-intro">
        <div className="intro-copy">
          <span className="intro-accent" aria-hidden="true" />
          <p className="intro-eyebrow">Uma rede de confiança</p>
          <h2>Sua comunidade, mais conectada.</h2>
          <p>Conte com vizinhos para receber encomendas com praticidade, transparência e segurança.</p>
          <strong>Conexão que gera valor.</strong>
        </div>
      </aside>
      <section className="login-panel" aria-labelledby="login-titulo">
        <div className="login-content">
          {onVoltar && (
            <button className="login-back" type="button" onClick={onVoltar} disabled={ocupado}>
              Voltar à página inicial
            </button>
          )}
          <h1 id="login-titulo">Acesse sua conta</h1>
          <p>Informe seu e-mail e sua senha para continuar.</p>
          <form className="login-form" method="post" noValidate onSubmit={enviar} aria-busy={ocupado}>
            <div className="login-field">
              <label htmlFor="login-email">E-mail</label>
              <input id="login-email" name="email" type="email" autoComplete="username"
                autoCapitalize="none" spellCheck={false} maxLength={254} required disabled={ocupado}
                aria-invalid={erro?.campo === 'email' || undefined}
                aria-describedby={erro?.campo === 'email' ? 'login-erro' : undefined}
                onChange={() => setErro(null)} />
            </div>
            <div className="login-field">
              <label htmlFor="login-senha">Senha</label>
              <input id="login-senha" name="senha" type="password" autoComplete="current-password"
                required disabled={ocupado} aria-invalid={erro?.campo === 'senha' || undefined}
                aria-describedby={erro?.campo === 'senha' ? 'login-erro' : undefined}
                onChange={() => setErro(null)} />
            </div>
            {(erro || aviso) && <p className="auth-alert" id="login-erro" role="alert">{erro?.mensagem ?? aviso}</p>}
            <button className="auth-primary" type="submit" disabled={ocupado}>
              {ocupado ? 'Aguarde…' : 'Entrar'}
            </button>
          </form>
          <p className="login-access-note">O cadastro de moradores é realizado pela administração do condomínio.</p>
        </div>
      </section>
    </div>
  )
}
