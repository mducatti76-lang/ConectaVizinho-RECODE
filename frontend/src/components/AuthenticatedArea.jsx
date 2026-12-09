import { useState } from 'react'
import { secoesRecebedor } from '../solicitacoes/navegacaoRecebedor.js'
import { secoesSolicitante } from '../solicitacoes/navegacaoSolicitante.js'
import CondominiosAdmin from './CondominiosAdmin.jsx'
import UsuariosAdmin from './UsuariosAdmin.jsx'
import SolicitacoesArea from './SolicitacoesArea.jsx'

const areas = [
  { nome: 'Condomínios', descricao: 'Cadastro e organização dos condomínios da comunidade.',
    acao: 'Gerenciar condomínios', Componente: CondominiosAdmin },
  { nome: 'Usuários', descricao: 'Gestão das contas de moradores e seus perfis.',
    acao: 'Gerenciar usuários', Componente: UsuariosAdmin },
  { nome: 'Solicitações', descricao: 'Acompanhamento dos pedidos de recebimento de encomendas.' },
]

function PainelAutenticado({ usuario, onLogout, saindo, aviso, adminGravando, onGravando, onSessaoExpirada,
  children, secao, onNavegar, bloqueado, tituloNoConteudo }) {
  const [gestaoAberta, setGestaoAberta] = useState(null)
  const administrador = usuario.perfil === 'ADMINISTRADOR'
  const solicitante = usuario.perfil === 'SOLICITANTE'
  const recebedor = usuario.perfil === 'RECEBEDOR'
  const morador = solicitante || recebedor
  const classePerfil = solicitante ? ' account-panel--solicitante' : recebedor ? ' account-panel--recebedor' : ''
  const destinos = solicitante ? Object.entries(secoesSolicitante)
    : Object.entries(secoesRecebedor).map(([destino, { titulo }]) => [destino, titulo])
  const Gestao = administrador ? areas.find(({ nome }) => nome === gestaoAberta)?.Componente : null

  return (
    <section className={`account-panel${classePerfil}`} aria-labelledby={tituloNoConteudo ? 'solicitacoes-titulo' : 'conta-titulo'} aria-busy={saindo}>
      <aside className="account-sidebar" aria-label="Navegação principal">
        <div>
          <div className="sidebar-brand">
            <span className="sidebar-brand-mark" aria-hidden="true">CV</span>
            <span>ConectaVizinho</span>
          </div>
          <p className="sidebar-section-label">Menu</p>
          <nav className="sidebar-nav">
            {morador ? destinos.map(([destino, rotulo]) => (
              <button key={destino} className={secao === destino ? 'is-active' : ''} type="button"
                disabled={bloqueado || adminGravando} onClick={() => onNavegar(destino)}
                aria-current={secao === destino ? 'page' : undefined}>{rotulo}</button>
            )) : (
              <button className={!Gestao ? 'is-active' : ''} type="button" disabled={saindo || adminGravando}
                onClick={() => setGestaoAberta(null)} aria-current={!Gestao ? 'page' : undefined}>
                Visão geral
              </button>
            )}
            {administrador && areas.filter(({ acao }) => acao).map(({ nome }) => (
              <button key={nome} className={gestaoAberta === nome ? 'is-active' : ''} type="button"
                disabled={saindo || adminGravando} onClick={() => setGestaoAberta(nome)}
                aria-current={gestaoAberta === nome ? 'page' : undefined}>{nome}</button>
            ))}
          </nav>
        </div>
        <div className="sidebar-account">
          <span className="sidebar-avatar" aria-hidden="true">{usuario.nome.trim().charAt(0).toUpperCase()}</span>
          <div><strong>{usuario.nome}</strong><span>{usuario.perfil.toLowerCase()}</span></div>
          <button type="button" onClick={onLogout} disabled={saindo || adminGravando}>
            {saindo ? 'Saindo…' : 'Sair'}
          </button>
        </div>
      </aside>
      <main className="account-content">
        {!tituloNoConteudo && (
          <div className="account-header">
            <div>
              <p className="account-role">{usuario.perfil}</p>
              <h1 id="conta-titulo">{Gestao ? gestaoAberta : morador ? `Olá, ${usuario.nome.split(' ')[0]}!` : `Boas-vindas, ${usuario.nome}!`}</h1>
              <p>{Gestao ? 'Gerencie os registros da comunidade.' : morador
                ? 'Acompanhe as encomendas da sua comunidade em um só lugar.'
                : 'Área administrativa do ConectaVizinho.'}</p>
            </div>
            <div className="account-date" aria-label="Contexto da página">Comunidade conectada</div>
          </div>
        )}
        {aviso && <p className="auth-alert" role="alert">{aviso}</p>}
        {Gestao && (
          <Gestao onVoltar={() => setGestaoAberta(null)} onSessaoExpirada={onSessaoExpirada}
            onGravando={onGravando} saindo={saindo} />
        )}
        {children}
        {administrador && !Gestao && (
          <section className="account-areas" aria-labelledby="areas-titulo">
            <div className="section-heading">
              <div><p className="section-kicker">Administração</p><h2 id="areas-titulo">Áreas administrativas</h2></div>
              <p>Escolha uma área para consultar e manter os registros.</p>
            </div>
            <ul className="areas-list">
              {areas.map(({ nome, descricao, acao }) => (
                <li key={nome}>
                  <span className="area-card-index" aria-hidden="true">0{areas.findIndex((area) => area.nome === nome) + 1}</span>
                  <h3>{nome}</h3>
                  <p>{descricao}</p>
                  {acao ? (
                    <button className="auth-primary condominio-entrada" type="button" disabled={saindo}
                      onClick={() => setGestaoAberta(nome)}>{acao}</button>
                  ) : <p className="area-card-note">Operado pelos perfis de moradores.</p>}
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </section>
  )
}

export default function AuthenticatedArea(props) {
  const { usuario, onSessaoExpirada, onGravando, saindo } = props
  const propsSolicitacoes = { usuario, onSessaoExpirada, onGravando, saindo }
  if (usuario.perfil === 'SOLICITANTE' || usuario.perfil === 'RECEBEDOR') {
    return <SolicitacoesArea {...propsSolicitacoes} Painel={PainelAutenticado} propsPainel={props} />
  }
  return <PainelAutenticado {...props} />
}
