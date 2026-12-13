import { anoDe, type Cargo } from './cargo'
import type { Topology } from 'topojson-specification'

// Camada de dados: tipos dos JSON gerados por pipeline/exportar_web.py e leitura com cache.

export type Tipo = 'micro' | 'meso' | 'rgi' | 'rgint'
export type Nivel = Tipo | 'mun'
export type SitCod = 'E' | 'S' | 'N' | 'O'

/** [id, votos, válidos do local, % do local, % da base, posição no local] */
export type LinhaLocal = [number, number, number, number, number, number]

export interface Perfil {
  sq: number
  nr: string
  nome: string
  urna: string
  partido: string
  federacao: string | null
  uf: string
  situacao: string
  situacao_tse: string
  votos: number
  pos_uf: number
  /** campo ideológico do parlamentar: o próprio, se marcado, senão o do partido */
  classe?: Classe | null
  /** campo do partido (config/partidos_ideologia.csv) */
  classe_partido?: Classe | null
  /** presente quando o parlamentar foi marcado com campo próprio (config/candidatos_ideologia.csv); texto = observação */
  posicao_propria?: string | null
  /** tipologia da base eleitoral (pipeline/tipologia.py); ausente no DF */
  tipologia?: Tipologia | null
  mun: LinhaLocal[]
  micro: LinhaLocal[]
  meso: LinhaLocal[]
  rgi: LinhaLocal[]
  rgint: LinhaLocal[]
}

/** [direita, centro, esquerda] como fração dos votos válidos */
export type Ideo = [number, number, number]

export interface Regiao {
  nome: string
  validos: number
  pai?: number
  ideo: Ideo | null
  /** candidato mais votado: [sq, urna, partido, votos, % do local] */
  lider?: [number, string, string, number, number]
}

export interface DadosUF {
  uf: string
  regiao: string
  validos: number
  ideo: Ideo
  /** cd_ibge → [nome, micro, meso, rgi, rgint, válidos] */
  municipios: Record<string, [string, number, number, number, number, number]>
  regioes: Record<Tipo, Record<string, Regiao>>
  /** [sq, urna, partido, votos] */
  eleitos: [number, string, string, number][]
  bancada: Record<string, number>
  n_candidatos: number
  tipologia?: {
    mediana_concentracao: number
    mediana_dominancia: number
    confiabilidade: 'ok' | 'baixa'
    /** [sq, urna, partido, campo, concentração, dominância, tipo] */
    eleitos: [number, string, string, Classe | null, number, number, TipoBase][]
  } | null
}

/** [sq, urna, nome, partido, uf, sit, votos] */
export type LinhaBusca = [number, string, string, string, string, SitCod, number]

export interface Meta {
  ano: number
  gerado_em: string
  ufs: string[]
  regioes: Record<string, { nome: string; ufs: string[] }>
  ufs_info: Record<string, { eleitos: number; validos: number; ideo: Ideo }>
  /** Câmara eleita: [sq, urna, partido, uf, campo, federação] */
  camara?: [number, string, string, string, Classe | null, string | null][]
  /** [sq, urna, partido, uf, campo marcado, campo do partido, observação] */
  posicoes_proprias?: [number, string, string, string, string, string, string][]
  classes: string[]
  ideologia: string
  fonte: string
}

/** [sq, urna, partido, sit, votos, % do local, % da base] */
export type LinhaTop = [number, string, string, SitCod, number, number, number]
export interface TopRegiao {
  tipo: Nivel
  id: number
  uf: string
  validos: number
  ideo: Ideo | null
  top: LinhaTop[]
}

const cache = new Map<string, Promise<unknown>>()

function get<T>(caminho: string): Promise<T> {
  if (!cache.has(caminho)) {
    const p = fetch(`./${caminho}`).then((r) => {
      if (!r.ok) throw new Error(`${r.status} ao carregar ${caminho}`)
      return r.json()
    })
    p.catch(() => cache.delete(caminho))
    cache.set(caminho, p)
  }
  return cache.get(caminho) as Promise<T>
}

export const ANO = 2026

