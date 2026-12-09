import { useCallback, useEffect, useRef, useState } from 'react'
import { condominios } from '../services/condominios.js'
import { usuarios } from '../services/usuarios.js'
import { camposTexto, perfisMorador } from '../usuarios/dadosUsuario.js'
import UsuarioForm from './UsuarioForm.jsx'
import './CondominiosAdmin.css'

const mensagens = {
  validacao: 'Confira os dados do formulário e tente novamente.',
  acesso: 'Acesso negado. Confira sua permissão administrativa e entre novamente se necessário.',
  nao_encontrado: 'Usuário não encontrado. Volte à lista e atualize os registros.',
  email_duplicado: 'Já existe um usuário com este e-mail.',
  vinculado: 'Este usuário possui registros vinculados e não pode ser excluído.',
  conflito: 'Os dados entram em conflito com registros existentes. Atualize a lista e confira os dados.',
  indisponivel: 'Não foi possível carregar os dados. Confira a conexão e tente novamente.',
}
const gravacaoIncerta = 'Não foi possível confirmar a operação. Volte à lista e atualize os registros antes de tentar novamente.'

const titulos = {
  lista: 'Usuários cadastrados',
  detalhe: 'Detalhes do usuário',
  cadastro: 'Novo usuário',
  edicao: 'Editar usuário',
  exclusao: 'Excluir usuário definitivamente?',
}

const situacao = ({ ativo }) => ativo ? 'Ativo' : 'Inativo'
const nomeCondominio = (usuario, opcoes) => opcoes.find(({ id }) => id === usuario.condominioId)?.nome ??
  `Condomínio #${usuario.condominioId}`
const dataBrasileira = (data) => data.split('-').reverse().join('/')

export function ListaUsuarios({ lista, condominios, bloqueado, onAbrir, onConfirmarExclusao }) {
  return (
    <ul className="condominio-lista" aria-label="Usuários cadastrados">
      {lista.map((usuario) => (
        <li className="condominio-item" key={usuario.id}>
          <div>
            <h3>{usuario.nome}</h3>
            <p>{usuario.email}</p>
            <p>{perfisMorador[usuario.perfil].rotulo} · {nomeCondominio(usuario, condominios)} · {situacao(usuario)}</p>
          </div>
          <div className="condominio-acoes">
            <button className="auth-secondary" type="button" disabled={bloqueado}
              aria-label={`Consultar ${usuario.nome}`} onClick={() => onAbrir(usuario.id, 'detalhe')}>Consultar</button>
            <button className="auth-secondary" type="button" disabled={bloqueado}
              aria-label={`Editar ${usuario.nome}`} onClick={() => onAbrir(usuario.id, 'edicao')}>Editar</button>
            <button className="auth-secondary condominio-excluir" type="button" disabled={bloqueado}
              aria-label={`Excluir ${usuario.nome}`} onClick={() => onConfirmarExclusao(usuario)}>Excluir</button>
          </div>
        </li>
      ))}
    </ul>
  )
}

export function DetalhesUsuario({ usuario, condominios }) {
  const campos = [
    ...camposTexto.filter(({ chave }) => chave !== 'sugestaoHorarios')
      .map(({ chave, rotulo }) => [rotulo, usuario[chave]]),
    ['Data de nascimento', dataBrasileira(usuario.dataNascimento)],
    ['Perfil', perfisMorador[usuario.perfil].rotulo],
    ['Condomínio', nomeCondominio(usuario, condominios)],
    ['Acesso à conta', situacao(usuario)],
  ]
  if (usuario.perfil === 'RECEBEDOR') {
    campos.push(['Disponibilidade para receber encomendas', usuario.disponivel ? 'Disponível' : 'Indisponível'],
      ['Sugestão de horários', usuario.sugestaoHorarios])
  }
  if (usuario.criadoEm) campos.push(['Cadastro', dataBrasileira(usuario.criadoEm.split('T')[0])])

  return (
    <dl className="condominio-detalhes">
      {campos.map(([rotulo, valor]) => (
        <div key={rotulo}><dt>{rotulo}</dt><dd>{valor || 'Não informado'}</dd></div>
      ))}
    </dl>
  )
}

