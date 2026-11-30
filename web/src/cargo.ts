// Cargo em exibição: derivado do endereço. Federal mantém os endereços de sempre;
// estadual usa #/estadual/..., o Senado usa #/senado/... (disputa de 2026) e #/senado/2022/... (disputa de 2022).
import { useLocation } from 'react-router-dom'

export type Cargo = 'federal' | 'estadual' | 'senado' | 'senado2022'
export const PREFIXO_ESTADUAL = '/estadual'
const PREFIXO: Record<Cargo, string> = { federal: '', estadual: '/estadual', senado: '/senado', senado2022: '/senado/2022' }

export const NOME_CARGO: Record<Cargo, { curto: string; plural: string; casa: string; casaUF: (uf: string) => string }> = {
  federal: {
    curto: 'Federal',
    plural: 'Deputados Federais',
    casa: 'Câmara dos Deputados',
    casaUF: () => 'Bancada na Câmara dos Deputados',
  },
  estadual: {
    curto: 'Estadual',
    plural: 'Deputados Estaduais',
    casa: 'Assembleias Legislativas',
    casaUF: (uf) => (uf === 'DF' ? 'Câmara Legislativa do DF' : 'Assembleia Legislativa'),
  },
  senado: {
    curto: 'Senado',
    plural: 'Senado · disputa de 2026',
    casa: 'Senado Federal',
    casaUF: () => 'Eleitos para o Senado em 2026',
  },
  senado2022: {
    curto: 'Senado',
    plural: 'Senado · disputa de 2022',
    casa: 'Senado Federal',
    casaUF: () => 'Eleito para o Senado em 2022',
  },
}

export const ehSenado = (c: Cargo) => c === 'senado' || c === 'senado2022'

/** Ano da eleição exibida (a disputa de 2022 do Senado é a única de outro ano). */
export const anoDe = (c: Cargo) => (c === 'senado2022' ? 2022 : 2026)

/** "deputado federal", "deputado estadual", "deputado distrital" ou "senador". */
export function nomeDoCargo(cargo: Cargo, uf?: string): string {
  if (cargo === 'federal') return 'deputado federal'
  if (ehSenado(cargo)) return 'senador'
  return uf === 'DF' ? 'deputado distrital' : 'deputado estadual'
}

const comPrefixo = (caminho: string, p: string) => p !== '' && (caminho === p || caminho.startsWith(`${p}/`))

export function cargoDoCaminho(caminho: string): Cargo {
  // do prefixo mais longo para o mais curto: /senado/2022 antes de /senado
  for (const c of ['senado2022', 'senado', 'estadual'] as Cargo[]) if (comPrefixo(caminho, PREFIXO[c])) return c
  return 'federal'
}

export function useCargo(): Cargo {
  return cargoDoCaminho(useLocation().pathname)
}

/** Monta o endereço de uma página no cargo dado (ex.: rota('estadual', '/uf/MG') → '/estadual/uf/MG'). */
export function rota(cargo: Cargo, caminho: string): string {
  const p = PREFIXO[cargo]
  return p ? `${p}${caminho === '/' ? '' : caminho}` : caminho
}

/** Atalho para páginas: const r = useRota(); <Link to={r('/uf/MG')}> */
export function useRota(): (caminho: string) => string {
  const cargo = useCargo()
  return (caminho: string) => rota(cargo, caminho)
}

/** Ao trocar de cargo, abre a página equivalente; o perfil (pessoa diferente) volta para a busca. */
export function equivalente(caminho: string, busca: string, destino: Cargo): string {
  const semPrefixo = caminho.slice(PREFIXO[cargoDoCaminho(caminho)].length) || '/'
  let alvo = semPrefixo
  if (semPrefixo.startsWith('/candidato/')) alvo = '/buscar'
  if (semPrefixo === '/' && destino !== 'federal') alvo = '/buscar' // a home é do Congresso (endereço federal)
  if (['/edicao', '/metodo'].includes(semPrefixo)) alvo = semPrefixo
  return rota(destino, alvo) + (alvo === semPrefixo ? busca : '')
}