/** Pasta dos JSON de cada cargo (pipeline/comum.py, pasta_web). */
export function pastaDados(cargo: Cargo): string {
  return { federal: String(ANO), estadual: `${ANO}e`, senado: `${ANO}s`, senado2022: `${anoDe(cargo)}s` }[cargo]
}

/** Perfis agrupados em arquivos por sq % GRUPOS (mesmo número de pipeline/exportar_web.py). */
const GRUPOS_CANDIDATO = 256
export function grupoCandidato(sq: number | string): number {
  // sq tem 12 dígitos: cabe com folga num número de ponto flutuante
  return Number(sq) % GRUPOS_CANDIDATO
}
function existe<T>(x: T | undefined, oque: string): T {
  if (x === undefined) throw new Error(`${oque} ausente dos dados de ${ANO}`)
  return x
}

/**
 * Versão da publicação de cada pasta de dados (o `gerado_em` do meta.json). Os demais arquivos
 * são pedidos com `?v=<versão>`: assim o cache do uso sem internet nunca mistura código novo com
 * dado velho (o meta.json é buscado primeiro na rede; ver vite.config.ts).
 */
const versoes = new Map<string, Promise<string>>()
export function versaoDe(base: string): Promise<string> {
  if (!versoes.has(base)) {
    const p = get<Meta>(`${base}/meta.json`).then((m) => encodeURIComponent(m.gerado_em ?? ''))
    p.catch(() => versoes.delete(base))
    versoes.set(base, p)
  }
  return versoes.get(base)!
}
const getV = <T,>(base: string, rel: string) => versaoDe(base).then((v) => get<T>(`${base}/${rel}?v=${v}`))

/** Dados do cargo: federal em data/2026/, estadual em data/2026e/, Senado em data/2026s/ e data/2022s/. */
export function apiDe(cargo: Cargo = 'federal') {
  const base = `data/${pastaDados(cargo)}`
  return {
  meta: () => get<Meta>(`${base}/meta.json`),
  busca: () =>
    getV<{ campos: string[]; linhas: LinhaBusca[] }>(base, 'busca.json').then((b) => b.linhas),
  perfil: (sq: number | string) =>
    getV<Record<string, Perfil>>(base, `candidato/${grupoCandidato(sq)}.json`).then((g) => existe(g[String(sq)], 'Candidato')),
  uf: (uf: string) => getV<DadosUF>(base, `uf/${uf}.json`),
  top: (tipo: Nivel, id: number | string) =>
    getV<Record<string, TopRegiao>>(base, `regiao/${tipo}/${String(id).slice(0, 2)}.json`).then((g) =>
      existe(g[String(id)], 'Região'),
    ),
  }
}

/** Atalho histórico: dados dos deputados federais. */
export const api = apiDe('federal')

/** Uma cadeira do Senado em 2027 (pipeline/senado.py). */
export interface CadeiraSenado {
  /** SQ do titular eleito (identifica a cadeira) */
  sq: number
  turma: 2022 | 2026
  uf: string
  /** quem ocupa (ou deve ocupar) a cadeira em 2027 */
  nome: string
  partido: string
  classe: Classe | null
  participacao: string
  /** true = previsão: o titular foi eleito para outro cargo em 2026 e o suplente deve assumir */
  previsto: boolean
  titular: string
  desde: string
  motivo: string | null
  suplentes: string[]
}

export const senado = () =>
  getV<{ cadeiras: CadeiraSenado[]; fonte: string }>(`data/${pastaDados('federal')}`, 'senado.json')

export const NOME_TIPO: Record<Nivel, { singular: string; plural: string }> = {
  micro: { singular: 'Microrregião', plural: 'Microrregiões' },
  meso: { singular: 'Mesorregião', plural: 'Mesorregiões' },
  rgi: { singular: 'Região imediata', plural: 'Regiões imediatas' },
  rgint: { singular: 'Região intermediária', plural: 'Regiões intermediárias' },
  mun: { singular: 'Município', plural: 'Municípios' },
}

export const NOME_SIT: Record<SitCod, string> = { E: 'Eleito', S: 'Suplente', N: 'Não eleito', O: '—' }

