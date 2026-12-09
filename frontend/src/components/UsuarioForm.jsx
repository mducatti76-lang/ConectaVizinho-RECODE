import { useState } from 'react'
import { camposTexto, perfisMorador, validarUsuario, valoresUsuario } from '../usuarios/dadosUsuario.js'

const campos = [
  ...camposTexto.filter(({ chave }) => chave !== 'sugestaoHorarios'),
  { chave: 'dataNascimento', rotulo: 'Data de nascimento', tipo: 'date', obrigatorio: true },
  { chave: 'perfil', rotulo: 'Perfil', obrigatorio: true },
  { chave: 'condominioId', rotulo: 'Condomínio', obrigatorio: true },
  { chave: 'ativo', rotulo: 'Acesso à conta', obrigatorio: true },
  { chave: 'senha', tipo: 'password' },
  { chave: 'disponivel', rotulo: 'Disponibilidade para receber encomendas' },
  camposTexto.find(({ chave }) => chave === 'sugestaoHorarios'),
]

export default function UsuarioForm({ usuario, condominios, bloqueado, errosApi, onLimparErro, onSalvar, onCancelar }) {
  const [valores, setValores] = useState(() => valoresUsuario(usuario))
  const [errosLocais, setErrosLocais] = useState({})
  const editando = Boolean(usuario)
  const recebedor = valores.perfil === 'RECEBEDOR'
  const opcoes = {
    perfil: Object.entries(perfisMorador).map(([valor, { rotulo }]) => [valor, rotulo]),
    condominioId: condominios.map(({ id, nome, logradouro, numero }) => [id, `${nome} · ${logradouro}, ${numero}`]),
    ativo: [[true, 'Ativo (permite login)'], [false, 'Inativo (bloqueia login)']],
    disponivel: [[false, 'Indisponível'], [true, 'Disponível']],
  }

  function alterar(chave, valor) {
    setValores((atual) => ({ ...atual, [chave]: valor }))
    setErrosLocais((atual) => ({
      ...atual,
      [chave]: undefined,
      ...(chave === 'perfil' ? { dataNascimento: undefined } : {}),
    }))
    onLimparErro()
  }

  function enviar(event) {
    event.preventDefault()
    if (bloqueado) return
    onLimparErro()
    const { dados, erros } = validarUsuario(valores, condominios, editando)
    setErrosLocais(erros)
    const primeiroErro = Object.keys(erros)[0]
    if (primeiroErro) {
      event.currentTarget.elements.namedItem(primeiroErro)?.focus()
      return
    }
    if (usuario?.ativo && !dados.ativo &&
        !window.confirm(`Desativar ${usuario.nome}? O acesso será bloqueado até a reativação da conta.`)) return
    onSalvar(dados)
  }

  return (
    <form className="condominio-form usuario-form" method="post" onSubmit={enviar} noValidate>
      <div className="condominio-campos">
        {campos.map(({ chave, rotulo, tipo, limite, obrigatorio }) => {
          if (!recebedor && (chave === 'disponivel' || chave === 'sugestaoHorarios')) return null
          const id = `usuario-${chave}`
          const erro = errosLocais[chave] ?? errosApi?.[chave]
          const senha = chave === 'senha'
          let dica
          if (senha) dica = editando ? 'Deixe em branco para manter a senha atual.' : 'Use pelo menos 8 caracteres e até 72 bytes em UTF-8.'
          if (chave === 'ativo') dica = 'Uma conta inativa permanece cadastrada e perde o acesso ao sistema.'
          if (chave === 'perfil' && usuario?.perfil === 'RECEBEDOR' && !recebedor) {
            dica = 'Ao salvar como solicitante, a disponibilidade e a sugestão de horários serão removidas.'
          }
          const props = {
            id,
            name: chave,
            value: valores[chave],
            onChange: ({ target }) => alterar(chave,
              typeof valores[chave] === 'boolean' ? target.value === 'true' : target.value),
            disabled: bloqueado,
            required: obrigatorio || (senha && !editando),
            'aria-invalid': erro ? true : undefined,
            'aria-describedby': erro || dica ? `${id}-ajuda` : undefined,
          }

          return (
            <div className={`login-field condominio-campo--${chave}`} key={chave}>
              <label htmlFor={id}>{senha ? (editando ? 'Nova senha (opcional)' : 'Senha inicial') : rotulo}</label>
              {opcoes[chave] ? (
                <select {...props}>
                  {(chave === 'perfil' || chave === 'condominioId') && <option value="">Selecione</option>}
                  {opcoes[chave].map(([valor, texto]) => <option key={String(valor)} value={valor}>{texto}</option>)}
                </select>
              ) : (
                <input {...props} type={tipo ?? 'text'} maxLength={limite}
                  autoComplete={senha ? 'new-password' : undefined} />
              )}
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
          {editando ? 'Salvar alterações' : 'Cadastrar usuário'}
        </button>
        <button className="auth-secondary" type="button" disabled={bloqueado} onClick={onCancelar}>Cancelar</button>
      </div>
    </form>
  )
}
