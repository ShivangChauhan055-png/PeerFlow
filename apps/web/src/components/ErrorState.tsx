import { AlertCircle, X } from 'lucide-react'
import { room as r } from '../hooks/useRoom'
export function ErrorState() {
  const error =
    typeof RTCPeerConnection === 'undefined'
      ? 'This browser does not support WebRTC. Try a current browser.'
      : !isSecureContext
        ? 'Use HTTPS or localhost for secure transfers.'
        : r.error
  return error ? (
    <div className="alert row" role="alert">
      <AlertCircle />
      <span className="grow wrap">{error}</span>
      <button
        aria-label="Dismiss"
        onClick={() => {
          r.error = ''
          r.changed()
        }}
      >
        <X />
      </button>
    </div>
  ) : null
}
