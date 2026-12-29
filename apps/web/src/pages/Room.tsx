import { useState } from 'react'
import { MediaPlayer } from '../components/MediaPlayer'
import { Analytics } from '../components/Analytics'
import { ClipboardPanel } from '../components/ClipboardPanel'
import { FileBasket } from '../components/FileBasket'
import { LogOut, ArrowRightLeft, ShoppingBasket, Clipboard, Film, ChartSpline } from 'lucide-react'
import { room as r } from '../hooks/useRoom'
import { useTransfer } from '../hooks/useTransfer'
import { FilePicker, Selection } from '../components/FilePicker'
import { PairingPanel } from '../components/PairingPanel'
import { PeerCard } from '../components/PeerCard'
import { TransferCard } from '../components/TransferCard'
export function Room() {
  const [tab, choose] = useState('Transfer')
  const add = useTransfer(r),
    links = [...r.links.values()]
  return (
    <div className="stack room">
      <div className="row split">
        <div>
          <h1>{r.auth?.group ? 'Group room' : 'Private room'}</h1>
          <small>
            {r.connected
              ? 'Signaling online'
              : 'Signaling offline · existing connections may continue'}
          </small>
        </div>
        <button className="secondary" onClick={() => r.leave()}>
          <LogOut />
          {r.auth?.host ? 'Close room' : 'Leave room'}
        </button>
      </div>
      {r.requests.map((p) => (
        <div className="card row flex-wrap" key={p.request}>
          <strong className="grow wrap">{p.name} wants to join</strong>
          <button onClick={() => r.decide(p.request, false)}>Reject</button>
          <button className="primary" onClick={() => r.decide(p.request, true)}>
            Approve
          </button>
        </div>
      ))}
      {!!links.length && (
        <div className="tabs tools">
          {[ArrowRightLeft, ShoppingBasket, Clipboard, Film, ChartSpline].map((Icon, i) => {
            const t = ['Transfer', 'Basket', 'Clipboard', 'Stream', 'Analytics'][i]
            const alert =
              t === 'Stream'
                ? links.some((l) => l.stream?.state === 'Incoming stream')
                : t === 'Basket'
                  ? links.some((l) => [...l.tools.mine.values()].some((item) => item.requested))
                  : t === 'Clipboard' && links.some((l) => l.tools.received)
            return (
              <button key={t} aria-pressed={tab === t} onClick={() => choose(t)}>
                <Icon />
                {t}
                {alert && <i className="dot" />}
              </button>
            )
          })}
        </div>
      )}
      <div className="columns">
        <section className="card stack">
          <div className="row split">
            <h2>{tab}</h2>
            <small>{links.length ? 'Send and receive' : 'Waiting for a device'}</small>
          </div>
          {r.auth?.group && (
            <small>
              Choose a device for basket, clipboard and stream. Sending to all uses a separate copy
              per peer.
            </small>
          )}
          {links.map((l) => (
            <PeerCard link={l} key={l.info.id} />
          ))}
          {links.some((l) => !l.pc) && (
            <p>Try the same accessible Wi-Fi or a hotspot. Direct connections may be blocked.</p>
          )}
          {links.map(
            (l) =>
              l.engine.current && (
                <TransferCard key={l.info.id} job={l.engine.current} engine={l.engine} />
              ),
          )}
          {tab === 'Analytics' ? (
            <Analytics />
          ) : r.active && tab !== 'Transfer' ? (
            !r.active.ready ? (
              <p>Waiting for connection…</p>
            ) : tab === 'Stream' ? (
              r.active.stream ? (
                <MediaPlayer key={r.target} stream={r.active.stream} />
              ) : (
                <p>Media channel unavailable. Use Transfer.</p>
              )
            ) : tab === 'Basket' ? (
              <FileBasket link={r.active} />
            ) : (
              <ClipboardPanel key={r.target} link={r.active} />
            )
          ) : (
            <>
              {r.active && (
                <>
                  <label>
                    Send to
                    <select
                      value={r.all ? 'all' : r.target}
                      onChange={(e) => {
                        r.all = e.target.value === 'all'
                        if (!r.all) r.target = e.target.value
                        r.changed()
                      }}
                    >
                      {links.map((l) => (
                        <option key={l.info.id} value={l.info.id}>
                          {l.info.name}
                        </option>
                      ))}
                      {links.length > 1 && (
                        <option value="all">All devices · separate copies</option>
                      )}
                    </select>
                  </label>
                  <details>
                    <summary>Schedule transfer</summary>
                    <label>
                      Local start time
                      <input
                        type="datetime-local"
                        step="1"
                        value={r.scheduled}
                        onChange={(e) => {
                          r.scheduled = e.target.value
                          r.changed()
                        }}
                      />
                    </label>
                    <small>
                      Choose files below. Stay connected, visible and awake. Missed starts need
                      confirmation.
                    </small>
                  </details>
                </>
              )}
              <FilePicker add={add} small={!!links.length || !!r.files.length} />
              <Selection
                files={r.files}
                remove={(i) => {
                  r.files.splice(i, 1)
                  r.changed()
                }}
              />
              {links.map((l) =>
                l.engine.pending.map((j) => <TransferCard key={j.id} job={j} engine={l.engine} />),
              )}
              {r.records.map((j) => (
                <TransferCard key={j.id} job={j} />
              ))}
            </>
          )}
        </section>
        {r.auth?.host ? (
          <PairingPanel />
        ) : (
          <section className="card stack">
            <h2>Session details</h2>
            <p>
              Only approved devices can connect. Check the device name before accepting an offer.
            </p>
          </section>
        )}
      </div>
    </div>
  )
}
