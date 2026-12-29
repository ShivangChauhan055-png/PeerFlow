import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Hash, Plus, LoaderCircle } from 'lucide-react'
import { room as r } from '../hooks/useRoom'
export function Join({ join }: { join: boolean }) {
  const [code, set] = useState('')
  return (
    <section className="card stack">
      <div className="tabs">
        <Link
          to="/"
          aria-current={!join ? 'page' : undefined}
          onClick={() => {
            r.secret = ''
            r.error = ''
          }}
        >
          <Plus />
          Create room
        </Link>
        <Link to="/join" aria-current={join ? 'page' : undefined}>
          <Hash />
          Join room
        </Link>
      </div>
      {r.pending ? (
        <div className="stack center">
          <LoaderCircle className="spin" />
          <h2>Waiting for approval</h2>
          <p>The host has one minute to respond.</p>
          <button className="secondary" onClick={() => r.leave()}>
            Cancel request
          </button>
        </div>
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            void r.enter(!join, code)
          }}
        >
          {join &&
            (r.secret ? (
              <div className="row split">
                <strong>Invitation received</strong>
                <button
                  type="button"
                  onClick={() => {
                    r.secret = ''
                    r.changed()
                  }}
                >
                  Use code
                </button>
              </div>
            ) : (
              <label>
                Pairing code
                <input
                  autoComplete="off"
                  placeholder="000000"
                  inputMode="numeric"
                  value={code}
                  pattern="[0-9]{6}"
                  required
                  onChange={(e) => set(e.target.value.replace(/\D/g, '').slice(0, 6))}
                />
              </label>
            ))}
          <label>
            Device name
            <input
              value={r.name}
              maxLength={32}
              autoComplete="off"
              placeholder={join ? 'Guest' : 'Host'}
              onChange={(e) => {
                r.name = e.target.value
                r.changed()
              }}
            />
          </label>
          <label>
            Room PIN <small>Optional</small>
            <input
              autoComplete="off"
              type="password"
              pattern="[0-9]{4,10}"
              inputMode="numeric"
              placeholder="4–10 digits"
              value={r.pin}
              onChange={(e) => {
                r.pin = e.target.value.replace(/\D/g, '').slice(0, 10)
                r.changed()
              }}
            />
          </label>
          {!join && (
            <label className="row">
              <input
                type="checkbox"
                checked={r.group}
                onChange={(e) => {
                  r.group = e.target.checked
                  r.changed()
                }}
              />
              Group room · up to 3 guests
            </label>
          )}
          <button
            disabled={
              !r.connected || r.busy || !isSecureContext || typeof RTCPeerConnection === 'undefined'
            }
            className="primary"
          >
            {r.busy ? 'Connecting…' : join ? 'Request to join' : 'Create room'}
            <ArrowRight />
          </button>
          <small className="center">
            {join
              ? 'You’ll need the host’s approval.'
              : 'You approve every device before it connects.'}
          </small>
        </form>
      )}
    </section>
  )
}
