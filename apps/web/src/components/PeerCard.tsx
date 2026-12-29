import { Laptop, RotateCw, UserMinus } from 'lucide-react'
import type { Link } from '../rtc/peerConnection'
import { room as r } from '../hooks/useRoom'
import { rpc } from '../rtc/signaling'
export function PeerCard({ link: l }: { link: Link }) {
  return (
    <div className="row peer">
      <button
        className="grow"
        aria-pressed={r.target === l.info.id}
        onClick={() => {
          r.all = false
          r.target = l.info.id
          r.changed()
        }}
      >
        <Laptop />
        <span className="wrap">{l.info.name}</span>
        <span className={'tag ' + (l.ready ? 'good' : '')}>
          {l.status} · {l.mode}
          {!l.info.online ? ' · Signaling offline' : ''}
        </span>
      </button>
      {!l.pc && (
        <button onClick={() => r.attempt(() => rpc('rtc:restart', l.route))}>
          <RotateCw />
          Retry
        </button>
      )}
      {r.auth?.host && (
        <button
          title="Remove guest"
          aria-label={'Remove ' + l.info.name}
          onClick={() => r.attempt(() => rpc('room:kick', { to: l.info.id }))}
        >
          <UserMinus />
        </button>
      )}
    </div>
  )
}
