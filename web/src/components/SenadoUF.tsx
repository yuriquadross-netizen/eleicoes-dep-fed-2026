// Senado no modo Senado: as três cadeiras da UF em 2027 (página da UF) e, no perfil de um eleito,
// quem está no exercício do mandato quando não é o próprio titular. Fonte: data/2026/senado.json.
import { senado, type CadeiraSenado } from '../dados'
import { useCarregar } from '../formato'
import { rota } from '../cargo'
import { Link } from 'react-router-dom'

const data = (iso: string) => iso.split('-').reverse().join('/')
const SEM_PARTIDO = (p: string) => (p === 'S/PARTIDO' ? 'sem partido' : p)

function situacao(c: CadeiraSenado): string {
  if (c.participacao === 'Titular') return c.turma === 2026 ? 'Titular · toma posse em 1º/02/2027' : 'Titular em exercício'
  const motivo = c.motivo ? ` (${c.motivo.charAt(0).toLowerCase()}${c.motivo.slice(1)})` : ''
  return c.previsto
    ? `${c.participacao} de ${c.titular}${motivo} · deve assumir em 2027`
    : `${c.participacao} de ${c.titular}${motivo} · em exercício desde ${data(c.desde)}`
}

export function SenadoresDaUF({ uf }: { uf: string }) {
  const [s] = useCarregar(() => senado().catch(() => null), [])
  const cadeiras = (s?.cadeiras ?? []).filter((c) => c.uf === uf).sort((a, b) => b.turma - a.turma)
  if (!cadeiras.length) return null
  return (
    <section className="bloco">
      <h3>Senadores de {uf} em 2027 · 3 cadeiras</h3>
      <div className="rolagem">
        <table className="tabela compacta sem-borda">
          <tbody>
            {cadeiras.map((c) => (
              <tr key={c.sq}>
                <td>
                  <Link className="sutil" to={rota(c.turma === 2026 ? 'senado' : 'senado2022', `/candidato/${c.sq}`)}>
                    {c.nome}
                  </Link>
                  <small>
                    {SEM_PARTIDO(c.partido)} · {c.classe ?? 'sem campo'}
                  </small>
                </td>
                <td>
                  {c.turma === 2026 ? 'Eleito em 2026 · mandato até 2035' : 'Turma de 2022 · mandato até 2031'}
                  <small>{situacao(c)}</small>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/** No perfil do titular: aviso quando outra pessoa ocupa (ou deve ocupar) a cadeira dele. */
export function ExercicioSenado({ sq }: { sq: number }) {
  const [s] = useCarregar(() => senado().catch(() => null), [])
  const c = s?.cadeiras.find((x) => x.sq === sq)
  if (!c) return null
  if (c.participacao === 'Titular') {
    return c.turma === 2022 && c.partido !== 'S/PARTIDO' ? null : (
      <p className="aviso-exercicio">{c.turma === 2026 ? 'Eleito: toma posse no Senado em 1º de fevereiro de 2027.' : 'Hoje sem partido, segundo o Senado.'}</p>
    )
  }
  const quem = (
    <>
      {c.participacao.toLowerCase()}, <b>{c.nome}</b> ({SEM_PARTIDO(c.partido)})
    </>
  )
  const motivo = c.motivo ? `${c.motivo.charAt(0).toUpperCase()}${c.motivo.slice(1)}` : 'Titular afastado'
  return (
    <p className="aviso-exercicio">
      {c.previsto ? (
        <>
          {motivo}: em 2027 a cadeira deve passar ao {quem}.
        </>
      ) : (
        <>
          {motivo}: desde {data(c.desde)}, a cadeira é ocupada pelo {quem}.
        </>
      )}
    </p>
  )
}
