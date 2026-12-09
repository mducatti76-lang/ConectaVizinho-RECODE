import { useState } from 'react'
import { validarSolicitacao } from '../solicitacoes/dadosSolicitacao.js'

export default function SolicitacaoForm({ registro, recebedores, bloqueado, errosApi, onLimparErro, onSalvar, onCancelar }) {
  const [valores, setValores] = useState(() => ({
    recebedorId: String(registro?.recebedor.id ?? ''),
    descricao: registro?.descricao ?? '',
    dataPrevista: registro?.dataPrevista ?? '',
  }))
  const [errosLocais, setErrosLocais] = useState({})
  const atual = registro?.recebedor
  const atualIndisponivel = atual && !recebedores.some(({ id }) => id === atual.id)
  // O PUT permite manter o recebedor original mesmo que ele tenha ficado indisponível.
  const opcoes = atualIndisponivel
    ? [{ ...atual, nome: `${atual.nome} (atual, indisponível)` }, ...recebedores]
    : recebedores
  const selecionado = opcoes.some(({ id }) => String(id) === valores.recebedorId) ? valores.recebedorId : ''

  function alterar({ target }) {
    const { name, value } = target
    setValores((anterior) => ({ ...anterior, [name]: value }))
    setErrosLocais((anterior) => ({ ...anterior, [name]: undefined }))
    onLimparErro()
  }

  function enviar(event) {
    event.preventDefault()
    if (bloqueado) return
    onLimparErro()
    const { dados, erros } = validarSolicitacao({ ...valores, recebedorId: selecionado }, opcoes)
    setErrosLocais(erros)
    const primeiroErro = Object.keys(erros)[0]
    if (primeiroErro) {
      event.currentTarget.elements.namedItem(primeiroErro)?.focus()
      return
    }
    onSalvar(dados)
  }

  function atributo(campo, valor = valores[campo]) {
    const erro = errosLocais[campo] ?? errosApi?.[campo]
    const id = `solicitacao-${campo}`
    return {
      id, name: campo, value: valor, disabled: bloqueado, onChange: alterar,
      'aria-invalid': erro ? true : undefined,
      'aria-describedby': erro ? `${id}-erro` : undefined,
    }
  }

  function erroDoCampo(campo) {
    const erro = errosLocais[campo] ?? errosApi?.[campo]
    return erro && <p id={`solicitacao-${campo}-erro`} className="condominio-campo-erro">{erro}</p>
  }

  return (
    <form className="condominio-form solicitacao-form" method="post" onSubmit={enviar} noValidate>
      <div className="condominio-campos">
        <div className="login-field">
          <label htmlFor="solicitacao-recebedorId">Recebedor</label>
          <select {...atributo('recebedorId', selecionado)} required>
            <option value="">Selecione um recebedor</option>
            {opcoes.map(({ id, nome }) => <option key={id} value={id}>{nome}</option>)}
          </select>
          {erroDoCampo('recebedorId')}
        </div>
        <div className="login-field">
          <label htmlFor="solicitacao-dataPrevista">Data prevista (opcional)</label>
          <input {...atributo('dataPrevista')} type="date" min="1000-01-01" max="9999-12-31" />
          {erroDoCampo('dataPrevista')}
        </div>
        <div className="login-field solicitacao-descricao">
          <label htmlFor="solicitacao-descricao">Descrição da encomenda</label>
          <textarea {...atributo('descricao')} rows={4} maxLength={500} required />
          {erroDoCampo('descricao')}
        </div>
      </div>
      {recebedores.length === 0 && <p role="status">Nenhum recebedor disponível no momento.</p>}
      <div className="condominio-acoes">
        <button className="auth-primary" type="submit" disabled={bloqueado || opcoes.length === 0}>
          {registro ? 'Salvar alterações' : 'Criar solicitação'}
        </button>
        <button className="auth-secondary" type="button" onClick={onCancelar} disabled={bloqueado}>Cancelar</button>
      </div>
    </form>
  )
}
