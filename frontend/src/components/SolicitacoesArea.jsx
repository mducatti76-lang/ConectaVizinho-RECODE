import { useCallback, useEffect, useRef, useState } from 'react'
import { solicitacoes } from '../services/solicitacoes.js'
import { acoesPermitidas, acoesSolicitacao, contraparte, recarregarAposConflito, statusSolicitacao } from '../solicitacoes/dadosSolicitacao.js'
import { secoesSolicitante, statusPorSecao } from '../solicitacoes/navegacaoSolicitante.js'
import { orientacoesRecebedor, secoesRecebedor } from '../solicitacoes/navegacaoRecebedor.js'
import RecebedorConteudo from './RecebedorConteudo.jsx'
import SolicitacaoForm from './SolicitacaoForm.jsx'
import './CondominiosAdmin.css'
import './Solicitacoes.css'

const mensagens = {
  validacao: 'Confira os dados da solicitação.',
  acesso: 'Sua sessão não tem permissão para essa operação.',
  nao_encontrada: 'A solicitação deixou de estar disponível para você.',
  estado_invalido: 'O status da solicitação mudou e a ação já não está disponível.',
  participantes_inelegiveis: 'Os participantes já não atendem aos requisitos de acesso, condomínio ou disponibilidade. Confira os dados atuais.',
  solicitacao_concorrente: 'Outra operação estava em andamento. Confira os dados atuais.',
  conflito: 'A operação entrou em conflito com os dados atuais.',
  indisponivel: 'Não foi possível carregar os dados. Tente novamente.',
}

const gravacaoIncerta = 'Não foi possível confirmar a operação. Atualize a lista e confira o resultado antes de tentar novamente.'
const telaLista = { modo: 'lista' }
const dataBrasileira = (data) => data ? data.split('-').reverse().join('/') : 'Não informada'
const etapas = ['PENDENTE', 'ACEITA', 'RECEBIDA', 'CONCLUIDA']

function ResumoSolicitacoes({ lista, solicitante }) {
  const abertas = lista.filter(({ status }) => status === 'PENDENTE').length
  const andamento = lista.filter(({ status }) => status === 'ACEITA' || status === 'RECEBIDA').length
  const concluidas = lista.filter(({ status }) => status === 'CONCLUIDA').length
  return (
    <section className="solicitacao-resumo-grid" aria-label="Resumo das solicitações">
      <article><span>Em aberto</span><strong>{abertas}</strong><small>{solicitante ? 'aguardando um vizinho' : 'aguardando sua resposta'}</small></article>
      <article><span>{solicitante ? 'Em recebimento' : 'Em andamento'}</span><strong>{andamento}</strong><small>com recebimento em curso</small></article>
      <article><span>Concluídas</span><strong>{concluidas}</strong><small>entregas finalizadas</small></article>
      <article className="is-highlighted"><span>Total</span><strong>{lista.length}</strong><small>{solicitante ? 'todas as solicitações' : 'solicitações no histórico'}</small></article>
    </section>
  )
}

function ProgressoSolicitacao({ status, destacarAtual }) {
  const atual = etapas.indexOf(status)
  return (
    <section className={`solicitacao-progresso${status === 'RECUSADA' ? ' is-refused' : ''}`} aria-label="Progresso da solicitação">
      <div className="progresso-cabecalho"><h3>Acompanhamento</h3><span>{statusSolicitacao[status]}</span></div>
      <ol>
        {etapas.map((etapa, indice) => (
          <li key={etapa} className={indice <= atual ? 'is-complete' : ''}
            aria-current={destacarAtual && indice === atual ? 'step' : undefined}>
            <span aria-hidden="true">{indice + 1}</span>{statusSolicitacao[etapa]}
          </li>
        ))}
      </ol>
      {status === 'RECUSADA' && <p>Esta solicitação foi recusada e não seguirá para as próximas etapas.</p>}
    </section>
  )
}

