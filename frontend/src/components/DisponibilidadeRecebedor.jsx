import { useEffect, useState } from 'react'
import { consultarDisponibilidade } from '../services/disponibilidadeRecebedor.js'

export function CardDisponibilidadeRecebedor({ dados, falhou }) {
  return (
    <section className="recebedor-card recebedor-disponibilidade" aria-labelledby="recebedor-disponibilidade">
      <h3 id="recebedor-disponibilidade">Minha disponibilidade para recebimentos</h3>
      {falhou && <p role="alert">Não foi possível consultar sua disponibilidade no momento.</p>}
      {!dados && !falhou && <p role="status">Consultando sua disponibilidade…</p>}
      {dados && (
        <>
          <p><strong>{dados.disponivel ? 'Disponível' : 'Indisponível'} para novas encomendas</strong></p>
          <p className="solicitacao-texto">{dados.sugestaoHorarios?.trim() || 'Nenhum horário cadastrado'}</p>
        </>
      )}
      <p>A disponibilidade e os horários são gerenciados pela administração.</p>
    </section>
  )
}

export default function DisponibilidadeRecebedor({ onSessaoExpirada }) {
  const [resultado, setResultado] = useState({})

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    queueMicrotask(async () => {
      if (signal.aborted) return
      try {
        const dados = await consultarDisponibilidade(signal)
        if (!signal.aborted) setResultado({ dados })
      } catch (erro) {
        if (signal.aborted) return
        if (erro.code === 'sessao') onSessaoExpirada()
        else setResultado({ falhou: true })
      }
    })

    return () => controller.abort()
  }, [onSessaoExpirada])

  return <CardDisponibilidadeRecebedor {...resultado} />
}
