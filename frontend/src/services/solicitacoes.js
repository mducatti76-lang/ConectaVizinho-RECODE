import { acoesSolicitacao, dataValida, statusSolicitacao } from '../solicitacoes/dadosSolicitacao.js'
import { auth } from './auth.js'

const rota = '/api/solicitacoes'
const campos = ['recebedorId', 'descricao', 'dataPrevista']
const conflitos = {
  estado_invalido: 'estado_invalido',
  participantes_inelegiveis: 'participantes_inelegiveis',
  solicitacao_concorrente: 'solicitacao_concorrente',
}

class SolicitacaoError extends Error {
  constructor(code, campos = {}, status) {
    super(code)
    this.code = code
    this.campos = campos
    this.status = status
  }
}

const idValido = (id) => Number.isSafeInteger(id) && id > 0

function lerParticipante(dados) {
  if (!idValido(dados?.id) || typeof dados.nome !== 'string') throw new SolicitacaoError('indisponivel')
  return { id: dados.id, nome: dados.nome }
}

function lerSolicitacao(dados) {
  if (!idValido(dados?.id) || !Object.hasOwn(statusSolicitacao, dados.status) ||
      typeof dados.descricao !== 'string' || (dados.dataPrevista !== null && !dataValida(dados.dataPrevista)) ||
      typeof dados.criadoEm !== 'string' || typeof dados.atualizadoEm !== 'string') {
    throw new SolicitacaoError('indisponivel')
  }
  return {
    id: dados.id,
    solicitante: lerParticipante(dados.solicitante),
    recebedor: lerParticipante(dados.recebedor),
    descricao: dados.descricao,
    dataPrevista: dados.dataPrevista,
    status: dados.status,
    criadoEm: dados.criadoEm,
    atualizadoEm: dados.atualizadoEm,
  }
}

function lerLista(dados, lerItem) {
  if (!Array.isArray(dados)) throw new SolicitacaoError('indisponivel')
  return dados.map(lerItem)
}

function errosDosCampos(dados) {
  return Object.fromEntries(campos.flatMap((campo) => {
    const mensagem = dados?.campos?.[campo]
    return typeof mensagem === 'string' && mensagem ? [[campo, mensagem]] : []
  }))
}

export function createSolicitacaoService(transporte = auth) {
  async function requisitar(metodo, caminho, esperado, signal, dados) {
    const opcoes = { method: metodo, signal }
    if (dados) {
      opcoes.body = JSON.stringify(Object.fromEntries(campos.map((campo) => [campo, dados[campo]])))
      opcoes.headers = { 'Content-Type': 'application/json' }
    }
    const resposta = metodo === 'GET'
      ? await transporte.request(caminho, opcoes)
      : await transporte.requestWithCsrf(caminho, opcoes)
    if (resposta.status === 400) {
      throw new SolicitacaoError('validacao', errosDosCampos(await resposta.json().catch(() => null)), 400)
    }
    if (resposta.status === 404) throw new SolicitacaoError('nao_encontrada', {}, 404)
    if (resposta.status === 409) {
      const { erro } = await resposta.json().catch(() => null) ?? {}
      throw new SolicitacaoError(Object.hasOwn(conflitos, erro) ? conflitos[erro] : 'conflito', {}, 409)
    }
    if (resposta.status !== esperado) throw new SolicitacaoError('indisponivel')
    if (esperado !== 204) return await resposta.json().catch(() => null)
  }

  const item = (id) => `${rota}/${encodeURIComponent(id)}`
  return {
    listar: async (signal) => lerLista(await requisitar('GET', rota, 200, signal), lerSolicitacao),
    listarRecebedoresDisponiveis: async (signal) => lerLista(
      await requisitar('GET', rota + '/recebedores-disponiveis', 200, signal), lerParticipante,
    ),
    consultar: async (id, signal) => lerSolicitacao(await requisitar('GET', item(id), 200, signal)),
    cadastrar: async (dados, signal) => lerSolicitacao(await requisitar('POST', rota, 201, signal, dados)),
    atualizar: async (id, dados, signal) => lerSolicitacao(await requisitar('PUT', item(id), 200, signal, dados)),
    excluir: (id, signal) => requisitar('DELETE', item(id), 204, signal),
    transicionar: async (id, acao, signal) => {
      if (acao === 'excluir' || !Object.hasOwn(acoesSolicitacao, acao)) throw new SolicitacaoError('validacao')
      return lerSolicitacao(await requisitar('POST', `${item(id)}/${acao}`, 200, signal))
    },
  }
}

export const solicitacoes = createSolicitacaoService()
