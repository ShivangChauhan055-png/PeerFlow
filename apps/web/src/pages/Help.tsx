export function Help() {
  return (
    <section className="card stack">
      <h1>Help</h1>
      <h2>Connect a device</h2>
      <p>
        Create a room, scan the QR with your other device or use the six-digit code. Approve only
        people you recognize. A PIN must be shared separately.
      </p>
      <h2>Can’t connect?</h2>
      <p>
        Internet is required to load the site and contact signaling. Try a personal hotspot or the
        same Wi-Fi without client isolation. Direct traffic can cross the internet.
      </p>
      <h2>Private storage</h2>
      <p>
        Staged files are temporary. Download and check them before discarding. For large files
        prefer direct save. A browser download cannot confirm that a file reached Downloads.
      </p>
    </section>
  )
}
