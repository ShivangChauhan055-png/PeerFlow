import { ShieldCheck } from 'lucide-react'
import { room as r } from '../hooks/useRoom'
import { useTransfer } from '../hooks/useTransfer'
import { FilePicker, Selection } from '../components/FilePicker'
import { Join } from './Join'
export function Home({ join = false }: { join?: boolean }) {
  const add = useTransfer(r)
  return (
    <>
      <div className="hero">
        <h1>{join ? 'Join a room' : 'Share between devices'}</h1>
        <p>
          {join
            ? 'Connect to a trusted device to send and receive files.'
            : 'Connect. Share. Stream.'}
        </p>
      </div>
      <div className={'columns ' + (join ? 'joining' : '')}>
        <section className="card stack">
          <div className="row split">
            <h2>Your files</h2>
            <small>{r.files.length ? r.files.length + ' selected' : 'Optional'}</small>
          </div>
          <FilePicker add={add} small={!!r.files.length} />
          <Selection
            files={r.files}
            remove={(i) => {
              r.files.splice(i, 1)
              r.changed()
            }}
          />
        </section>
        <Join join={join} />
      </div>
      <p className="note">
        <ShieldCheck />
        Files stay on your device until accepted. Transfers use encrypted WebRTC.
      </p>
    </>
  )
}
