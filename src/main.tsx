import { createRoot } from 'react-dom/client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { CircleHelp, FlaskConical, Palette, ScanEye } from 'lucide-react'
import { Field } from './graphics/field'
import { sample, nearest, rgb, type Portion } from './color'
import { MixAnalysis } from './MixAnalysis'
import { PigmentControls, Dispenser } from './PigmentControls'
import { Surface, type Tool, type Engine, type DropCue } from './Surface'
import { Dialogs } from './Dialogs'
import '@fontsource-variable/dm-sans/wght.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import './style.css'
import { selection, loadSwatches } from './selection'
import { ColorReadout } from './ColorReadout'
function Logo() {
  return (
    <span className="logo" aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  )
}
function App() {
  const [field] = useState(() => {
      const f = new Field()
      f.seed()
      return f
    }),
    draw = useRef(() => {}),
    cue = useRef<DropCue>(() => {})
  const [parts, setParts] = useState<Portion[]>(sample.map((p) => ({ ...p })))
  const [chosen, change] = useState(() => selection(sample[0].hex)),
    hex = chosen.valid ? chosen.hex : null
  const [recent, setRecent] = useState(() => loadSwatches('paint-mixer:recent').slice(0, 8))
  const [picked, setPicked] = useState<string | null>(null),
    [mass, setMass] = useState('5.0')
  const amount = Number(mass)
  const validMass =
    Number.isFinite(amount) &&
    amount >= 0.1 &&
    amount <= 100 &&
    Math.abs(amount * 10 - Math.round(amount * 10)) < 1e-8
  useEffect(() => {
    try {
      localStorage.setItem('paint-mixer:recent', JSON.stringify(recent))
    } catch {
      /* Session state remains usable. */
    }
  }, [recent])
  const [tool, setTool] = useState<Tool>('mix'),
    [engine, setEngine] = useState<Engine>('webgl'),
    [hasGL, setHasGL] = useState(true)
  const [dialog, setDialog] = useState<'lab' | 'guide' | null>(null),
    [notice, setNotice] = useState('')

  const fallback = useCallback(() => {
    setEngine('canvas')
    setHasGL(false)
    setNotice('Compatibility rendering enabled')
  }, [])
  const total = parts.reduce((sum, p) => sum + p.grams, 0)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        dialog ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)
      )
        return
      if (e.key === '1') setTool('mix')
      if (e.key === '2') setTool('dropper')
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [dialog])
  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => {
      setNotice('')
    }, 2500)
    return () => clearTimeout(t)
  }, [notice])
  const deposit = (x: number, y: number, g: number) => {
    if (!hex) {
      setNotice('Enter a valid HEX code to pour')
      return
    }
    field.deposit(x, y, hex, g)
    setRecent((old) => (old[0] === hex ? old : [hex, ...old.filter((c) => c !== hex)].slice(0, 8)))
    cue.current(x, y, hex)
    setParts((old) => {
      const p = old.find((v) => v.hex === hex)
      return p
        ? old.map((v) => (v === p ? { hex, grams: Math.round((v.grams + g) * 10) / 10 } : v))
        : [...old, { hex, grams: g }]
    })
    draw.current()
  }
  const reset = () => {
    field.clear()
    setPicked(null)
    setParts([])
    draw.current()
    setNotice('Palette cleared')
  }
  const restore = () => {
    field.seed()
    setParts(sample.map((p) => ({ ...p })))
    setPicked(null)
    draw.current()
  }
  return (
    <>
      <header className="top">
        <div className="top-inner">
          <div className="brand">
            <Logo />
            Pigment Lab
          </div>
          <nav>
            <button onClick={() => setDialog('lab')}>
              <FlaskConical />
              Render lab
            </button>
            <button aria-label="Studio guide" onClick={() => setDialog('guide')}>
              <CircleHelp />
              Studio guide
            </button>
          </nav>
        </div>
      </header>
      <main>
        <div className="intro">
          <h1>
            Paint Mixer<span>.</span>
          </h1>
          <p>Pick a color, place a drop, and mix your own shade.</p>
        </div>
        <div className="bench">
          <div className="workbench">
            <Surface
              cue={cue}
              field={field}
              engine={engine}
              draw={draw}
              onFallback={fallback}
              tool={tool}
              setTool={setTool}
              total={total}
              onDrop={deposit}
              reset={reset}
              grams={validMass ? amount : null}
              color={hex}
              onPick={(color) => {
                setPicked(color)
                if (!color) setNotice('No paint at this point')
              }}
            />
            <Dispenser
              mass={mass}
              setMass={setMass}
              valid={validMass && !!hex}
              onArm={() => {
                setTool('paint')
                document.querySelector('.plate')?.scrollIntoView({ block: 'nearest' })
                setNotice('Click the palette to place ' + amount.toFixed(1) + ' g')
              }}
            />
            {tool === 'pick' || picked ? (
              <section className="panel sampled">
                <h2>
                  <ScanEye />
                  Sampled pigment
                </h2>
                {picked ? (
                  <>
                    <span className="sample-chip" style={{ background: picked }} />
                    <div>
                      <strong>
                        {nearest(picked).en} · {nearest(picked).ko}
                      </strong>
                      <small>
                        {picked} · rgb({rgb(picked).join(', ')})
                      </small>
                    </div>
                    <ColorReadout label="sampled color" hex={picked} notify={setNotice} />
                    <button
                      className="quiet"
                      onClick={() => {
                        change(selection(picked))
                        setNotice('Sample selected')
                      }}
                    >
                      Use color
                    </button>
                  </>
                ) : (
                  <small>Click paint to read its surface color.</small>
                )}
              </section>
            ) : null}
            <MixAnalysis parts={parts} total={total} setNotice={setNotice} />
          </div>
          <PigmentControls chosen={chosen} change={change} recent={recent} notify={setNotice} />
        </div>
        <footer>
          <Palette />
          Digital pigment approximation
        </footer>
      </main>
      {notice && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
      {dialog && (
        <Dialogs
          mode={dialog}
          close={() => setDialog(null)}
          parts={parts}
          engine={engine}
          setEngine={setEngine}
          hasGL={hasGL}
          restore={restore}
        />
      )}
    </>
  )
}
createRoot(document.querySelector('#root')!).render(<App />)
