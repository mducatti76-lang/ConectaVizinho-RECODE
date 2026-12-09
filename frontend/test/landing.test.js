import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

let servidor
let LandingPage
let LoginForm

before(async () => {
  servidor = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom' })
  const [landing, login] = await Promise.all([
    servidor.ssrLoadModule('/src/components/LandingPage.jsx'),
    servidor.ssrLoadModule('/src/components/LoginForm.jsx'),
  ])
  LandingPage = landing.default
  LoginForm = login.default
})

after(async () => {
  await servidor?.close()
})

const renderizar = (componente, props) => renderToStaticMarkup(createElement(componente, props))

function percorrer(elemento, encontrados = []) {
  if (Array.isArray(elemento)) {
    elemento.forEach((filho) => percorrer(filho, encontrados))
    return encontrados
  }
  if (!elemento || typeof elemento !== 'object') return encontrados
  encontrados.push(elemento)
  percorrer(elemento.props?.children, encontrados)
  return encontrados
}

test('apresenta proposta, perfis e cadastro administrativo', () => {
  const html = renderizar(LandingPage, {})

  assert.match(html, /Sua encomenda recebida\. Sua vizinhança mais conectada\./)
  assert.match(html, /Para solicitantes/)
  assert.match(html, /Para recebedores 60\+/)
  assert.match(html, /cadastro de solicitantes e recebedores é realizado pela administração/)
  assert.doesNotMatch(html, /<img/)
  assert.doesNotMatch(html, /Cadastre-se|Criar conta/)
})

test('apresenta os dois perfis antes das três etapas do recebimento, em ordem', () => {
  const html = renderizar(LandingPage, {})
  const [secao] = html.match(/<section[^>]*id="como-funciona"[^>]*>.*?<\/section>/) ?? []
  const [lista] = html.match(/<ol class="public-steps"[^>]*>.*?<\/ol>/) ?? []

  assert.ok(secao)
  assert.match(secao, /Para solicitantes.*Peça ajuda para uma entrega.*Para recebedores 60\+.*Colabore quando estiver disponível.*<ol class="public-steps"/)
  assert.ok(lista)
  assert.deepEqual(
    [...lista.matchAll(/<li[^>]*>.*?<h3>(.*?)<\/h3><p>(.*?)<\/p><\/li>/g)].map(([, titulo, descricao]) => [titulo, descricao]),
    [
      ['Crie sua solicitação', 'Informe que você precisa receber uma encomenda no seu condomínio.'],
      ['Um vizinho aceita', 'Um morador com 60 anos ou mais do seu condomínio aceita o recebimento.'],
      ['Retire sua encomenda', 'Após a confirmação, retire sua encomenda com o vizinho que recebeu para você.'],
    ],
  )
})

test('apresenta ODS 10 como principal e ODS 8 como complementar, sem atribuir impacto comprovado', () => {
  const html = renderizar(LandingPage, {})
  const [coluna] = html.match(/<div class="public-ods-stack">.*?<\/div><\/section>/) ?? []

  assert.ok(coluna)
  assert.deepEqual([...coluna.matchAll(/<h3[^>]*>(.*?)<\/h3>/g)].map(([, titulo]) => titulo), [
    'ODS 10 — Redução das desigualdades',
    'ODS 8 — Trabalho decente e crescimento econômico',
  ])
  assert.match(coluna, /public-ods--principal.*ODS principal do MVP.*ODS 10/)
  assert.match(coluna, /public-ods--complementar.*ODS complementar.*ODS 8/)
  assert.doesNotMatch(coluna, /ODS 11|Cidades e comunidades sustentáveis/)
  assert.match(coluna, /pode abrir caminhos.*sem pressupor.*resultados já comprovados/)
  assert.match(coluna, /Alinhamento temático proposto para o MVP acadêmico/)
  assert.match(coluna, /não representa vínculo, chancela ou parceria oficial com a ONU/)
})

test('mantém todos os destinos da navegação interna presentes e acessíveis por âncoras', () => {
  const html = renderizar(LandingPage, {})
  const destinos = [...html.matchAll(/href="#([^"]+)"/g)].map((resultado) => resultado[1])

  assert.deepEqual([...new Set(destinos)].sort(), ['como-funciona', 'conteudo-publico', 'inicio', 'proposito'])
  for (const destino of destinos) assert.match(html, new RegExp(`id="${destino}"`))
  assert.match(html, /<nav[^>]*aria-label="Navegação principal"/)
  assert.match(html, />Pular para o conteúdo</)
})

test('encaminha os botões Entrar para a abertura do login', () => {
  let aberturas = 0
  const arvore = LandingPage({ onEntrar: () => { aberturas += 1 } })
  const botoesEntrar = percorrer(arvore).filter((elemento) =>
    elemento.type === 'button' && typeof elemento.props?.onClick === 'function' &&
    String(elemento.props.children).startsWith('Entrar'))

  assert.equal(botoesEntrar.length, 3)
  botoesEntrar.forEach((botao) => botao.props.onClick())
  assert.equal(aberturas, 3)
})

test('login existente permite retornar à página pública sem oferecer cadastro', () => {
  const html = renderizar(LoginForm, { onLogin() {}, onVoltar() {} })

  assert.match(html, />Voltar à página inicial</)
  assert.match(html, />Acesse sua conta</)
  assert.doesNotMatch(html, /Cadastre-se|Criar conta/)
})
