import QRCode from 'qrcode'
import { useState, useEffect } from 'react'
import { Ban, Check, Copy, Hash, Link, QrCode, RefreshCw } from 'lucide-react'
import { rpc } from '../rtc/signaling'
import { room as r } from '../hooks/useRoom'
import { duration } from '../utils/format'
export function PairingPanel() {
  const [tab, select] = useState('QR'),
    [src, set] = useState(''),
    [copied, copy] = useState(false)
  const url = r.url,
    invite = r.invite
  useEffect(() => {
    set('')
    copy(false)
    if (invite)
      void QRCode.toDataURL(url, { width: 432, margin: 3, color: { dark: '#171934' } }).then(set)
  }, [url, invite])
  const valid = invite && Date.now() < invite.until
  const rotate = () =>
    r.attempt(async () => {
      r.invite = (await rpc('room:rotate-invite', {})).invite
    })
  return (
    <section className="card stack center">
      <div className="row split full">
        <h2>{r.links.size >= (r.auth?.group ? 3 : 1) ? 'Room at capacity' : 'Invite a device'}</h2>
        {valid && <span className="tag">{duration((invite.until - Date.now()) / 1000)} left</span>}
      </div>
      {valid && r.links.size >= (r.auth?.group ? 3 : 1) && (
        <small>A device must leave before another can join.</small>
      )}
      {valid ? (
        <>
          <div className="tabs full">
            {[QrCode, Hash, Link].map((Icon, i) => {
              const t = ['QR', 'Code', 'Link'][i]
              return (
                <button
                  key={t}
                  aria-pressed={tab === t}
                  onClick={() => {
                    select(t)
                    copy(false)
                  }}
                >
                  <Icon size={16} />
                  {t}
                </button>
              )
            })}
          </div>
          {tab === 'QR' ? (
            <>
              {src && <img className="qr" src={src} alt="Scan to join room" />}
              <p>Scan with your other device’s camera.</p>
              {location.hostname === 'localhost' && (
                <small>Local preview · localhost links work on this computer only.</small>
              )}
            </>
          ) : (
            <>
              {tab === 'Code' ? (
                <strong className="code">{invite.code}</strong>
              ) : (
                <input
                  aria-label="Invitation link"
                  readOnly
                  value={url}
                  onFocus={(e) => e.target.select()}
                />
              )}
              <button
                className="secondary full"
                onClick={() =>
                  r.attempt(async () => {
                    await navigator.clipboard.writeText(tab === 'Code' ? invite.code : url)
                    copy(true)
                  })
                }
              >
                {copied ? <Check /> : <Copy />}
                {copied ? 'Copied' : 'Copy ' + tab.toLowerCase()}
              </button>
            </>
          )}
          <div className="row">
            <button onClick={rotate}>
              <RefreshCw />
              Rotate
            </button>
            <button
              onClick={() =>
                r.attempt(async () => {
                  await rpc('room:revoke', {})
                  r.invite = undefined
                })
              }
            >
              <Ban />
              Revoke
            </button>
          </div>
        </>
      ) : (
        <>
          <p>Invitation expired or revoked.</p>
          <button className="primary" onClick={rotate}>
            New invitation
          </button>
        </>
      )}
    </section>
  )
}
