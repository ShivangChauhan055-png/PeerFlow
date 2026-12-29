import { room as r } from '../hooks/useRoom'
import { TransferCard } from '../components/TransferCard'
import { bytes, duration } from '../utils/format'
export function Settings() {
  const staged = r.records.filter((j) => j.saved)
  return (
    <section className="card stack">
      <h1>Settings</h1>
      <h2>Appearance</h2>
      <p>Use the theme button in the header to switch light and dark modes.</p>
      <h2>Direct only</h2>
      <p>
        There is no relay fallback. Set an optional PIN when creating a room. Invitations expire
        separately from the room.
      </p>
      {r.auth && <p>Maximum room time left · {duration((r.auth.expires - Date.now()) / 1000)}</p>}
      <div className="row split">
        <h2>Available storage</h2>
        <button className="secondary" onClick={() => r.attempt(() => r.caps.check())}>
          Check storage
        </button>
      </div>
      <p>
        {r.caps.tested
          ? r.caps.methods
              .map(
                (m) =>
                  ({
                    disk: 'Direct save',
                    stage: 'Private storage',
                    memory: 'Memory up to 32 MiB',
                  })[m],
              )
              .join(' · ')
          : 'Testing storage…'}
      </p>
      <p>
        Estimated private space remaining · {bytes(r.caps.available)}. Estimates can exceed writable
        space, particularly in private browsing.
      </p>
      <h2>Temporary downloads</h2>
      <p>
        Check your exported files, then discard these copies. Memory downloads disappear on refresh.
        Browser storage may be evicted.
      </p>
      {!staged.length && <small>No temporary downloads.</small>}
      {staged.map((j) => (
        <TransferCard job={j} key={j.saved?.key || j.id} />
      ))}
      <h2>Local history</h2>
      <p>
        Up to 50 transfer records for seven days. No file names or message contents. Clearing
        history leaves your downloads intact.
      </p>
      <button className="secondary" onClick={() => r.attempt(r.clearHistory)}>
        Clear history
      </button>
    </section>
  )
}
