export async function diagnose(pc: RTCPeerConnection) {
  const stats = await pc.getStats()
  let id = '',
    fallback = ''
  stats.forEach((s) => {
    if (s.type === 'transport' && s.selectedCandidatePairId) id = s.selectedCandidatePairId
    if (s.type === 'candidate-pair' && s.state === 'succeeded' && s.nominated) fallback = s.id
  })
  const pair = stats.get(id || fallback)
  if (!pair) return 'Unknown'
  const types = [
    stats.get(pair.localCandidateId)?.candidateType,
    stats.get(pair.remoteCandidateId)?.candidateType,
  ]
  return types.includes('relay')
    ? 'Relay'
    : types.every((t) => ['host', 'srflx', 'prflx'].includes(t))
      ? 'Direct'
      : 'Unknown'
}
