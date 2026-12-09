import { camposCondominio } from '../condominios/dadosCondominio.js'
import { auth } from './auth.js'

const rota = '/api/admin/condominios'

class CondominioError extends Error {
  constructor(code, campos = {}) {
    super(code)
    this.code = code
    this.campos = campos
  }
}

function errosDosCampos(dados) {
  if (dados?.erro !== 'dados_invalidos') return {}
  return Object.fromEntries(camposCondominio.flatMap(({ chave }) => {
    const mensagem = dados.campos?.[chave]
    return typeof mensagem === 'string' && mensagem ? [[chave, mensagem]] : []
  }))
}

function registroValido(registro) {
  return Number.isSafeInteger(registro?.id) && camposCondominio.every(({ chave }) => typeof registro[chave] === 'string')
}

export function createCondominioService(transporte = auth) {
  async function requisitar(metodo, id, dados, signal) {
    const path = id === undefined ? rota : `${rota}/${encodeURIComponent(id)}`
    const opcoes = { method: metodo, signal }
    if (dados) {
      opcoes.body = JSON.stringify(dados)
      opcoes.headers = { 'Content-Type': 'application/json' }
    }
    const resposta = metodo === 'GET'
      ? await transporte.request(path, opcoes)
      : await transporte.requestWithCsrf(path, opcoes)

    if (resposta.status === 400) {
      const validacao = await resposta.json().catch(() => null)
      throw new CondominioError('validacao', errosDosCampos(validacao))
    }
    if (resposta.status === 404) throw new CondominioError('nao_encontrado')
    if (resposta.status === 409) throw new CondominioError('vinculado')
    if (metodo === 'DELETE' && resposta.status === 204) return
    if (resposta.status !== (metodo === 'POST' ? 201 : 200) || metodo === 'DELETE') {
      throw new CondominioError('indisponivel')
    }

    const resultado = await resposta.json().catch(() => null)
    const valido = metodo === 'GET' && id === undefined
      ? Array.isArray(resultado) && resultado.every(registroValido)
      : registroValido(resultado)
    if (!valido) throw new CondominioError('indisponivel')
    return resultado
  }

  return {
    listar: (signal) => requisitar('GET', undefined, undefined, signal),
    consultar: (id, signal) => requisitar('GET', id, undefined, signal),
    cadastrar: (dados, signal) => requisitar('POST', undefined, dados, signal),
    atualizar: (id, dados, signal) => requisitar('PUT', id, dados, signal),
    excluir: (id, signal) => requisitar('DELETE', id, undefined, signal),
  }
}

export const condominios = createCondominioService()
