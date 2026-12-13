import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { apiDe, NOME_SIT, NOME_UF, normalizar, type LinhaBusca } from '../dados'
import { num, useCarregar, useTitulo } from '../formato'
import { anoDe, ehSenado, rota, useCargo, type Cargo } from '../cargo'
import Esqueleto from '../components/Esqueleto'

const LIMITE = 200

export default function Busca() {
  const cargo = useCargo()
  useTitulo('')
  // no Senado, a busca cobre as duas disputas (2026 e 2022), com o ano em coluna própria
  const senado = ehSenado(cargo)
  const [linhas, erro] = useCarregar<{ l: LinhaBusca; c: Cargo }[]>(
    () =>
      senado
        ? Promise.all((['senado', 'senado2022'] as Cargo[]).map((c) => apiDe(c).busca().then((ls) => ls.map((l) => ({ l, c }))))).then(
            (partes) => partes.flat().sort((a, b) => b.l[6] - a.l[6]),
          )
        : apiDe(cargo).busca().then((ls) => ls.map((l) => ({ l, c: cargo }))),
    [senado ? 'senado' : cargo],
  )
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const uf = params.get('uf') ?? ''
  const partido = params.get('partido') ?? ''
  const todos = params.get('todos') === '1'
  const [texto, setTexto] = useState(q)

  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params)
    if (v) p.set(k, v)
    else p.delete(k)
    setParams(p, { replace: true })
  }

  const indice = useMemo(
    () => (linhas ?? []).map(({ l, c }) => ({ l, c, chave: normalizar(`${l[1]} ${l[2]} ${l[3]}`) })),
    [linhas],
  )
  const partidos = useMemo(() => [...new Set((linhas ?? []).map(({ l }) => l[3]))].sort(), [linhas])

  const resultado = useMemo(() => {
    const termos = normalizar(q).split(/\s+/).filter(Boolean)
    return indice
      .filter(({ l, chave }) => {
        if (!todos && l[5] !== 'E') return false
        if (uf && l[4] !== uf) return false
        if (partido && l[3] !== partido) return false
        return termos.every((t) => chave.includes(t))
      })
      .map(({ l, c }) => ({ l, c }))
  }, [indice, q, uf, partido, todos])

  if (erro) return <p className="aviso">Não foi possível carregar os dados ({erro}).</p>

  return (
    <section>
      <h1>Buscar candidato</h1>
      <div className="filtros">
        <input
          type="search"
          autoFocus
          placeholder="Nome, nome de urna ou partido"
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value)
            set('q', e.target.value)
          }}
        />
        <select value={uf} onChange={(e) => set('uf', e.target.value)} aria-label="UF">
          <option value="">Todas as UFs</option>
          {Object.entries(NOME_UF).map(([s, n]) => (
            <option key={s} value={s}>
              {s} · {n}
            </option>
          ))}
        </select>
        <select value={partido} onChange={(e) => set('partido', e.target.value)} aria-label="Partido">
          <option value="">Todos os partidos</option>
          {partidos.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <label className="check">
          <input type="checkbox" checked={todos} onChange={(e) => set('todos', e.target.checked ? '1' : '')} />
          Incluir suplentes e não eleitos
        </label>
      </div>

      {!linhas ? (
        <Esqueleto tipo="tabela" />
      ) : (
        <>
          <p className="contagem">
            {num(resultado.length)} {resultado.length === 1 ? 'candidato' : 'candidatos'}
            {resultado.length > LIMITE && ` · mostrando os ${LIMITE} mais votados`}
          </p>
          <div className="rolagem"><table className="tabela">
            <thead>
              <tr>
                <th>Candidato</th>
                <th>Partido</th>
                <th>UF</th>
                {senado && <th>Disputa</th>}
                <th>Situação</th>
                <th className="n">Votos</th>
              </tr>
            </thead>
            <tbody>
              {resultado.slice(0, LIMITE).map(({ l, c }) => (
                <tr key={`${c}${l[0]}`}>
                  <td>
                    <Link to={rota(c, `/candidato/${l[0]}`)}>{l[1]}</Link>
                    <small>{l[2]}</small>
                  </td>
                  <td>{l[3]}</td>
                  <td>{l[4]}</td>
                  {senado && <td className="n">{anoDe(c)}</td>}
                  <td>
                    <span className={`sit sit-${l[5]}`}>{NOME_SIT[l[5]]}</span>
                  </td>
                  <td className="n">{num(l[6])}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </>
      )}
    </section>
  )
}
