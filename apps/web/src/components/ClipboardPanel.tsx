import { useState } from 'react'
import { Copy, Send } from 'lucide-react'
import { utf8 } from '@peerflow/protocol'
import { room as r } from '../hooks/useRoom'
import type { Link } from '../rtc/peerConnection'
export function ClipboardPanel({ link: l }: { link: Link }) {
  const [value, set] = useState(''),
    [status, notice] = useState('')
  const bytes = utf8(value)
  return (
    <section className="stack">
      <h2>Clipboard</h2>
      <label>
        Message to {l.info.name}
        <textarea
          placeholder="Paste or type plain text"
          rows={4}
          maxLength={65536}
          value={value}
          onChange={(e) => {
            set(e.target.value)
            notice('')
          }}
        />
      </label>
      <div className="row flex-wrap">
        <small className="grow">{bytes.toLocaleString()} / 65,536 bytes</small>
        {navigator.clipboard?.readText && (
          <button onClick={() => r.attempt(async () => set(await navigator.clipboard.readText()))}>
            Read clipboard
          </button>
        )}
        <button
          className="primary"
          disabled={!bytes || bytes > 65536}
          onClick={() =>
            r.attempt(async () => {
              l.tools.text(value)
              set('')
              notice('Text sent')
            })
          }
        >
          <Send />
          Send text
        </button>
      </div>
      <small role="status">{status || 'Never share passwords or one-time codes.'}</small>
      {l.tools.received && (
        <>
          <h2>Received text</h2>
          <pre className="message">{l.tools.received}</pre>
          <div className="row">
            <button
              className="secondary"
              onClick={() =>
                r.attempt(async () => {
                  await navigator.clipboard.writeText(l.tools.received)
                  notice('Copied')
                })
              }
            >
              <Copy />
              Copy text
            </button>
            <button
              onClick={() => {
                l.tools.received = ''
                r.changed()
              }}
            >
              Clear text
            </button>
          </div>
        </>
      )}
    </section>
  )
}
