import { useRef, useState } from 'react'
import { FileText, Image, Plus, Upload, X } from 'lucide-react'
import { bytes, extension } from '../utils/format'
export function FilePicker({
  add,
  small = false,
  label = 'Choose files',
  accept,
}: {
  add: (f: File[]) => void
  small?: boolean
  label?: string
  accept?: string
}) {
  const input = useRef<HTMLInputElement>(null)
  const [over, set] = useState(false)
  return (
    <>
      <input
        hidden
        aria-label={label}
        multiple={!accept}
        accept={accept}
        ref={input}
        type="file"
        onChange={(e) => {
          add(Array.from(e.target.files || []))
          e.target.value = ''
        }}
      />
      <button
        type="button"
        className={'drop ' + (small ? 'small ' : '') + (over ? 'over' : '')}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          set(true)
        }}
        onDragLeave={() => set(false)}
        onDrop={(e) => {
          e.preventDefault()
          set(false)
          add(Array.from(e.dataTransfer.files))
        }}
      >
        {!small && (
          <>
            <span className="art" aria-hidden>
              <span>
                <Image />
              </span>
              <span>
                <FileText />
              </span>
              <b>
                <Plus size={16} />
              </b>
            </span>
            <strong>Drop files here</strong>
            <span>Photos, videos, documents and more</span>
          </>
        )}
        <span className="button secondary">
          <Upload size={16} />
          {label}
        </span>
      </button>
    </>
  )
}
export function Selection({ files, remove }: { files: File[]; remove: (i: number) => void }) {
  return files.length ? (
    <div className="selection">
      {files.map((f, i) => (
        <div className="row" key={i}>
          <span className="type">{extension(f.name)}</span>
          <strong className="grow wrap">{f.name}</strong>
          <small>{bytes(f.size)}</small>
          <button aria-label={'Remove ' + f.name} onClick={() => remove(i)}>
            <X size={17} />
          </button>
        </div>
      ))}
    </div>
  ) : null
}
