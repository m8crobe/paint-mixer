import { useState } from 'react'
import { Copy, Check } from 'lucide-react'
import { rgb } from './color'
export function ColorReadout({
  hex,
  label,
  notify,
}: {
  hex: string
  label: string
  notify: (s: string) => void
}) {
  const [format, setFormat] = useState('HEX'),
    [copied, setCopied] = useState('')
  const code = format === 'HEX' ? hex : 'rgb(' + rgb(hex).join(', ') + ')'
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(code)
      notify('Color code copied')
    } catch {
      notify('Copy unavailable · select the code to copy manually')
    }
  }
  return (
    <div className="readout">
      <select
        aria-label={label + ' format'}
        value={format}
        onChange={(e) => setFormat(e.target.value)}
      >
        <option>HEX</option>
        <option>RGB</option>
      </select>
      <code>{code}</code>
      <button className="icon-button" aria-label={'Copy ' + label} onClick={copy}>
        {copied === code ? <Check /> : <Copy />}
      </button>
    </div>
  )
}
