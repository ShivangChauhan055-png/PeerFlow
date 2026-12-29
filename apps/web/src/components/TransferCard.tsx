import { ArrowDownLeft, ArrowUpRight, Download, X } from 'lucide-react'
import type { Job } from '../transfer/job'
import type { Engine } from '../transfer/engine'
import { bytes, eta, extension } from '../utils/format'
import { room as r } from '../hooks/useRoom'
import { choices, download } from '../storage/sink'
import { remove } from '../storage/catalog'
import { picker } from '../storage/fsAccessSink'
export function TransferCard({ job: j, engine: e }: { job: Job; engine?: Engine }) {
  const methods = choices(j.meta.size - j.checkpoint, r.caps.available).filter(
      (m) => !j.checkpoint || m === 'stage' || m === 'disk',
    ),
    incoming = j.state === 'Incoming'
  const progress = j.meta.size ? j.written / j.meta.size : 0
  return (
    <article className={'transfer stack ' + (incoming ? 'incoming' : '')}>
      <div className="row">
        <span className="type">{extension(j.meta.name)}</span>
        <div className="grow wrap">
          <strong>{j.meta.name}</strong>
          <small className="row">
            {j.direction === 'Send' ? <ArrowUpRight /> : <ArrowDownLeft />}
            {j.peer} · {bytes(j.meta.size)}
          </small>
        </div>
        <b>{j.halted && !j.done ? 'Paused' : j.state}</b>
        {!j.done && !incoming && (
          <button aria-label={'Cancel ' + j.meta.name} onClick={() => e?.cancel(j)}>
            <X />
          </button>
        )}
      </div>
      {j.started > 0 && !j.done && (
        <>
          <progress aria-label="Written bytes" value={progress} max="1" />
          <small>
            {bytes(j.written)} written · {bytes(j.speed)}/s · {eta(j.meta.size, j.written, j.speed)}{' '}
            left
          </small>
        </>
      )}
      {j.state === 'Scheduled' && <small>Scheduled for {new Date(j.at).toLocaleString()}</small>}
      {j.state === 'Missed' && (
        <button
          className="secondary"
          onClick={() => {
            j.state = 'Queued'
            e?.tick()
          }}
        >
          Missed start · Send now
        </button>
      )}
      {j.state === 'Transferring' && (
        <div className="row">
          <button className="secondary" onClick={() => e?.pause(j)}>
            {j.paused ? 'Resume' : 'Pause'}
          </button>
          {j.remotePaused && <small>Paused by peer</small>}
        </div>
      )}
      {j.checkpoint > 0 && (
        <small>
          Recovery point · {bytes(j.checkpoint)}. Both devices verify the prefix before sending
          more.
        </small>
      )}
      {j.digest && ['Complete', 'Saved', 'Staged'].includes(j.state) && !j.error && (
        <details>
          <summary>SHA-256 verified</summary>
          <code className="wrap">{j.digest}</code>
        </details>
      )}
      {j.error && <p role="alert">{j.error}</p>}
      {incoming && (
        <>
          <small>Only accept files from people you trust.</small>
          {methods.includes('stage') && (
            <small>
              Staging uses temporary browser storage. Export needs extra space and large downloads
              may fail on this browser.
            </small>
          )}
          {methods.includes('stage') && (
            <label className="row">
              <input
                type="checkbox"
                checked={j.retain}
                onChange={(ev) => {
                  j.retain = ev.target.checked
                  r.changed()
                }}
              />
              Keep partial on disconnect for 10 min when staging
            </label>
          )}
          {!methods.length && (
            <p>No suitable storage. Free space or use a browser with direct save.</p>
          )}
          <div className="row flex-wrap">
            {methods.map((m, i) => (
              <button
                key={m}
                className={i ? 'secondary' : 'primary'}
                onClick={() =>
                  r.records.filter((item) => item.saved).length >= 32 && m !== 'disk'
                    ? void r.attempt(async () => {
                        throw Error('Discard an earlier temporary file in Settings first.')
                      })
                    : e?.accept(j, m)
                }
              >
                {m === 'disk'
                  ? 'Accept & save'
                  : m === 'stage'
                    ? j.checkpoint
                      ? 'Verify & resume'
                      : 'Accept & stage'
                    : 'Accept in memory'}
              </button>
            ))}
            <button onClick={() => e?.cancel(j, true)}>Decline</button>
          </div>
        </>
      )}
      {j.saved && (
        <>
          <small>Temporary copy · Check your download before discarding.</small>
          <div className="row flex-wrap">
            <button
              className="secondary"
              onClick={() => r.attempt(() => download(j.saved!, j.meta))}
            >
              <Download />
              Download
            </button>
            {picker && (
              <button
                onClick={() =>
                  r.attempt(async () => {
                    await download(j.saved!, j.meta, true)
                    j.state = 'Saved'
                  })
                }
              >
                Save as…
              </button>
            )}
            <button
              onClick={() =>
                r.attempt(async () => {
                  await remove(j)
                  await r.caps.check()
                })
              }
            >
              Discard
            </button>
          </div>
        </>
      )}
    </article>
  )
}
