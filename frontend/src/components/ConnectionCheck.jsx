import { useEffect, useState } from 'react'
import './ConnectionCheck.css'

const checks = [
  { id: 'api', name: 'API Java', endpoint: '/api/health' },
  { id: 'database', name: 'Banco de dados', endpoint: '/api/db-health' },
]

const initialResults = Object.fromEntries(
  checks.map(({ id }) => [id, { state: 'loading' }]),
)

async function requestCheck(endpoint, signal) {
  let response

  try {
    response = await fetch(endpoint, {
      headers: { Accept: 'application/json' },
      signal,
    })
  } catch (error) {
    if (error.name === 'AbortError') {
      throw error
    }

    throw new Error(
      'Não foi possível acessar o backend. Confirme se ele está em execução na porta 8080.',
    )
  }

  let data = null

  try {
    data = await response.json()
  } catch {
    // A mensagem de status HTTP ainda é útil quando o corpo não contém JSON.
  }

  if (!response.ok) {
    const detail = data?.status ? ` (${data.status})` : ''
    throw new Error(`A API respondeu com HTTP ${response.status}${detail}.`)
  }

  if (!data || typeof data !== 'object') {
    throw new Error('A API retornou uma resposta em formato inesperado.')
  }

  return data
}

function ResultDetails({ result }) {
  if (result.state === 'loading') {
    return <p className="connection-message">Consultando...</p>
  }

  if (result.state === 'error') {
    return <p className="connection-message">{result.message}</p>
  }

  return (
    <dl className="connection-details">
      {Object.entries(result.data).map(([key, value]) => (
        <div key={key}>
          <dt>{key}</dt>
          <dd>{String(value)}</dd>
        </div>
      ))}
    </dl>
  )
}

function ConnectionCheck() {
  const [results, setResults] = useState(initialResults)
  const [refreshCount, setRefreshCount] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    checks.forEach((check) => {
      requestCheck(check.endpoint, controller.signal)
        .then((data) => {
          setResults((current) => ({
            ...current,
            [check.id]: { state: 'success', data },
          }))
        })
        .catch((error) => {
          if (error.name === 'AbortError') {
            return
          }

          setResults((current) => ({
            ...current,
            [check.id]: { state: 'error', message: error.message },
          }))
        })
    })

    return () => controller.abort()
  }, [refreshCount])

  const isLoading = Object.values(results).some(
    ({ state }) => state === 'loading',
  )

  function refreshChecks() {
    setResults(initialResults)
    setRefreshCount((count) => count + 1)
  }

  return (
    <section className="connection-check" aria-labelledby="connection-title">
      <div className="connection-heading">
        <div>
          <p className="connection-eyebrow">Etapa 4.4</p>
          <h1 id="connection-title">Integração React e Spring Boot</h1>
          <p>Verificação provisória da API e da conexão com o MySQL.</p>
        </div>
        <button
          type="button"
          onClick={refreshChecks}
          disabled={isLoading}
        >
          {isLoading ? 'Atualizando...' : 'Atualizar testes'}
        </button>
      </div>

      <div className="connection-grid" aria-live="polite">
        {checks.map((check) => {
          const result = results[check.id]

          return (
            <article
              className={`connection-card connection-card--${result.state}`}
              key={check.id}
            >
              <div className="connection-card-heading">
                <div>
                  <h2>{check.name}</h2>
                  <code>{check.endpoint}</code>
                </div>
                <span className="connection-status">
                  {result.state === 'loading' && 'Carregando'}
                  {result.state === 'success' && 'Sucesso'}
                  {result.state === 'error' && 'Erro'}
                </span>
              </div>
              <ResultDetails result={result} />
            </article>
          )
        })}
      </div>
    </section>
  )
}

export default ConnectionCheck