export function ListaSolicitacoes({ lista, usuario, bloqueado, onConsultar, ariaLabel = 'Solicitações', nivelTitulo = 3 }) {
  const Titulo = `h${nivelTitulo}`
  return (
    <ul className="condominio-lista" aria-label={ariaLabel}>
      {lista.map((registro) => {
        const outraPessoa = contraparte(usuario, registro)
        return (
          <li className="condominio-item solicitacao-item" key={registro.id}>
            <div>
              <p className={`solicitacao-status status-${registro.status.toLowerCase()}`}>{statusSolicitacao[registro.status]}</p>
              <Titulo className="solicitacao-resumo">{registro.descricao}</Titulo>
              <p>{outraPessoa.rotulo} · {outraPessoa.nome}</p>
              {registro.dataPrevista && <p>Data prevista · {dataBrasileira(registro.dataPrevista)}</p>}
            </div>
            <button className="auth-secondary" type="button" disabled={bloqueado}
              aria-label={`Consultar solicitação ${registro.id}`} onClick={() => onConsultar(registro.id)}>Consultar</button>
          </li>
        )
      })}
    </ul>
  )
}

export function ListaSolicitante({ secao, lista, usuario, bloqueado, filtro, onFiltrar, onConsultar }) {
  const statusDisponiveis = statusPorSecao[secao]
  const registros = lista.filter(({ status }) => statusDisponiveis.includes(status))
  if (registros.length === 0) {
    return <p className="condominio-vazio">{secao === 'pedidos'
      ? 'Nenhuma solicitação em andamento.' : 'Nenhuma solicitação encerrada no histórico.'}</p>
  }

  const filtrados = filtro === 'TODAS' ? registros : registros.filter(({ status }) => status === filtro)
  return (
    <>
      <div className="solicitacao-lista-cabecalho">
        <label>Filtrar por status
          <select value={filtro} onChange={(event) => onFiltrar(event.target.value)} disabled={bloqueado}>
            <option value="TODAS">Todos os status</option>
            {statusDisponiveis.map((status) => <option key={status} value={status}>{statusSolicitacao[status]}</option>)}
          </select>
        </label>
      </div>
      {filtrados.length > 0
        ? <ListaSolicitacoes lista={filtrados} usuario={usuario} bloqueado={bloqueado} onConsultar={onConsultar} />
        : <p className="condominio-vazio">Nenhuma solicitação encontrada com este status.</p>}
    </>
  )
}

export function DetalhesSolicitacao({ registro, usuario, bloqueado, onAcao }) {
  const acoes = acoesPermitidas(usuario, registro)
  const recebedor = usuario.perfil === 'RECEBEDOR'
  return (
    <>
      <ProgressoSolicitacao status={registro.status} destacarAtual={recebedor} />
      <dl className="condominio-detalhes">
        <div><dt>Status</dt><dd>{statusSolicitacao[registro.status]}</dd></div>
        <div><dt>Data prevista</dt><dd>{dataBrasileira(registro.dataPrevista)}</dd></div>
        <div><dt>Solicitante</dt><dd>{registro.solicitante.nome}</dd></div>
        <div><dt>Recebedor</dt><dd>{registro.recebedor.nome}</dd></div>
        <div className="solicitacao-descricao">
          <dt>Descrição</dt><dd className="solicitacao-texto">{registro.descricao}</dd>
        </div>
      </dl>
      {recebedor && (
        <aside className="recebedor-card recebedor-orientacao" aria-labelledby="recebedor-orientacao">
          <h3 id="recebedor-orientacao">Orientação</h3>
          <p>{orientacoesRecebedor[registro.status]}</p>
        </aside>
      )}
      {acoes.length > 0 && (
        <div className="condominio-acoes">
          {acoes.map((acao) => (
            <button key={acao} type="button" disabled={bloqueado} onClick={() => onAcao(acao)}
              className={recebedor && acao !== 'recusar' ? 'auth-primary'
                : `auth-secondary${acao === 'excluir' ? ' condominio-excluir' : ''}`}>
              {acao === 'editar' ? 'Editar' : acoesSolicitacao[acao].rotulo}
            </button>
          ))}
        </div>
      )}
    </>
  )
}

