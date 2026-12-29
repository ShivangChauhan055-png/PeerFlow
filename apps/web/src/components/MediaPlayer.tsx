import { useEffect, useRef } from 'react'
import type { Stream } from '../media/stream'
import { FilePicker } from './FilePicker'
import { bytes } from '../utils/format'
import { room as r } from '../hooks/useRoom'
export function MediaPlayer({ stream: s }: { stream: Stream }) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(
    () => () => {
      if (s.playing) s.stop()
    },
    [s],
  )
  return (
    <section className="stack">
      <h2>Preview video</h2>
      <p>
        Video-only VP8 WebM with short, keyframe-aligned clusters. Use Transfer for other formats.
        Stay on this tab during playback.
      </p>
      {!s.meta ? (
        <FilePicker
          small
          accept=".webm,video/webm"
          label="Offer WebM"
          add={(files) => {
            if (files[0]) void r.attempt(() => s.offer(files[0]))
          }}
        />
      ) : (
        <>
          <strong className="wrap">{s.meta.name}</strong>
          <small>
            {s.state} · {bytes(s.count)} of {bytes(s.meta.size)}
          </small>
          {s.state === 'Incoming stream' && (
            <button className="primary" onClick={() => s.accept(ref.current!)}>
              Accept stream
            </button>
          )}
          <video
            controls
            playsInline
            ref={ref}
            className={s.playing ? 'full' : 'hidden'}
            onError={() => {
              if (ref.current?.src) s.stop('Cannot decode. Use Transfer instead.')
            }}
          />
          <button className="secondary" onClick={() => s.stop()}>
            Stop stream
          </button>
        </>
      )}
      {s.error && <p role="alert">{s.error}</p>}
    </section>
  )
}
