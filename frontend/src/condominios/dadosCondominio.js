export const camposCondominio = [
  { chave: 'nome', rotulo: 'Nome', limite: 150 },
  { chave: 'cep', rotulo: 'CEP', limite: 9, inputMode: 'numeric', dica: 'Oito dígitos, com ou sem hífen.' },
  { chave: 'logradouro', rotulo: 'Logradouro', limite: 150 },
  { chave: 'numero', rotulo: 'Número', limite: 20 },
  { chave: 'bairro', rotulo: 'Bairro', limite: 100 },
  { chave: 'cidade', rotulo: 'Cidade', limite: 100 },
  { chave: 'uf', rotulo: 'UF', limite: 2 },
]

export function validarCondominio(valores) {
  const dados = {}
  const erros = {}

  for (const { chave, limite } of camposCondominio) {
    dados[chave] = (valores[chave] ?? '').trim()
    if (!dados[chave]) {
      erros[chave] = 'Preencha este campo.'
    } else if (dados[chave].length > limite) {
      erros[chave] = `Use até ${limite} caracteres.`
    }
  }

  dados.cep = dados.cep.replace(/^([0-9]{5})-([0-9]{3})$/, '$1$2')
  if (!erros.cep && !/^[0-9]{8}$/.test(dados.cep)) erros.cep = 'Informe um CEP com oito dígitos.'
  if (!erros.uf && !/^[A-Za-z]{2}$/.test(dados.uf)) erros.uf = 'Informe uma UF com duas letras.'
  dados.uf = dados.uf.toUpperCase()
  return { dados, erros }
}

export function atualizarListaCondominios(lista, id, condominio) {
  if (!condominio) return lista.filter((item) => item.id !== id)
  if (lista.some((item) => item.id === id)) {
    return lista.map((item) => item.id === id ? condominio : item)
  }
  return [...lista, condominio].sort((a, b) => a.id - b.id)
}