export function ConfirmacaoSolicitacao({ registro, acao, bloqueado, onConfirmar, onCancelar }) {
  const texto = acoesSolicitacao[acao]
  const rotulo = acao === 'excluir' ? 'Confirmar exclusão'
    : acao === 'aceitar' ? 'Confirmar aceite'
      : acao === 'recusar' ? 'Confirmar recusa' : texto.rotulo
  return (
    <div className="condominio-confirmacao">
      <p className="solicitacao-texto">{registro.descricao}</p>
      <p>{texto.confirmacao}</p>
      <div className="condominio-acoes">
        <button className="auth-secondary" type="button" disabled={bloqueado} onClick={onCancelar}>Cancelar</button>
        <button className={`auth-primary${acao === 'excluir' ? ' condominio-perigo' : ''}`}
          type="button" disabled={bloqueado} onClick={onConfirmar}>{rotulo}</button>
      </div>
    </div>
  )
}

export default function SolicitacoesArea({ usuario, saindo, onGravando, onSessaoExpirada, Painel, propsPainel }) {
  const [lista, setLista] = useState(null)
  const [tela, setTela] = useState(telaLista)
  const [ocupado, setOcupado] = useState(true)
  const [erro, setErro] = useState(null)
  const [sucesso, setSucesso] = useState('')
  const [filtrosRecebedor, setFiltrosRecebedor] = useState({})
  const [secao, setSecao] = useState('geral')
  const [origemCadastro, setOrigemCadastro] = useState('geral')
  const [filtrosSolicitante, setFiltrosSolicitante] = useState({ pedidos: 'TODAS', historico: 'TODAS' })
  const requisicao = useRef(null)
  const titulo = useRef(null)
  const { modo, registro, recebedores, acao } = tela
  const solicitante = usuario.perfil === 'SOLICITANTE'
  const bloqueado = ocupado || saindo

  const executar = useCallback(async (pedido, aplicar, { escrita = false, recuperar } = {}) => {
    if (requisicao.current) return
    const controller = new AbortController()
    requisicao.current = controller
    const { signal } = controller
    setOcupado(true)
    setErro(null)
    setSucesso('')
    if (escrita) onGravando(true)
    try {
      const resposta = await pedido(signal)
      if (!signal.aborted) aplicar(resposta)
    } catch (falha) {
      if (signal.aborted) return
      if (falha.code === 'sessao') {
        onSessaoExpirada()
        return
      }
      let mensagem = mensagens[falha.code] ?? mensagens.indisponivel
      if (recuperar && (falha.status === 409 || falha.status === 404)) {
        try {
          const atual = await recuperar(signal)
          if (signal.aborted) return
          setLista(atual.lista)
          setTela(atual.tela)
        } catch (falhaLeitura) {
          if (signal.aborted) return
          if (falhaLeitura.code === 'sessao') {
            onSessaoExpirada()
            return
          }
          setLista(null)
          setTela(telaLista)
          setSecao((atual) => atual === 'nova' ? 'pedidos' : atual)
          mensagem += ' Não foi possível atualizar a lista. Tente novamente.'
        }
      } else if (escrita && (falha.code === 'indisponivel' || !falha.code)) {
        setLista(null)
        setTela(telaLista)
        setSecao((atual) => atual === 'nova' ? 'pedidos' : atual)
        mensagem = gravacaoIncerta
      }
      setErro({ mensagem, campos: falha.campos })
    } finally {
      if (requisicao.current === controller) {
        requisicao.current = null
        setOcupado(false)
      }
      if (escrita) onGravando(false)
    }
  }, [onGravando, onSessaoExpirada])

  const carregar = useCallback(() => executar(solicitacoes.listar, setLista), [executar])

  useEffect(() => {
    let cancelado = false
    queueMicrotask(() => {
      if (!cancelado) carregar()
    })
    return () => {
      cancelado = true
      requisicao.current?.abort()
      requisicao.current = null
    }
  }, [carregar])

  useEffect(() => titulo.current?.focus(), [modo, secao])

  const recuperar = (signal) => recarregarAposConflito(solicitacoes, usuario, tela, signal)

  function mudarTela(novaTela) {
    setErro(null)
    setSucesso('')
    setTela(novaTela)
  }

  function consultar(id) {
    executar((signal) => solicitacoes.consultar(id, signal), (atual) => {
      setLista((anterior) => anterior?.map((item) => item.id === atual.id ? atual : item) ?? null)
      mudarTela({ modo: 'detalhe', registro: atual })
    }, { recuperar })
  }

  function abrirForm(registro) {
    executar(solicitacoes.listarRecebedoresDisponiveis, (opcoes) => mudarTela({
      modo: registro ? 'edicao' : 'cadastro', registro, recebedores: opcoes,
    }))
  }

  function navegar(destino) {
    if (bloqueado || requisicao.current) return
    if (destino === 'nova' && secao === 'nova' && modo === 'cadastro') return
    if (destino === 'nova' && secao !== 'nova') setOrigemCadastro(secao)
    setSecao(destino)
    mudarTela(telaLista)
    if (destino === 'nova') abrirForm()
  }

  function aplicarRegistro(atual, mensagem) {
    setLista((anterior) => anterior === null ? null
      : [atual, ...anterior.filter(({ id }) => id !== atual.id)].sort((a, b) => b.id - a.id))
    mudarTela({ modo: 'detalhe', registro: atual })
    setSucesso(mensagem)
  }

  function salvar(dados) {
    executar((signal) => registro
      ? solicitacoes.atualizar(registro.id, dados, signal)
      : solicitacoes.cadastrar(dados, signal),
    (atual) => {
      if (!registro && solicitante) {
        setSecao('pedidos')
        setFiltrosSolicitante((atuais) => ({ ...atuais, pedidos: 'TODAS' }))
      }
      aplicarRegistro(atual, registro ? 'Solicitação atualizada.' : 'Solicitação criada.')
    },
    { escrita: true, recuperar })
  }

  function escolherAcao(acao) {
    if (acao === 'editar') abrirForm(registro)
    else mudarTela({ modo: 'confirmacao', registro, acao })
  }

  function confirmar() {
    executar((signal) => acao === 'excluir'
      ? solicitacoes.excluir(registro.id, signal)
      : solicitacoes.transicionar(registro.id, acao, signal),
    (atual) => {
      if (acao === 'excluir') {
        setLista((anterior) => anterior.filter(({ id }) => id !== registro.id))
        mudarTela(telaLista)
        setSucesso(acoesSolicitacao.excluir.sucesso)
      } else {
        aplicarRegistro(atual, acoesSolicitacao[acao].sucesso)
      }
    }, { escrita: true, recuperar })
  }

  const textoTitulo = {
    lista: solicitante ? secoesSolicitante[secao] : secoesRecebedor[secao].titulo,
    detalhe: registro && `Solicitação #${registro.id}`,
    cadastro: 'Nova solicitação',
    edicao: 'Editar solicitação',
    confirmacao: acao && `${acoesSolicitacao[acao].rotulo}?`,
  }[modo]
  function voltar() {
    if (solicitante && secao === 'nova') setSecao(origemCadastro)
    mudarTela(registro && modo !== 'detalhe' ? { modo: 'detalhe', registro } : telaLista)
  }

  const listaVisivel = modo === 'lista' && (!solicitante || secao !== 'nova')
  const tituloNoConteudo = !solicitante && (secao !== 'geral' || !listaVisivel)
  const Titulo = tituloNoConteudo ? 'h1' : 'h2'
  const retorno = secao === 'historico' ? 'Voltar ao histórico'
    : secao === 'pedidos' ? 'Voltar a Meus pedidos' : 'Voltar à visão geral'
  const rotuloVoltar = !solicitante ? (modo === 'detalhe' ? secoesRecebedor[secao].voltar : 'Voltar aos detalhes')
    : secao === 'nova' ? `Voltar para ${secoesSolicitante[origemCadastro]}`
      : modo === 'detalhe' ? retorno : 'Voltar aos detalhes'

  const conteudo = (
    <section className="account-areas condominios-admin" aria-labelledby="solicitacoes-titulo">
      {!listaVisivel && (
        <button className="app-diagnostic" type="button" disabled={bloqueado} onClick={voltar}>
          {rotuloVoltar}
        </button>
      )}
      <div className="condominio-cabecalho">
        <Titulo id="solicitacoes-titulo" tabIndex={-1} ref={titulo}>{textoTitulo}</Titulo>
        {listaVisivel && (
          <div className="condominio-acoes">
            <button className="auth-secondary" type="button" disabled={bloqueado} onClick={carregar}>
              {secao === 'geral' ? 'Atualizar resumo' : 'Atualizar lista'}
            </button>
          </div>
        )}
      </div>
      {ocupado && <p className="condominio-feedback" role="status">Aguarde, processando a operação…</p>}
      {erro && <p className="auth-alert" role="alert">{erro.mensagem}</p>}
      {sucesso && <p className="condominio-sucesso condominio-feedback" role="status">{sucesso}</p>}
      {listaVisivel && solicitante && secao === 'geral' && lista?.length === 0 && (
        <p className="condominio-vazio">Nenhuma solicitação por enquanto.</p>
      )}
      {listaVisivel && solicitante && secao === 'geral' && (
        <>
          {lista?.length > 0 && <ResumoSolicitacoes lista={lista} solicitante />}
          <div className="condominio-acoes" aria-label="Acesso rápido" role="group">
            <button className="auth-primary" type="button" disabled={bloqueado} onClick={() => navegar('nova')}>Nova solicitação</button>
            <button className="auth-secondary" type="button" disabled={bloqueado} onClick={() => navegar('pedidos')}>Meus pedidos</button>
            <button className="auth-secondary" type="button" disabled={bloqueado} onClick={() => navegar('historico')}>Histórico</button>
          </div>
        </>
      )}
      {listaVisivel && solicitante && secao !== 'geral' && lista !== null && (
        <ListaSolicitante secao={secao} lista={lista} usuario={usuario} bloqueado={bloqueado}
          filtro={filtrosSolicitante[secao]} onFiltrar={(valor) => setFiltrosSolicitante((atuais) => ({ ...atuais, [secao]: valor }))}
          onConsultar={consultar} />
      )}
      {solicitante && secao === 'nova' && modo === 'lista' && !bloqueado && (
        <div className="condominio-acoes">
          <button className="auth-secondary" type="button" onClick={() => abrirForm()}>Carregar recebedores novamente</button>
        </div>
      )}
      {listaVisivel && !solicitante && (
        <RecebedorConteudo secao={secao} lista={lista} usuario={usuario} bloqueado={bloqueado} Lista={ListaSolicitacoes}
          filtro={filtrosRecebedor[secao] ?? 'TODAS'} onFiltrar={(valor) => setFiltrosRecebedor((atuais) => ({ ...atuais, [secao]: valor }))}
          onConsultar={consultar} onNavegar={navegar} onSessaoExpirada={onSessaoExpirada} />
      )}
      {modo === 'detalhe' && (
        <DetalhesSolicitacao registro={registro} usuario={usuario} bloqueado={bloqueado} onAcao={escolherAcao} />
      )}
      {(modo === 'cadastro' || modo === 'edicao') && (
        <SolicitacaoForm key={registro?.id ?? 'novo'} registro={registro} recebedores={recebedores} bloqueado={bloqueado}
          errosApi={erro?.campos} onLimparErro={() => setErro(null)} onSalvar={salvar} onCancelar={voltar} />
      )}
      {modo === 'confirmacao' && (
        <ConfirmacaoSolicitacao registro={registro} acao={acao} bloqueado={bloqueado}
          onConfirmar={confirmar} onCancelar={voltar} />
      )}
    </section>
  )
  return Painel
    ? <Painel {...propsPainel} secao={secao} onNavegar={navegar} bloqueado={bloqueado} tituloNoConteudo={tituloNoConteudo}>{conteudo}</Painel>
    : conteudo
}
