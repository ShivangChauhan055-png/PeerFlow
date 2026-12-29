export function bytes(n: number) {
  const i = Math.min(4, Math.floor(Math.log2(Math.max(1, n)) / 10))
  return (
    (n / 1024 ** i).toLocaleString('en', { maximumFractionDigits: i ? 1 : 0 }) +
    ' ' +
    ['B', 'KiB', 'MiB', 'GiB', 'TiB'][i]
  )
}
export function duration(s: number) {
  return !Number.isFinite(s) || s < 0
    ? '—'
    : s < 60
      ? Math.ceil(s) + 's'
      : Math.floor(s / 60) + 'm ' + Math.floor(s % 60) + 's'
}
export function eta(total: number, written: number, speed: number) {
  return speed > 0 ? duration((total - written) / speed) : '—'
}
export function extension(name: string) {
  return name.includes('.') ? name.split('.').pop()!.toUpperCase().slice(0, 6) || 'FILE' : 'FILE'
}
