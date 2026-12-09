import { useState } from 'react'
import { camposCondominio, validarCondominio } from '../condominios/dadosCondominio.js'

export default function CondominioForm({ condominio, bloqueado, errosApi, onLimparErro, onSalvar, onCancelar }) {
  const [valores, setValores] = useState(() => Object.fromEntries(
    camposCondominio.map(({ chave }) => [chave, condominio?.[chave] ?? '']),
  ))
  const [errosLocais, setErrosLocais] = useState({})

  function enviar(event) {
    event.preventDefault()
    if (bloqueado) return
    onLimparErro()
    const { dados, erros } = validarCondominio(valores)
    setErrosLocais(erros)
    const primeiroErro = Object.keys(erros)[0]
    if (primeiroErro) {
      event.currentTarget.elements.namedItem(primeiroErro)?.focus()
      return
    }
    onSalvar(dados)
  }

  function alterar(chave, valor) {
    setValores((atuais) => ({ ...atuais, [chave]: valor }))
    setErrosLocais((atuais) => ({ ...atuais, [chave]: undefined }))
    onLimparErro()
  }

  return (
    <form className="condominio-form" method="post" onSubmit={enviar} noValidate>
      <div className="condominio-campos">
        {camposCondominio.map(({ chave, rotulo, limite, inputMode, dica }) => {
          const erro = errosLocais[chave] ?? errosApi?.[chave]
          const id = `condominio-${chave}`
          return (
            <div className={`login-field condominio-campo condominio-campo--${chave}`} key={chave}>
              <label htmlFor={id}>{rotulo}</label>
              <input
                id={id}
                name={chave}
                value={valores[chave]}
                onChange={(event) => alterar(chave, event.target.value)}
                inputMode={inputMode}
                maxLength={limite}
                required
                disabled={bloqueado}
                aria-invalid={erro ? true : undefined}
                aria-describedby={erro || dica ? `${id}-ajuda` : undefined}
              />
              {(erro || dica) && (
                <p id={`${id}-ajuda`} className={erro ? 'condominio-campo-erro' : 'condominio-campo-dica'}>
                  {erro ?? dica}
                </p>
              )}
            </div>
          )
        })}
      </div>
      <div className="condominio-acoes">
        <button className="auth-primary" type="submit" disabled={bloqueado}>
          {condominio ? 'Salvar alterações' : 'Cadastrar condomínio'}
        </button>
        <button className="auth-secondary" type="button" onClick={onCancelar} disabled={bloqueado}>Cancelar</button>
      </div>
    </form>
  )
}
