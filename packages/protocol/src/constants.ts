export const VERSION = 1,
  MiB = 1024 * 1024,
  WINDOW = 2 * MiB,
  MAX_CHUNK = 32768,
  SMALL = 32 * MiB,
  MAX_CONTROL = 70000,
  MAX_QUEUE = 32,
  MAX_FILE = 2 ** 43
export const utf8 = (s: string) => new TextEncoder().encode(s).byteLength
export function safeName(input: string) {
  const clean = Array.from(
    input
      .normalize('NFC')
      .replace(/[\p{Cc}\p{Cf}<>:"/\\|?*]/gu, '_')
      .trim(),
  )
    .slice(0, 120)
    .join('')
    .replace(/^[. ]+|[. ]+$/g, '')
  const name =
    !clean || /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(clean) ? 'file-' + clean : clean
  let result = ''
  for (const char of name) {
    if (utf8(result + char) > 200) break
    result += char
  }
  return result.trimEnd().replace(/\.+$/, '') || 'file'
}
