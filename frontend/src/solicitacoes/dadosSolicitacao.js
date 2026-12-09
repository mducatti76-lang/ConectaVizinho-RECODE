export const statusSolicitacao = {
  PENDENTE: 'Pendente',
  ACEITA: 'Aceita',
  RECEBIDA: 'Recebida',
  CONCLUIDA: 'Concluída',
  RECUSADA: 'Recusada',
}

export const acoesSolicitacao = {
  excluir: { rotulo: 'Excluir', confirmacao: 'A exclusão é definitiva.', sucesso: 'Solicitação excluída.' },
  aceitar: { rotulo: 'Aceitar', confirmacao: 'Confirme que você pode receber a encomenda.', sucesso: 'Solicitação aceita.' },
  recusar: { rotulo: 'Recusar', confirmacao: 'A solicitação será encerrada como recusada.', sucesso: 'Solicitação recusada.' },
  'confirmar-recebimento': {
    rotulo: 'Confirmar recebimento', confirmacao: 'Confirme que a encomenda já chegou.', sucesso: 'Recebimento confirmado.',
  },
  'confirmar-retirada': {
    rotulo: 'Confirmar retirada', confirmacao: 'Confirme que você já retirou a encomenda.', sucesso: 'Retirada confirmada.',
  },
}

export function acoesPermitidas(usuario, registro) {
  if (usuario.perfil === 'SOLICITANTE' && usuario.id === registro.solicitante.id) {
    if (registro.status === 'PENDENTE') return ['editar', 'excluir']
    if (registro.status === 'RECEBIDA') return ['confirmar-retirada']
  }
  if (usuario.perfil === 'RECEBEDOR' && usuario.id === registro.recebedor.id) {
    if (registro.status === 'PENDENTE') return ['aceitar', 'recusar']
    if (registro.status === 'ACEITA') return ['confirmar-recebimento']
  }
  return []
}

export function contraparte(usuario, registro) {
  return registro.solicitante.id === usuario.id
    ? { rotulo: 'Recebedor', nome: registro.recebedor.nome }
    : { rotulo: 'Solicitante', nome: registro.solicitante.nome }
}

export function dataValida(data) {
  if (typeof data !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(data)) return false
  const dia = new Date(`${data}T00:00:00Z`)
  return Number.isFinite(dia.getTime()) && dia.toISOString().slice(0, 10) === data
}

export function validarSolicitacao(valores, recebedores) {
  const erros = {}
  const dados = {
    recebedorId: Number(valores.recebedorId),
    descricao: valores.descricao.trim(),
    dataPrevista: valores.dataPrevista || null,
  }
  if (!recebedores.some(({ id }) => id === dados.recebedorId)) erros.recebedorId = 'Selecione um recebedor.'
  if (!dados.descricao) erros.descricao = 'Informe a descrição.'
  else if (dados.descricao.length > 500) erros.descricao = 'A descrição deve ter até 500 caracteres.'
  if (dados.dataPrevista !== null && !dataValida(dados.dataPrevista)) erros.dataPrevista = 'Informe uma data válida.'
  return { dados, erros }
}

export async function recarregarAposConflito(api, usuario, tela, signal) {
  const lista = await api.listar(signal)
  const registro = lista.find(({ id }) => id === tela.registro?.id)
  const manterForm = tela.modo === 'cadastro' ||
    (tela.modo === 'edicao' && registro && acoesPermitidas(usuario, registro).includes('editar'))
  if (manterForm) {
    const recebedores = await api.listarRecebedoresDisponiveis(signal)
    return { lista, tela: { modo: tela.modo, registro, recebedores } }
  }
  return { lista, tela: registro ? { modo: 'detalhe', registro } : { modo: 'lista' } }
}
