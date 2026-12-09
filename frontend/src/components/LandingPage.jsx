import './LandingPage.css'

const etapas = [
  {
    titulo: 'Crie sua solicitação',
    descricao: 'Informe que você precisa receber uma encomenda no seu condomínio.',
  },
  {
    titulo: 'Um vizinho aceita',
    descricao: 'Um morador com 60 anos ou mais do seu condomínio aceita o recebimento.',
  },
  {
    titulo: 'Retire sua encomenda',
    descricao: 'Após a confirmação, retire sua encomenda com o vizinho que recebeu para você.',
  },
]

const objetivos = [
  {
    numero: 10,
    papel: 'principal',
    rotulo: 'ODS principal do MVP',
    titulo: 'Redução das desigualdades',
    descricao: 'O ConectaVizinho foi concebido para favorecer a inclusão social, a participação comunitária e a valorização de pessoas com 60 anos ou mais como participantes ativas da rede de apoio.',
  },
  {
    numero: 8,
    papel: 'complementar',
    rotulo: 'ODS complementar',
    titulo: 'Trabalho decente e crescimento econômico',
    descricao: 'De forma complementar, o projeto pode abrir caminhos para futuras oportunidades de participação econômica, sem pressupor renda, trabalho formal ou resultados já comprovados.',
  },
]

const Brand = () => (
  <span className="public-brand">
    <span className="public-brand-mark" aria-hidden="true"><span /><span /><span /></span>
    <span>ConectaVizinho</span>
  </span>
)

export default function LandingPage({ onEntrar, onDiagnostico }) {
  return (
    <div className="public-page">
      <a className="public-skip-link" href="#conteudo-publico">Pular para o conteúdo</a>

      <header className="public-header">
        <a className="public-brand-link" href="#inicio" aria-label="ConectaVizinho — início">
          <Brand />
        </a>
        <nav className="public-nav" aria-label="Navegação principal">
          <a href="#como-funciona">Como funciona</a>
          <a href="#proposito">Propósito</a>
          <button className="public-button public-button--small" type="button" onClick={onEntrar}>Entrar</button>
        </nav>
      </header>

      <main id="conteudo-publico">
        <section className="public-hero" id="inicio" aria-labelledby="hero-titulo">
          <div className="public-hero-copy">
            <p className="public-eyebrow">Colaboração dentro do condomínio</p>
            <h1 id="hero-titulo">Sua encomenda recebida. Sua vizinhança mais conectada.</h1>
            <p className="public-hero-text">
              O ConectaVizinho aproxima moradores que precisam de ajuda para receber entregas de pessoas
              com 60 anos ou mais disponíveis para colaborar, priorizando conexões no mesmo condomínio.
            </p>
            <div className="public-hero-actions">
              <button className="public-button" type="button" onClick={onEntrar}>Entrar na plataforma</button>
              <a className="public-text-link" href="#como-funciona">Conhecer o funcionamento</a>
            </div>
          </div>
          <aside className="public-access-note" aria-labelledby="acesso-titulo">
            <span className="public-access-icon" aria-hidden="true">CV</span>
            <div>
              <h2 id="acesso-titulo">Acesso nesta versão</h2>
              <p>O cadastro de solicitantes e recebedores é realizado pela administração.</p>
            </div>
          </aside>
        </section>

        <section className="public-section public-how" id="como-funciona" aria-labelledby="como-titulo">
          <div className="public-section-heading">
            <p className="public-eyebrow">Como funciona</p>
            <h2 id="como-titulo">Dois perfis, uma rede de apoio</h2>
            <p>Cada morador participa de acordo com seu perfil e acompanha as solicitações pela área autenticada.</p>
          </div>
          <div className="public-role-grid">
            <article className="public-role-card">
              <span className="public-role-label">Para solicitantes</span>
              <h3>Peça ajuda para uma entrega</h3>
              <ol>
                <li>Registre a solicitação e informe os dados da encomenda.</li>
                <li>Escolha entre os recebedores disponíveis apresentados pela plataforma.</li>
                <li>Acompanhe o recebimento e confirme a retirada.</li>
              </ol>
            </article>
            <article className="public-role-card public-role-card--dark">
              <span className="public-role-label">Para recebedores 60+</span>
              <h3>Colabore quando estiver disponível</h3>
              <ol>
                <li>Consulte solicitações destinadas ao seu perfil.</li>
                <li>Aceite uma entrega compatível com sua disponibilidade.</li>
                <li>Confirme o recebimento para avisar o solicitante.</li>
              </ol>
            </article>
          </div>
          <ol className="public-steps" role="list" aria-label="Etapas do recebimento de uma encomenda">
            {etapas.map(({ titulo, descricao }, indice) => (
              <li className="public-step" key={titulo}>
                <span className="public-step-number" aria-hidden="true">{indice + 1}</span>
                <h3>{titulo}</h3>
                <p>{descricao}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="public-section public-purpose" id="proposito" aria-labelledby="proposito-titulo">
          <div className="public-purpose-copy">
            <p className="public-eyebrow">Nosso propósito</p>
            <h2 id="proposito-titulo">Fortalecer a colaboração entre gerações</h2>
            <p>
              A plataforma propõe transformar uma necessidade cotidiana em oportunidade de cooperação entre vizinhos.
              A participação de pessoas com 60 anos ou mais como recebedoras busca valorizar sua presença ativa na comunidade,
              enquanto a prioridade para o mesmo condomínio mantém a ajuda próxima.
            </p>
          </div>
          <div className="public-ods-stack">
            <div className="public-ods-heading">
              <p className="public-ods-kicker">Objetivos do desenvolvimento sustentável</p>
              <p>Alinhamento temático proposto para o MVP acadêmico.</p>
            </div>
            {objetivos.map(({ numero, papel, rotulo, titulo, descricao }) => (
              <article className={`public-ods public-ods--${papel}`} key={numero} aria-labelledby={`ods-${numero}-titulo`}>
                <span className="public-ods-number" aria-hidden="true">{numero}</span>
                <div>
                  <p className="public-ods-role">{rotulo}</p>
                  <h3 id={`ods-${numero}-titulo`}>ODS {numero} — {titulo}</h3>
                  <p>{descricao}</p>
                </div>
              </article>
            ))}
            <p className="public-ods-note">
              O alinhamento é uma referência acadêmica e não representa vínculo, chancela ou parceria oficial com a ONU.
            </p>
          </div>
        </section>

        <section className="public-final-call" aria-labelledby="chamada-titulo">
          <div>
            <p className="public-eyebrow">Já possui cadastro?</p>
            <h2 id="chamada-titulo">Acesse sua área no ConectaVizinho</h2>
          </div>
          <button className="public-button public-button--light" type="button" onClick={onEntrar}>Entrar</button>
        </section>
      </main>

      <footer className="public-footer">
        <Brand />
        <p>Projeto acadêmico para colaboração entre vizinhos.</p>
        <button className="public-diagnostic" type="button" onClick={onDiagnostico}>Diagnóstico de conexão</button>
      </footer>
    </div>
  )
}
