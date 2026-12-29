import { room as r } from '../hooks/useRoom'
import { bytes, duration, eta } from '../utils/format'
export function Analytics() {
  return (
    <section className="stack">
      <h2>Live activity</h2>
      {[...r.links.values()].map((l) => {
        const j = l.engine.current
        const values = j?.samples || [],
          max = Math.max(1, ...values)
        return (
          <div className="stack transfer" key={l.info.id}>
            <strong>
              {l.info.name} · {l.mode}
            </strong>
            <p>
              {l.engine.pending.length} queued · {l.retries} connection retries
            </p>
            {j && (
              <>
                <span>
                  {bytes(j.written)} written · {bytes(j.speed)}/s · {duration(j.elapsed)} elapsed ·{' '}
                  {eta(j.meta.size, j.written, j.speed)} remaining
                </span>
                {values.length > 1 && (
                  <svg
                    className="plot"
                    viewBox="0 0 300 60"
                    preserveAspectRatio="none"
                    aria-label="Recent acknowledged throughput"
                    role="img"
                  >
                    <polyline
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      points={values
                        .map((v, i) =>
                          [(i * 300) / (values.length - 1), 58 - (v * 55) / max].join(','),
                        )
                        .join(' ')}
                    />
                  </svg>
                )}
              </>
            )}
          </div>
        )
      })}
      <div className="row split">
        <h2>Local history</h2>
        <button onClick={() => r.attempt(r.clearHistory)}>Clear history</button>
      </div>
      <small>Last 50 transfers, up to seven days. Stored on this browser.</small>
      {!r.entries.length && <p>No transfers recorded.</p>}
      {r.entries.map((e) => (
        <div className="row split" key={e.id}>
          <div>
            <strong>
              {e.direction} · {bytes(e.bytes)}
            </strong>
            <p>{new Date(e.at).toLocaleString()}</p>
          </div>
          <div>
            {e.state} · {e.mode}
            <p>
              {duration(e.seconds)} · {e.method}
            </p>
          </div>
        </div>
      ))}
    </section>
  )
}
