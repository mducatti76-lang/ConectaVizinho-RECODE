import { auth } from './auth.js'

export async function consultarDisponibilidade(signal, transporte = auth) {
  const resposta = await transporte.request('/api/recebedor/disponibilidade', { method: 'GET', signal })
  if (!resposta.ok) throw new Error('Não foi possível consultar a disponibilidade.')

  const dados = await resposta.json()
  if (typeof dados?.disponivel !== 'boolean' ||
      (dados.sugestaoHorarios !== null && typeof dados.sugestaoHorarios !== 'string')) {
    throw new Error('Resposta de disponibilidade inválida.')
  }
  return { disponivel: dados.disponivel, sugestaoHorarios: dados.sugestaoHorarios }
}
