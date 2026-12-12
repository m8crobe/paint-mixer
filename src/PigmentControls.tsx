import { useMessages } from './preferences'
import type { Message } from './messages'
import { useState, type PointerEvent } from 'react'
import { Check, Plus, Minus, SlidersHorizontal, Pipette, ChevronDown } from 'lucide-react'
import { SimilarColors, useColorNames } from './CatalogProvider'
import { pigments, hexOf, type RGB } from './color'
import { selection, fromHSV, parseColorCode, loadSwatches } from './selection'
import { ColorReadout } from './ColorReadout'
type Props = {
  chosen: ReturnType<typeof selection>
  change: (s: ReturnType<typeof selection>) => void
  recent: string[]
  notify: (s: Message) => void
}
export function PigmentControls({ chosen, change, recent, notify }: Props) {
  const { t, labelFor } = useMessages()
  const find = useColorNames()
  const [saved, setSaved] = useState(() => loadSwatches('paint-mixer:swatches'))
  const { hex, hue, sat, value } = chosen,
    match = find(hex),
    name = match.primary
  const choose = (c: string) => change(selection(c))
  const hsv = (h: number, s: number, v: number) =>
    change({ ...selection(fromHSV(h, s, v)), hue: h, sat: s, value: v })
  const point = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = (2 * (e.clientX - rect.left)) / rect.width - 1,
      y = (2 * (e.clientY - rect.top)) / rect.height - 1
    hsv(((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360, Math.min(1, Math.hypot(x, y)), value)
  }
  const save = () => {
    if (saved.includes(hex)) {
      notify('already')
      return
    }
    const next = [...saved, hex]
    setSaved(next)
    try {
      localStorage.setItem('paint-mixer:swatches', JSON.stringify(next))
      notify('saved')
    } catch {
      notify('session')
    }
  }
  return (
    <aside className="panel library">
      <div className="panel-head">
        <h2>
          <Pipette />
          {t('colors')}
        </h2>
      </div>
      <div className="color-body">
        <div className="wheel-row">
          <div
            className="wheel"
            role="slider"
            tabIndex={0}
            aria-label={t('hue')}
            aria-valuemin={0}
            aria-valuemax={359}
            aria-valuenow={Math.round(hue) % 360}
            onKeyDown={(e) => {
              if (['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp'].includes(e.key)) {
                e.preventDefault()
                hsv((hue + (['ArrowRight', 'ArrowUp'].includes(e.key) ? 1 : 359)) % 360, sat, value)
              }
            }}
            onPointerDown={(e) => {
              if (!e.isPrimary || e.button !== 0) return
              e.currentTarget.setPointerCapture(e.pointerId)
              point(e)
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) point(e)
            }}
          >
            <i style={{ opacity: 1 - value }} />
            <b
              style={{
                background: hex,
                left: 50 + 48 * sat * Math.sin((hue * Math.PI) / 180) + '%',
                top: 50 - 48 * sat * Math.cos((hue * Math.PI) / 180) + '%',
              }}
            />
          </div>
          <div className="wheel-sliders">
            {(
              [
                ['sat', sat],
                ['bright', value],
              ] as const
            ).map(([label, v]) => (
              <label key={label}>
                {t(label)}
                <span className="slider-value">{Math.round(v * 100)}%</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={Math.round(v * 100)}
                  aria-label={t(label)}
                  onChange={(e) =>
                    label === 'sat'
                      ? hsv(hue, +e.target.value / 100, value)
                      : hsv(hue, sat, +e.target.value / 100)
                  }
                  style={{
                    background:
                      label === 'sat'
                        ? 'linear-gradient(90deg,#fff,' + fromHSV(hue, 1, value) + ')'
                        : 'linear-gradient(90deg,#15151a,' + fromHSV(hue, sat, 1) + ')',
                  }}
                />
              </label>
            ))}
          </div>
        </div>
        <div className="selected-color">
          <span className="swatch-large" style={{ background: hex }} />
          <div>
            <h3>{name.en}</h3>
            <small>{labelFor(name).local}</small>
          </div>
          <button
            aria-label={t('saveColor')}
            disabled={!chosen.valid}
            className="save"
            onClick={save}
          >
            <Plus /> {t('save')}
          </button>
        </div>
        <ColorReadout label="selected" hex={hex} notify={notify} />
        {chosen.valid && <SimilarColors match={match} />}
        <label className="field-label" htmlFor="hex">
          {t('custom')}
        </label>
        <div className="hex-field">
          <input
            type="color"
            aria-label={t('pick')}
            value={hex}
            onChange={(e) => choose(e.target.value.toUpperCase())}
          />
          <input
            id="hex"
            aria-invalid={!chosen.valid}
            value={chosen.text}
            onBlur={() => {
              if (chosen.valid) change({ ...chosen, text: hex })
            }}
            onChange={(e) => {
              const t = e.target.value,
                c = parseColorCode(t)
              change(c ? { ...selection(c), text: t } : { ...chosen, text: t, valid: false })
            }}
          />
        </div>
        <div className="rgb-fields">
          {chosen.channels.map((v, i) => (
            <label key={i}>
              {'RGB'[i]}
              <input
                aria-label={t('channel', 'RGB'[i])}
                inputMode="numeric"
                value={v}
                onChange={(e) => {
                  const channels = chosen.channels.slice()
                  channels[i] = e.target.value
                  if (channels.every((c) => /^\d{1,3}$/.test(c) && Number(c) <= 255))
                    choose(hexOf(channels.map(Number) as RGB))
                  else change({ ...chosen, channels, valid: false })
                }}
              />
            </label>
          ))}
        </div>
        {!chosen.valid && <small className="error">{t('colorError')}</small>}
        <div className="slot-group">
          <h3>{t('recent')}</h3>
          {recent.length ? (
            <div className="swatches">
              {recent.map((c) => (
                <button
                  key={c}
                  style={{ background: c }}
                  title={labelFor(find(c).primary).full + ' · ' + c}
                  aria-label={t('recentColor', c)}
                  onClick={() => choose(c)}
                />
              ))}
            </div>
          ) : (
            <small>{t('emptyRecent')}</small>
          )}
        </div>
        {saved.length > 0 && (
          <div className="slot-group">
            <h3>{t('mine')}</h3>
            <div className="swatches">
              {saved.map((c) => (
                <button
                  key={c}
                  style={{ background: c }}
                  aria-label={t('savedColor', c)}
                  title={labelFor(find(c).primary).full + ' · ' + c}
                  onClick={() => choose(c)}
                />
              ))}
            </div>
          </div>
        )}
        <details className="presets">
          <summary>
            {t('presets')} <ChevronDown />
          </summary>
          <div className="swatches">
            {pigments.map(([c, en, ko]) => (
              <button
                key={c}
                aria-label={labelFor({ en, ko }).full}
                title={labelFor({ en, ko }).full}
                style={{ background: c }}
                onClick={() => choose(c)}
              >
                {hex === c && <Check />}
              </button>
            ))}
          </div>
        </details>
      </div>
    </aside>
  )
}
export function Dispenser({
  mass,
  setMass,
  valid,
}: {
  mass: string
  setMass: (s: string) => void
  valid: boolean
}) {
  const { t } = useMessages()
  const step = (n: number) =>
    setMass(Math.max(0.1, Math.min(100, (Number(mass) || 0) + n)).toFixed(1))
  return (
    <section className="panel dispenser">
      <div className="dose-title">
        <SlidersHorizontal />
        <div>
          <h2>{t('dispenser')}</h2>
          <small className={valid ? '' : 'error'}>{t(valid ? 'setDose' : 'massError')}</small>
        </div>
      </div>
      <div className="dose-input">
        <label htmlFor="mass">{t('amount')}</label>
        <div className="stepper">
          <button aria-label={t('less')} onClick={() => step(-1)}>
            <Minus />
          </button>
          <input
            id="mass"
            aria-invalid={!valid}
            type="number"
            min=".1"
            max="100"
            step=".1"
            value={mass}
            onChange={(e) => setMass(e.target.value)}
          />
          <span>g</span>
          <button aria-label={t('more')} onClick={() => step(1)}>
            <Plus />
          </button>
        </div>
      </div>
    </section>
  )
}
