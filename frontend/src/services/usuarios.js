import { camposTexto, perfisMorador } from '../usuarios/dadosUsuario.js'
import { auth } from './auth.js'

const rota = '/api/admin/usuarios'
const outrosCampos = ['condominioId', 'dataNascimento', 'perfil', 'disponivel', 'ativo']
const campos = [...camposTexto.map(({ chave }) => chave), ...outrosCampos]

class UsuarioError extends Error {
  constructor(code, campos = {}) {
    super(code)
    this.code = code
    this.campos = campos
  }
}

function errosDosCampos(dados) {
  if (dados?.erro !== 'dados_invalidos') return {}
  return Object.fromEntries([...campos, 'senha'].flatMap((campo) => {
    const mensagem = dados.campos?.[campo]
    return typeof mensagem === 'string' && mensagem ? [[campo, mensagem]] : []
  }))
}

function lerUsuario(registro) {
  if (!Number.isSafeInteger(registro?.id) || !Number.isSafeInteger(registro.condominioId) ||
      !Object.hasOwn(perfisMorador, registro.perfil) || typeof registro.ativo !== 'boolean' ||
      typeof registro.disponivel !== 'boolean' || !/^\d{4}-\d{2}-\d{2}$/.test(registro.dataNascimento) ||
      !camposTexto.every(({ chave, obrigatorio }) => typeof registro[chave] === 'string' ||
        (!obrigatorio && registro[chave] === null))) {
    throw new UsuarioError('indisponivel')
  }
  return {
    id: registro.id,
    ...Object.fromEntries(campos.map((campo) => [campo, registro[campo]])),
    criadoEm: typeof registro.criadoEm === 'string' ? registro.criadoEm : null,
  }
}

export function createUsuarioService(transporte = auth) {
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
      throw new UsuarioError('validacao', errosDosCampos(await resposta.json().catch(() => null)))
    }
    if (resposta.status === 404) throw new UsuarioError('nao_encontrado')
    if (resposta.status === 409) {
      const { erro } = await resposta.json().catch(() => null) ?? {}
      if (erro === 'email_ja_cadastrado') {
        throw new UsuarioError('email_duplicado', { email: 'Já existe um usuário com este e-mail.' })
      }
      throw new UsuarioError(erro === 'usuario_com_vinculos' ? 'vinculado' : 'conflito')
    }
    if (metodo === 'DELETE' && resposta.status === 204) return
    if (metodo === 'DELETE' || resposta.status !== (metodo === 'POST' ? 201 : 200)) {
      throw new UsuarioError('indisponivel')
    }

    const resultado = await resposta.json().catch(() => null)
    if (metodo === 'GET' && id === undefined) {
      if (!Array.isArray(resultado)) throw new UsuarioError('indisponivel')
      return resultado.filter((registro) => registro?.perfil !== 'ADMINISTRADOR').map(lerUsuario)
    }
    return lerUsuario(resultado)
  }

  return {
    listar: (signal) => requisitar('GET', undefined, undefined, signal),
    consultar: (id, signal) => requisitar('GET', id, undefined, signal),
    cadastrar: (dados, signal) => requisitar('POST', undefined, dados, signal),
    atualizar: (id, dados, signal) => requisitar('PUT', id, dados, signal),
    excluir: (id, signal) => requisitar('DELETE', id, undefined, signal),
  }
}

export const usuarios = createUsuarioService()