export const NOME_UF: Record<string, string> = {
  AC: 'Acre', AL: 'Alagoas', AM: 'Amazonas', AP: 'Amapá', BA: 'Bahia', CE: 'Ceará',
  DF: 'Distrito Federal', ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MG: 'Minas Gerais',
  MS: 'Mato Grosso do Sul', MT: 'Mato Grosso', PA: 'Pará', PB: 'Paraíba', PE: 'Pernambuco',
  PI: 'Piauí', PR: 'Paraná', RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte', RO: 'Rondônia',
  RR: 'Roraima', RS: 'Rio Grande do Sul', SC: 'Santa Catarina', SE: 'Sergipe', SP: 'São Paulo',
  TO: 'Tocantins',
}

/** Nome de um local (região ou município) a partir dos dados da UF. */
export function nomeLocal(uf: DadosUF, nivel: Nivel, id: number): string {
  if (nivel === 'mun') return uf.municipios[id]?.[0] ?? String(id)
  return uf.regioes[nivel][id]?.nome ?? String(id)
}

/** Normaliza texto para busca: minúsculas, sem acentos. */
export function normalizar(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

const geoCache = new Map<string, Promise<Topology>>()
/** TopoJSON da UF com as camadas mun, micro, meso, rgi, rgint (gerado por pipeline/geometrias.py). */
export function geo(uf: string): Promise<Topology> {
  if (!geoCache.has(uf)) {
    const p = fetch(`./geo/${uf}.json`).then((r) => {
      if (!r.ok) throw new Error(`${r.status} ao carregar mapa de ${uf}`)
      return r.json() as Promise<Topology>
    })
    p.catch(() => geoCache.delete(uf))
    geoCache.set(uf, p)
  }
  return geoCache.get(uf)!
}

/** Tipo pai de cada recorte (micro → meso, rgi → rgint). */
export const PAI: Partial<Record<Nivel, Tipo>> = { micro: 'meso', rgi: 'rgint' }
/** Filhos de cada recorte. */
export const FILHO: Record<Tipo, Nivel> = { meso: 'micro', rgint: 'rgi', micro: 'mun', rgi: 'mun' }
/** Posição do recorte no array de municípios [nome, micro, meso, rgi, rgint, válidos]. */
export const IDX_TIPO: Record<Tipo, number> = { micro: 1, meso: 2, rgi: 3, rgint: 4 }

export type Classe = 'Direita' | 'Centro' | 'Esquerda'
/** Escala de cor de cada campo: Direita = verde, Centro = amarelo, Esquerda = vermelho. */
export const RAMPA_CLASSE: Record<Classe, 'verde' | 'amarelo' | 'vermelho'> = {
  Direita: 'verde',
  Centro: 'amarelo',
  Esquerda: 'vermelho',
}

export type TipoBase =
  | 'concentrada-dominante'
  | 'concentrada-compartilhada'
  | 'dispersa-dominante'
  | 'dispersa-compartilhada'

export interface Tipologia {
  tipo: TipoBase
  concentracao: number
  dominancia: number
  moran: number
  contigua: boolean
  pct_concentracao: number
  pct_dominancia: number
  perto_do_limite: boolean
  confiabilidade: 'ok' | 'baixa'
}

/** Nome curto e descrição de cada tipo (Barry Ames). Descritivo, não é juízo de valor. */
export const TIPO_BASE: Record<TipoBase, { nome: string; descricao: string }> = {
  'concentrada-dominante': {
    nome: 'Concentrada e dominante',
    descricao: 'Votos reunidos num território onde é a principal referência: um “distrital de fato”.',
  },
  'concentrada-compartilhada': {
    nome: 'Concentrada e compartilhada',
    descricao: 'Votos reunidos num território disputado com muitos outros candidatos, típico de grandes cidades.',
  },
  'dispersa-dominante': {
    nome: 'Dispersa e dominante',
    descricao: 'Forte em muitos municípios espalhados pelo estado, sem depender de uma única região.',
  },
  'dispersa-compartilhada': {
    nome: 'Dispersa e compartilhada',
    descricao:
      'Voto espalhado e minoritário em muitos lugares, sem território próprio; típico de candidaturas de opinião, bandeira ou segmento.',
  },
}
