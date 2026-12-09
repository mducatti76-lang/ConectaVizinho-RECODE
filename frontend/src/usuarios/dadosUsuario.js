export const perfisMorador = {
  SOLICITANTE: { rotulo: 'Solicitante', idadeMinima: 18 },
  RECEBEDOR: { rotulo: 'Recebedor', idadeMinima: 60 },
}

export const camposTexto = [
  { chave: 'nome', rotulo: 'Nome', limite: 150, obrigatorio: true },
  { chave: 'email', rotulo: 'E-mail', tipo: 'email', limite: 254, obrigatorio: true },
  { chave: 'celular', rotulo: 'Celular', tipo: 'tel', limite: 20 },
  { chave: 'apartamento', rotulo: 'Apartamento', limite: 20 },
  { chave: 'bloco', rotulo: 'Bloco', limite: 20 },
  { chave: 'sugestaoHorarios', rotulo: 'Sugestão de horários', limite: 255 },
]

export function valoresUsuario(usuario) {
  return {
    ...Object.fromEntries(camposTexto.map(({ chave }) => [chave, usuario?.[chave] ?? ''])),
    condominioId: String(usuario?.condominioId ?? ''),
    dataNascimento: usuario?.dataNascimento ?? '',
    perfil: usuario?.perfil ?? '',
    disponivel: usuario?.disponivel ?? false,
    ativo: usuario?.ativo ?? true,
    senha: '',
  }
}

export function idadeEmAnos(nascimento, hoje) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nascimento) || nascimento.startsWith('0000')) return null
  const data = new Date(`${nascimento}T00:00:00Z`)
  if (!Number.isFinite(data.getTime()) || data.toISOString().slice(0, 10) !== nascimento) return null

  const [ano, mes, dia] = nascimento.split('-').map(Number)
  const aniversarioPendente = hoje.getMonth() + 1 < mes ||
    (hoje.getMonth() + 1 === mes && hoje.getDate() < dia)
  return hoje.getFullYear() - ano - Number(aniversarioPendente)
}

export function validarUsuario(valores, condominios, editando, hoje = new Date()) {
  const erros = {}
  const condominioId = Number(valores.condominioId)
  const recebedor = valores.perfil === 'RECEBEDOR'
  const dados = {
    condominioId,
    dataNascimento: valores.dataNascimento,
    perfil: valores.perfil,
    disponivel: recebedor && valores.disponivel,
    ativo: valores.ativo,
  }

  for (const { chave, limite, obrigatorio } of camposTexto) {
    const texto = chave === 'sugestaoHorarios' && !recebedor ? '' : (valores[chave] ?? '').trim()
    dados[chave] = texto || null
    if (!texto && obrigatorio) erros[chave] = 'Preencha este campo.'
    else if (texto.length > limite) erros[chave] = `Use até ${limite} caracteres.`
  }

  if (!erros.email && !/^[^\s@]+@[^\s@]+$/.test(dados.email)) erros.email = 'Informe um e-mail válido.'
  if (!condominios.some(({ id }) => id === condominioId)) erros.condominioId = 'Selecione um condomínio cadastrado.'
  const perfil = Object.hasOwn(perfisMorador, dados.perfil) ? perfisMorador[dados.perfil] : null
  if (!perfil) erros.perfil = 'Selecione Solicitante ou Recebedor.'

  const idade = idadeEmAnos(dados.dataNascimento, hoje)
  if (idade === null || idade < 0) erros.dataNascimento = 'Informe uma data de nascimento válida.'
  else if (perfil && idade < perfil.idadeMinima) {
    erros.dataNascimento = `A idade mínima para este perfil é ${perfil.idadeMinima} anos.`
  }

  const senha = valores.senha ?? ''
  if (!senha.trim()) {
    if (!editando) erros.senha = 'Informe a senha inicial.'
  } else if (Array.from(senha).length < 8 || new TextEncoder().encode(senha).length > 72) {
    erros.senha = 'Use pelo menos 8 caracteres e no máximo 72 bytes em UTF-8.'
  } else {
    dados.senha = senha
  }

  return { dados, erros }
}
