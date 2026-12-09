export const secoesRecebedor = {
  geral: { titulo: 'Visão geral', voltar: 'Voltar à visão geral' },
  recebidas: {
    titulo: 'Solicitações recebidas',
    descricao: 'Consulte os pedidos destinados a você antes de aceitar ou recusar.',
    voltar: 'Voltar às solicitações recebidas',
    status: ['PENDENTE'],
    vazio: 'Nenhuma solicitação aguarda sua resposta.',
  },
  entregas: {
    titulo: 'Minhas entregas',
    descricao: 'Acompanhe os pedidos aceitos e as encomendas que aguardam retirada.',
    voltar: 'Voltar a Minhas entregas',
    status: ['ACEITA', 'RECEBIDA'],
    vazio: 'Nenhuma entrega em andamento.',
  },
  historico: {
    titulo: 'Histórico',
    descricao: 'Consulte os detalhes das solicitações concluídas ou recusadas.',
    voltar: 'Voltar ao histórico',
    status: ['CONCLUIDA', 'RECUSADA'],
    vazio: 'Nenhuma solicitação encerrada no histórico.',
  },
}

export function agruparPedidosRecebedor(lista, idRecebedor) {
  const pedidos = lista.filter(({ recebedor }) => recebedor.id === idRecebedor)
  const { recebidas, entregas, historico } = secoesRecebedor
  return {
    recebidas: pedidos.filter(({ status }) => recebidas.status.includes(status)),
    entregas: pedidos.filter(({ status }) => entregas.status.includes(status)),
    historico: pedidos.filter(({ status }) => historico.status.includes(status)),
  }
}

export const orientacoesRecebedor = {
  PENDENTE: 'Confira a descrição e a data prevista antes de responder ao pedido.',
  ACEITA: 'Confirme o recebimento somente depois que a encomenda chegar.',
  RECEBIDA: 'Aguarde a retirada. O solicitante registra a confirmação depois de retirar a encomenda.',
  CONCLUIDA: 'O solicitante confirmou a retirada da encomenda.',
  RECUSADA: 'A solicitação foi encerrada após a recusa.',
}
