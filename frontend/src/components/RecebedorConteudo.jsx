import { statusSolicitacao } from '../solicitacoes/dadosSolicitacao.js'
import { agruparPedidosRecebedor, secoesRecebedor } from '../solicitacoes/navegacaoRecebedor.js'
import DisponibilidadeRecebedor from './DisponibilidadeRecebedor.jsx'
import './Recebedor.css'

const limitePrevia = 2

function Indicadores({ titulo, itens }) {
  return (
    <dl className="recebedor-indicadores" aria-label={titulo}>
      {itens.map(([rotulo, total]) => (
        <div className="recebedor-card" key={rotulo}><dt>{rotulo}</dt><dd>{total}</dd></div>
      ))}
    </dl>
  )
}

function Previa({ secao, titulo, lista, Lista, propsLista, onNavegar }) {
  return (
    <section className="recebedor-card recebedor-previa" aria-labelledby={`previa-${secao}`}>
      <h3 id={`previa-${secao}`}>{titulo}</h3>
      {lista.length > 0
        ? <Lista {...propsLista} lista={lista.slice(0, limitePrevia)} ariaLabel={titulo} nivelTitulo={4} />
        : <p>{secoesRecebedor[secao].vazio}</p>}
      <button className="auth-secondary" type="button" disabled={propsLista.bloqueado} onClick={() => onNavegar(secao)}>
        {secao === 'recebidas' ? 'Ver solicitações recebidas' : 'Ver minhas entregas'}
      </button>
    </section>
  )
}

export default function RecebedorConteudo({ secao, lista, usuario, bloqueado, filtro, onFiltrar,
  onConsultar, onNavegar, onSessaoExpirada, Lista }) {
  const grupos = lista === null ? null : agruparPedidosRecebedor(lista, usuario.id)
  const propsLista = { usuario, bloqueado, onConsultar }

  if (secao === 'geral') {
    return (
      <>
        <div className="recebedor-grade">
          <DisponibilidadeRecebedor key={usuario.id} onSessaoExpirada={onSessaoExpirada} />
          <section className="recebedor-card recebedor-atalhos" aria-labelledby="recebedor-atalhos">
            <h3 id="recebedor-atalhos">Acesso rápido</h3>
            <div className="condominio-acoes">
              {['recebidas', 'entregas', 'historico'].map((destino) => (
                <button key={destino} className={destino === 'recebidas' ? 'auth-primary' : 'auth-secondary'}
                  type="button" disabled={bloqueado} onClick={() => onNavegar(destino)}>{secoesRecebedor[destino].titulo}</button>
              ))}
            </div>
          </section>
        </div>
        {grupos && (
          <>
            <Indicadores titulo="Resumo dos pedidos" itens={[
              ['Aguardando resposta', grupos.recebidas.length], ['Em andamento', grupos.entregas.length],
              ['Encerradas', grupos.historico.length],
            ]} />
            <div className="recebedor-grade">
              <Previa secao="recebidas" titulo="Aguardando sua resposta" lista={grupos.recebidas}
                Lista={Lista} propsLista={propsLista} onNavegar={onNavegar} />
              <Previa secao="entregas" titulo="Entregas em andamento" lista={grupos.entregas}
                Lista={Lista} propsLista={propsLista} onNavegar={onNavegar} />
            </div>
          </>
        )}
      </>
    )
  }

  const { descricao, titulo, status, vazio } = secoesRecebedor[secao]
  const registros = grupos?.[secao]
  const filtrados = filtro === 'TODAS' ? registros : registros?.filter((registro) => registro.status === filtro)

  return (
    <>
      <p className="recebedor-descricao-secao">{descricao}</p>
      {secao === 'historico' && registros && (
        <Indicadores titulo="Resumo do histórico" itens={[
          ['Concluídas', registros.filter((registro) => registro.status === 'CONCLUIDA').length],
          ['Recusadas', registros.filter((registro) => registro.status === 'RECUSADA').length],
          ['Total encerrado', registros.length],
        ]} />
      )}
      {registros?.length > 0 && status.length > 1 && (
        <div className="solicitacao-lista-cabecalho">
          <label>Filtrar por status
            <select value={filtro} onChange={(event) => onFiltrar(event.target.value)} disabled={bloqueado}>
              <option value="TODAS">Todos os status</option>
              {status.map((valor) => <option key={valor} value={valor}>{statusSolicitacao[valor]}</option>)}
            </select>
          </label>
        </div>
      )}
      {registros?.length === 0 && <p className="condominio-vazio">{vazio}</p>}
      {registros?.length > 0 && (filtrados.length > 0
        ? <Lista {...propsLista} lista={filtrados} ariaLabel={titulo} />
        : <p className="condominio-vazio">Nenhuma solicitação encontrada com este status.</p>)}
    </>
  )
}
