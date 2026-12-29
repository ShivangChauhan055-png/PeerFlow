export function scheduleState(at: number, now: number, visible: boolean, ready: boolean) {
  if (now < at) return 'Scheduled'
  if (!visible || !ready || now - at > 15000) return 'Missed'
  return 'Queued'
}