export default function UsuariosAdmin({ onVoltar, onSessaoExpirada, onGravando, saindo }) {
  const [lista, setLista] = useState(null)
  const [opcoes, setOpcoes] = useState([])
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
      else setErro({ code: falha.code, campos: falha.campos, escrita })
    } finally {
      if (requisicao.current === controller) {
        controller.abort()
        requisicao.current = null
        setOcupado(false)
      }
      if (escrita) onGravando(false)
    }
  }, [onGravando, onSessaoExpirada])

  const carregar = useCallback(() => executar(
    (signal) => Promise.all([usuarios.listar(signal), condominios.listar(signal)]),
    ([registros, opcoesCondominio]) => {
      setLista(registros)
      setOpcoes(opcoesCondominio)
    },
  ), [executar])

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

  useEffect(() => {
    titulo.current?.focus()
  }, [tela.modo])

  const { modo, usuario } = tela
  const bloqueado = ocupado || saindo
  const mensagemErro = erro && (erro.escrita && erro.code === 'indisponivel'
    ? gravacaoIncerta
    : mensagens[erro.code] ?? mensagens.indisponivel)

  function mudarTela(modo, usuario) {
    setErro(null)
    setSucesso('')
    setTela({ modo, usuario })
  }

  function voltar() {
    if (modo === 'lista') onVoltar()
    else mudarTela('lista')
  }

  function abrir(id, destino) {
    executar((signal) => usuarios.consultar(id, signal), (registro) => mudarTela(destino, registro))
  }

  function salvar(dados) {
    executar((signal) => usuario
      ? usuarios.atualizar(usuario.id, dados, signal)
      : usuarios.cadastrar(dados, signal), (registro) => {
      setLista((atual) => [...atual.filter(({ id }) => id !== registro.id), registro].sort((a, b) => a.id - b.id))
      mudarTela('lista')
      let mensagem = 'Usuário cadastrado.'
      if (usuario) {
        mensagem = usuario.ativo === registro.ativo ? 'Usuário atualizado.'
          : registro.ativo ? 'Usuário reativado.' : 'Usuário desativado.'
      }
      setSucesso(mensagem)
    }, true)
  }

  function excluir() {
    executar((signal) => usuarios.excluir(usuario.id, signal), () => {
      setLista((atual) => atual.filter(({ id }) => id !== usuario.id))
      mudarTela('lista')
      setSucesso('Usuário excluído definitivamente.')
    }, true)
  }

  return (
    <section className="account-areas condominios-admin" aria-labelledby="usuarios-titulo" aria-busy={ocupado}>
      <button className="app-diagnostic" type="button" disabled={bloqueado} onClick={voltar}>
        {modo === 'lista' ? 'Voltar à área administrativa' : 'Voltar à lista'}
      </button>
      <div className="condominio-cabecalho">
        <h2 id="usuarios-titulo" ref={titulo} tabIndex={-1}>{titulos[modo]}</h2>
        {modo === 'lista' && (
          <div className="condominio-acoes">
            <button className="auth-secondary" type="button" disabled={bloqueado} onClick={carregar}>
              {lista === null && erro ? 'Tentar novamente' : 'Atualizar lista'}
            </button>
            <button className="auth-primary" type="button" disabled={bloqueado || opcoes.length === 0}
              onClick={() => mudarTela('cadastro')}>Novo usuário</button>
          </div>
        )}
      </div>
      {ocupado && <p className="condominio-feedback" role="status">Aguarde, processando a operação…</p>}
      {mensagemErro && <p className="auth-alert" role="alert">{mensagemErro}</p>}
      {sucesso && <p className="condominio-sucesso condominio-feedback" role="status">{sucesso}</p>}
      {modo === 'lista' && lista !== null && opcoes.length === 0 && (
        <p>Cadastre um condomínio para poder cadastrar usuários.</p>
      )}
      {modo === 'lista' && lista?.length === 0 && <p className="condominio-vazio">Nenhum usuário cadastrado.</p>}
      {modo === 'lista' && lista?.length > 0 && (
        <>
          <p className="condominio-feedback">
            Para desativar ou reativar uma conta, abra <strong>Editar</strong> e altere <strong>Acesso à conta</strong>.
          </p>
          <ListaUsuarios lista={lista} condominios={opcoes} bloqueado={bloqueado} onAbrir={abrir}
            onConfirmarExclusao={(registro) => mudarTela('exclusao', registro)} />
        </>
      )}
      {modo === 'detalhe' && <DetalhesUsuario usuario={usuario} condominios={opcoes} />}
      {(modo === 'cadastro' || modo === 'edicao') && (
        <UsuarioForm key={usuario?.id ?? 'novo'} usuario={usuario} condominios={opcoes} bloqueado={bloqueado}
          errosApi={erro?.campos} onLimparErro={() => setErro(null)} onSalvar={salvar} onCancelar={voltar} />
      )}
      {modo === 'exclusao' && (
        <div className="condominio-confirmacao">
          <p>Confirme a exclusão definitiva de <strong>{usuario.nome}</strong>. Essa ação é permanente.</p>
          <p>Para manter o registro e bloquear o login, cancele e escolha Inativo em Editar → Acesso à conta.</p>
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
