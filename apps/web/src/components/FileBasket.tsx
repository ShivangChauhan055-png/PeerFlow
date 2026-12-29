import { room as r } from '../hooks/useRoom'
import { bytes } from '../utils/format'
import type { Link } from '../rtc/peerConnection'
import { FilePicker } from './FilePicker'
export function FileBasket({ link: l }: { link: Link }) {
  const tools = l.tools
  return (
    <section className="stack">
      <h2>Share with {l.info.name}</h2>
      <p>
        Publish names and sizes for ten minutes. You approve each request. Reselect after a refresh
        or disconnect.
      </p>
      <FilePicker
        small
        label="Publish files"
        add={(files) => r.attempt(async () => tools.publish(files))}
      />
      {[...tools.mine].map(([id, i]) => (
        <article className="row flex-wrap" key={id}>
          <strong className="grow wrap">{i.meta.name}</strong>
          {i.requested ? (
            <>
              <button
                className="primary"
                onClick={() => r.attempt(async () => tools.decide(id, true))}
              >
                Approve request
              </button>
              <button onClick={() => r.attempt(async () => tools.decide(id, false))}>Deny</button>
            </>
          ) : (
            <button className="secondary" onClick={() => r.attempt(async () => tools.withdraw(id))}>
              Withdraw
            </button>
          )}
        </article>
      ))}
      <h2>Available from {l.info.name}</h2>
      {tools.notice && <p>{tools.notice}</p>}
      {!tools.theirs.size && <p>No files published yet.</p>}
      {[...tools.theirs].map(([id, i]) => (
        <article className="row" key={id}>
          <strong className="grow wrap">{i.meta.name}</strong>
          <small>{bytes(i.meta.size)}</small>
          <button
            className="secondary"
            disabled={i.requested}
            onClick={() => r.attempt(async () => tools.request(id))}
          >
            {i.requested ? 'Requested' : 'Request'}
          </button>
        </article>
      ))}
    </section>
  )
}
