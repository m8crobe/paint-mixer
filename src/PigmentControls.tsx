import { useState } from 'react'
import {
  ArrowDownToLine,
  Check,
  Droplet,
  Minus,
  Palette,
  Plus,
  SlidersHorizontal,
} from 'lucide-react'
import { nearest, normalizeHex, pigments, sample } from './color'
function storedColors(): string[] {
  try {
    const data = JSON.parse(localStorage.getItem('paint-mixer:swatches') ?? '[]')
    return Array.isArray(data)
      ? [
          ...new Set(
            data
              .filter((s): s is string => typeof s === 'string')
              .map(normalizeHex)
              .filter((s): s is string => !!s),
          ),
        ]
      : []
  } catch {
    return []
  }
}

type Props = {
  onPick: (hex: string | null) => void
  onDispense: (grams: number) => void
  setNotice: (message: string) => void
}
export function PigmentControls({ onPick, onDispense, setNotice }: Props) {
  const [hex, setHex] = useState<string>(sample[0].hex),
    [input, setInput] = useState(hex),
    [saved, setSaved] = useState(storedColors)
  const [mass, setMass] = useState('5.0')
  const choose = (value: string) => {
    setHex(value)
    onPick(value)
    setInput(value)
  }
  const massValue = Number(mass),
    validMass =
      Number.isFinite(massValue) &&
      massValue >= 0.1 &&
      massValue <= 100 &&
      Math.abs(massValue * 10 - Math.round(massValue * 10)) < 1e-8
  const validHex = !!normalizeHex(input)
  const name = nearest(hex)
  const save = () => {
    if (!validHex) return
    if (saved.includes(hex)) {
      setNotice('Already in your palette')
      return
    }
    const next = [...saved, hex]
    setSaved(next)
    try {
      localStorage.setItem('paint-mixer:swatches', JSON.stringify(next))
      setNotice('Pigment saved')
    } catch {
      setNotice('Saved for this session')
    }
  }
  return (
    <aside>
      <section className="panel library">
        <div className="panel-head">
          <h2>
            <Palette />
            Pigment library
          </h2>
          <span className="count">{String(pigments.length).padStart(2, '0')}</span>
        </div>
        <div className="panel-body">
          <div className="swatches">
            {pigments.map(([c, en, ko]) => (
              <button
                key={c}
                title={en + ' · ' + ko}
                aria-label={en + ' · ' + ko}
                aria-pressed={hex === c}
                style={{ backgroundColor: c }}
                onClick={() => choose(c)}
              >
                {hex === c && <Check />}
              </button>
            ))}
          </div>
          <div className="selected-color">
            <div className="swatch-large" style={{ background: hex }} />
            <div>
              <div className="mini-label">SELECTED PIGMENT</div>
              <h3>{name.en}</h3>
              <small>{name.ko}</small>
            </div>
          </div>
          <label className="mini-label" htmlFor="hex">
            CUSTOM COLOR
          </label>
          <div className="custom-row">
            <div className="hex-field">
              <input
                type="color"
                aria-label="Color picker"
                value={hex}
                onChange={(e) => choose(e.target.value.toUpperCase())}
              />
              <input
                id="hex"
                value={input}
                aria-invalid={!validHex}
                autoComplete="off"
                spellCheck={false}
                maxLength={8}
                onChange={(e) => {
                  setInput(e.target.value)
                  const c = normalizeHex(e.target.value)
                  onPick(c)
                  if (c) setHex(c)
                }}
                onBlur={() => {
                  if (validHex) setInput(hex)
                }}
              />
            </div>
            <button
              className="square"
              onClick={save}
              disabled={!validHex}
              aria-label="Save custom pigment"
              title="Save custom pigment"
            >
              <Plus />
            </button>
          </div>
          {!validHex && <small className="error">Enter a 6-digit HEX code.</small>}
          {saved.length > 0 && (
            <div className="saved">
              <span className="mini-label">SAVED</span>
              {saved.map((c) => (
                <button
                  key={c}
                  style={{ background: c }}
                  aria-label={'Saved ' + c}
                  title={c}
                  onClick={() => choose(c)}
                />
              ))}
            </div>
          )}
        </div>
      </section>
      <section className="panel dispenser">
        <div className="panel-head">
          <h2>
            <SlidersHorizontal />
            Paint dispenser
          </h2>
        </div>
        <div className="panel-body">
          <div className="mass-row">
            <label htmlFor="mass">Amount</label>
            <div className="stepper">
              <button
                aria-label="Decrease amount"
                onClick={() => setMass(Math.max(0.1, (validMass ? massValue : 5) - 1).toFixed(1))}
              >
                <Minus />
              </button>
              <input
                id="mass"
                type="number"
                min=".1"
                max="100"
                step=".1"
                value={mass}
                onChange={(e) => setMass(e.target.value)}
              />
              <span>g</span>
              <button
                aria-label="Increase amount"
                onClick={() => setMass(Math.min(100, (validMass ? massValue : 5) + 1).toFixed(1))}
              >
                <Plus />
              </button>
            </div>
          </div>
          {!validMass && <small className="error">Use 0.1–100.0 g in 0.1 g steps.</small>}
          <button
            className="primary"
            disabled={!validMass || !validHex}
            onClick={() => onDispense(massValue)}
          >
            <Droplet />
            Dispense paint
            <ArrowDownToLine className="end-icon" />
          </button>
        </div>
      </section>
    </aside>
  )
}
