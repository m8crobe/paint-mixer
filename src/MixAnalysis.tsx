import { useMessages } from './preferences'
import type { Message } from './messages'
import { useState, useEffect } from 'react'
import { Check, ChevronDown, Copy, Scale, SwatchBook } from 'lucide-react'
import { SimilarColors, useColorNames } from './CatalogProvider'
import { mix, rgb, hsl, type Portion } from './color'
export function MixAnalysis({
  parts,
  total,
  setNotice,
}: {
  parts: Portion[]
  total: number
  setNotice: (s: Message) => void
}) {
  const { t, labelFor } = useMessages()
  const [copied, setCopied] = useState(false)
  const [format, setFormat] = useState<'HEX' | 'RGB' | 'HSL'>('HEX')
  const result = mix(parts)
  const find = useColorNames()
  const match = result ? find(result) : null
  const resultName = match?.primary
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
      setNotice('copied')
    } catch {
      setNotice('copyError')
    }
  }
  return (
    <section className="panel analysis">
      <div className="panel-head">
        <h2>
          <SwatchBook />
          {t('recipe')}
        </h2>
      </div>
      <div className="result-grid">
        <div className="result-swatch" style={{ background: result ?? 'transparent' }}>
          <span>{result ?? t('empty')}</span>
        </div>
        <div className="result-data">
          <div className="mini-label">{t('predicted')}</div>
          <h3>
            {resultName?.en ?? t('emptyPalette')}{' '}
            {resultName && <small>{labelFor(resultName).local}</small>}
          </h3>
          <div className="code-row">
            <span className="format">
              <select
                aria-label={t('format')}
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
              aria-label={t('copy')}
              onClick={copy}
              disabled={!result}
            >
              {copied ? <Check /> : <Copy />}
            </button>
          </div>
          {match && <SimilarColors match={match} />}
        </div>
        <div className="recipe">
          <div className="recipe-head">
            <span className="mini-label">{t('ratio')}</span>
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
            {parts.map((p) => {
              const name = find(p.hex).primary
              return (
                <li key={p.hex}>
                  <i style={{ background: p.hex }} />
                  <span title={labelFor(name).full}>{name.en}</span>
                  <b>{p.grams.toFixed(1)} g</b>
                  <em>{((100 * p.grams) / total).toFixed(1)}%</em>
                </li>
              )
            })}
          </ul>
          {!total && <small>{t('start')}</small>}
        </div>
      </div>
    </section>
  )
}
