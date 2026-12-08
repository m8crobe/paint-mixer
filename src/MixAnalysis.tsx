import { useState, useEffect } from 'react'
import { Check, ChevronDown, Copy, Scale, SwatchBook } from 'lucide-react'
import { mix, nearest, rgb, hsl, type Portion } from './color'
export function MixAnalysis({
  parts,
  total,
  setNotice,
}: {
  parts: Portion[]
  total: number
  setNotice: (s: string) => void
}) {
  const [copied, setCopied] = useState(false)
  const [format, setFormat] = useState<'HEX' | 'RGB' | 'HSL'>('HEX')
  const result = mix(parts)
  const resultName = result ? nearest(result) : null
  const codes = {
    HEX: result ?? '—',
    RGB: result ? 'rgb(' + rgb(result).join(', ') + ')' : '—',
    HSL: result
      ? 'hsl(' +
        hsl(result)
          .map((v, i) => v + (i ? '%' : ''))
          .join(', ') +
        ')'
      : '—',
  }
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 2500)
    return () => clearTimeout(t)
  }, [copied])
  const copy = async () => {
    if (!result) return
    try {
      await navigator.clipboard.writeText(codes[format])
      setCopied(true)
    } catch {
      setNotice('Copy unavailable · select the code to copy manually')
    }
  }
  return (
    <section className="panel analysis">
      <div className="panel-head">
        <h2>
          <SwatchBook />
          Mix analysis
        </h2>
        <span className="analytic-label">
          <i />
          WEIGHTED MIX
        </span>
      </div>
      <div className="result-grid">
        <div className="result-swatch" style={{ background: result ?? 'transparent' }}>
          <span>{result ?? 'EMPTY'}</span>
        </div>
        <div className="result-data">
          <div className="mini-label">MIXED COLOR</div>
          <h3>
            {resultName?.en ?? 'Empty palette'} <small>{resultName?.ko}</small>
          </h3>
          <div className="code-row">
            <span className="format">
              <select
                aria-label="Color code format"
                value={format}
                onChange={(e) => setFormat(e.target.value as typeof format)}
              >
                <option>HEX</option>
                <option>RGB</option>
                <option>HSL</option>
              </select>
              <ChevronDown />
            </span>
            <code>{codes[format]}</code>
            <button
              className="icon-button"
              aria-label="Copy color code"
              onClick={copy}
              disabled={!result}
            >
              {copied ? <Check /> : <Copy />}
            </button>
          </div>
        </div>
        <div className="recipe">
          <div className="recipe-head">
            <span className="mini-label">PIGMENT RATIO</span>
            <span>
              <Scale size={13} />
              {total.toFixed(1)} g
            </span>
          </div>
          <div className="ratio-bar">
            {parts.map((p) => (
              <i key={p.hex} style={{ background: p.hex, flex: p.grams }} />
            ))}
          </div>
          <ul>
            {parts.map((p) => (
              <li key={p.hex}>
                <i style={{ background: p.hex }} />
                <span>{nearest(p.hex).en}</span>
                <b>{p.grams.toFixed(1)} g</b>
                <em>{((100 * p.grams) / total).toFixed(1)}%</em>
              </li>
            ))}
          </ul>
          {!total && <small>Add a pigment to start a recipe.</small>}
        </div>
      </div>
    </section>
  )
}
