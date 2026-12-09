import { useCallback, useEffect, useRef, useState } from 'react'
import { atualizarListaCondominios, camposCondominio } from '../condominios/dadosCondominio.js'
import { condominios } from '../services/condominios.js'
import CondominioForm from './CondominioForm.jsx'
import './CondominiosAdmin.css'

const mensagens = {
  validacao: 'Confira os dados do formulário e tente novamente.',
  acesso: 'Acesso negado. Confira a permissão da conta e a validade da sessão.',
  nao_encontrado: 'Condomínio não encontrado. Atualize a lista para consultar os registros atuais.',
  vinculado: 'Este condomínio possui usuários vinculados e não pode ser excluído.',
  indisponivel: 'Não foi possível concluir a operação. Confira a conexão e atualize a lista antes de tentar novamente.',
}

const titulos = {
  lista: 'Condomínios cadastrados',
  detalhe: 'Detalhes do condomínio',
  cadastro: 'Novo condomínio',
  edicao: 'Editar condomínio',
  exclusao: 'Excluir condomínio?',
}

export default function CondominiosAdmin({ onVoltar, onSessaoExpirada, onGravando, saindo }) {
  const [lista, setLista] = useState(null)
  const [tela, setTela] = useState({ modo: 'lista' })
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState(null)
  const [sucesso, setSucesso] = useState('')
  const requisicao = useRef(null)
  const titulo = useRef(null)

  const executar = useCallback(async (pedido, aplicar, escrita = false) => {
    if (requisicao.current) return
    const controller = new AbortController()
    requisicao.current = controller
    setOcupado(true)
    setErro(null)
    setSucesso('')
    if (escrita) onGravando(true)

    try {
      const resultado = await pedido(controller.signal)
      if (!controller.signal.aborted) aplicar(resultado)
    } catch (falha) {
      if (controller.signal.aborted) return
      if (falha.code === 'sessao') onSessaoExpirada()
      else setErro(falha)
    } finally {
      if (escrita) onGravando(false)
      if (requisicao.current === controller) {
        requisicao.current = null
        setOcupado(false)
      }
    }
  }, [onGravando, onSessaoExpirada])

  const carregar = useCallback(() => executar(condominios.listar, setLista), [executar])

  useEffect(() => {
    // No StrictMode a limpeza inicial pode cancelar o efeito antes de iniciar a consulta.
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

  useEffect(() => {
    titulo.current?.focus()
  }, [tela.modo])

  const bloqueado = ocupado || saindo
  const { modo, condominio } = tela

  function mudarTela(modo, condominio) {
    setErro(null)
    setSucesso('')
    setTela({ modo, condominio })
  }

  function abrir(id, destino) {
    executar((signal) => condominios.consultar(id, signal),
      (registro) => mudarTela(destino, registro))
  }

  function salvar(dados) {
    executar(
      (signal) => condominio
        ? condominios.atualizar(condominio.id, dados, signal)
        : condominios.cadastrar(dados, signal),
      (registro) => {
        setLista((atual) => atualizarListaCondominios(atual ?? [], registro.id, registro))
        mudarTela('lista')
        setSucesso(condominio ? 'Condomínio atualizado.' : 'Condomínio cadastrado.')
      },
      true,
    )
  }

  function excluir() {
    executar((signal) => condominios.excluir(condominio.id, signal), () => {
      setLista((atual) => atualizarListaCondominios(atual, condominio.id))
      mudarTela('lista')
      setSucesso('Condomínio excluído.')
    }, true)
  }

  function voltar() {
    if (modo === 'lista') onVoltar()
    else mudarTela('lista')
  }

  return (
    <section className="account-areas condominios-admin" aria-labelledby="condominios-titulo">
      <button className="app-diagnostic" type="button" disabled={bloqueado} onClick={voltar}>
        {modo === 'lista' ? 'Voltar à área administrativa' : 'Voltar à lista'}
      </button>
      <div className="condominio-cabecalho">
        <h2 id="condominios-titulo" ref={titulo} tabIndex={-1}>{titulos[modo]}</h2>
        {modo === 'lista' && (
          <div className="condominio-acoes">
            <button className="auth-secondary" type="button" onClick={carregar} disabled={bloqueado}>
              {lista === null && erro ? 'Tentar novamente' : 'Atualizar lista'}
            </button>
            <button className="auth-primary" type="button" disabled={bloqueado || lista === null}
              onClick={() => mudarTela('cadastro')}>Novo condomínio</button>
          </div>
        )}
      </div>
      {ocupado && <p className="condominio-feedback" role="status">Aguarde, consultando ou salvando dados…</p>}
      {erro && <p className="auth-alert" role="alert">{mensagens[erro.code] ?? mensagens.indisponivel}</p>}
      {sucesso && <p className="condominio-sucesso condominio-feedback" role="status">{sucesso}</p>}

      {modo === 'lista' && lista?.length === 0 && <p className="condominio-vazio">Nenhum condomínio cadastrado.</p>}
      {modo === 'lista' && lista?.length > 0 && (
        <ul className="condominio-lista" aria-label="Condomínios cadastrados">
          {lista.map((item) => (
            <li className="condominio-item" key={item.id}>
              <div>
                <h3>{item.nome}</h3>
                <p>{item.logradouro}, {item.numero} · {item.cidade}/{item.uf}</p>
              </div>
              <div className="condominio-acoes">
                <button className="auth-secondary" type="button" disabled={bloqueado}
                  aria-label={`Consultar ${item.nome}`} onClick={() => abrir(item.id, 'detalhe')}>Consultar</button>
                <button className="auth-secondary" type="button" disabled={bloqueado}
                  aria-label={`Editar ${item.nome}`} onClick={() => abrir(item.id, 'edicao')}>Editar</button>
                <button className="auth-secondary condominio-excluir" type="button" disabled={bloqueado}
                  aria-label={`Excluir ${item.nome}`} onClick={() => mudarTela('exclusao', item)}>Excluir</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {modo === 'detalhe' && (
        <dl className="condominio-detalhes">
          {camposCondominio.map(({ chave, rotulo }) => (
            <div key={chave}>
              <dt>{rotulo}</dt>
              <dd>{condominio[chave]}</dd>
            </div>
          ))}
        </dl>
      )}

      {(modo === 'cadastro' || modo === 'edicao') && (
        <CondominioForm key={condominio?.id ?? 'novo'} condominio={condominio} bloqueado={bloqueado}
          errosApi={erro?.campos} onLimparErro={() => setErro(null)} onSalvar={salvar} onCancelar={voltar} />
      )}

      {modo === 'exclusao' && (
        <div className="condominio-confirmacao">
          <p>Confirme a exclusão de <strong>{condominio.nome}</strong>. Essa ação é permanente.</p>
          <div className="condominio-acoes">
            <button className="auth-secondary" type="button" disabled={bloqueado} onClick={voltar}>Cancelar</button>
            <button className="auth-primary condominio-perigo" type="button" disabled={bloqueado} onClick={excluir}>
              Confirmar exclusão
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
