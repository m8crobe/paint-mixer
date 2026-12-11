import { useMessages } from './preferences'
import type { Message } from './messages'
import { useState } from 'react'
import { Copy, Check } from 'lucide-react'
import { rgb } from './color'
export function ColorReadout({
  hex,
  label,
  notify,
}: {
  hex: string
  label: 'selected' | 'sampled'
  notify: (s: Message) => void
}) {
  const { t } = useMessages()
  const [format, setFormat] = useState('HEX'),
    [copied, setCopied] = useState('')
  const code = format === 'HEX' ? hex : 'rgb(' + rgb(hex).join(', ') + ')'
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(code)
      notify('copied')
    } catch {
      notify('copyError')
    }
  }
  return (
    <div className="readout">
      <select
        aria-label={t(label === 'selected' ? 'selectedFormat' : 'sampledFormat')}
        value={format}
        onChange={(e) => setFormat(e.target.value)}
      >
        <option>HEX</option>
        <option>RGB</option>
      </select>
      <code>{code}</code>
      <button
        className="icon-button"
        aria-label={t(label === 'selected' ? 'copySelected' : 'copySampled')}
        onClick={copy}
      >
        {copied === code ? <Check /> : <Copy />}
      </button>
    </div>
  )
}
