import { useMessages } from './preferences'
import { useColorNames } from './CatalogProvider'
import { TubeStroke } from './tube'
import { ToolIcon } from './ToolIcon'
import {
  useState,
  useEffect,
  useRef,
  type RefObject,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { Palette, Blend, RotateCcw } from 'lucide-react'
import { Field, W, H } from './graphics/field'
import { canvasRenderer } from './graphics/canvas'
import { webglRenderer } from './graphics/webgl'
export type Engine = 'canvas' | 'webgl'
export type Tool = 'mix' | 'dropper' | 'paint' | 'pick'
export type DropCue = (x: number, y: number, hex: string) => void
type Tip = { x: number; y: number } & (
  { kind: 'dropper'; doses: number; released: boolean } | { kind: 'pick'; hex: string; id: number }
)
function PaletteTip({ tip, clear }: { tip: Tip; clear: () => void }) {
  const { labelFor } = useMessages()
  const find = useColorNames()
  const sampled = tip.kind === 'pick' ? find(tip.hex).primary : null
  const local = sampled && labelFor(sampled).local
  const above = tip.y > H / 2
  const left = tip.x > W / 2
  return (
    <div
      role="tooltip"
      className={
        'palette-tip ' +
        (tip.kind === 'pick' ? 'sample-tip' : tip.released ? 'dose-tip released' : 'dose-tip')
      }
      style={{
        [left ? 'right' : 'left']: 100 * (left ? 1 - tip.x / W : tip.x / W) + '%',
        [above ? 'bottom' : 'top']: 100 * (above ? 1 - tip.y / H : tip.y / H) + '%',
      }}
      onAnimationEnd={clear}
    >
      {tip.kind === 'dropper' ? (
        (tip.doses / 10).toFixed(1) + ' g'
      ) : (
        <>
          <i style={{ background: tip.hex }} />
          <span>
            {sampled?.en}
            {local && <span className="tip-local"> · {local}</span>}
          </span>
        </>
      )}
    </div>
  )
}
type Props = {
  cue: RefObject<DropCue>
  field: Field
  engine: Engine
  tool: Tool
  setTool: (t: Tool) => void
  draw: RefObject<() => void>
  onFallback: () => void
  onDose: (hex: string, g: number) => void
  grams: number | null
  color: string | null
  onPick: (color: string | null) => void
  reset: () => void
  total: number
}
export function Surface({
  cue,
  field,
  engine,
  draw,
  onFallback,
  tool,
  setTool,
  onDose,
  reset,
  total,
  grams,
  color,
  onPick,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null),
    bead = useRef<HTMLElement>(null),
    [tip, setTip] = useState<Tip | null>(null)
  const sequence = useRef(0)
  const { t } = useMessages()
  const cursor = useRef<HTMLSpanElement>(null)
  const active = useRef<{
      stream: TubeStroke | null
      ink: string | null
      id: number
      x: number
      y: number
      mode: Tool
      clockStart: number
      eventStart: number
    } | null>(null),
    timer = useRef<ReturnType<typeof setInterval> | null>(null)
  useEffect(() => {
    let flight: Animation | undefined
    cue.current = (x, y, hex) => {
      const node = bead.current
      if (!node || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      node.style.left = (x / W) * 100 + '%'
      node.style.top = (y / H) * 100 + '%'
      node.style.backgroundColor = hex
      flight?.cancel()
      flight = node.animate(
        [
          { transform: 'translate(-50%,-16px) scale(.65,1.12)', opacity: 0.8 },
          { transform: 'translate(-50%,-4px) scale(.96,.93)', opacity: 1, offset: 0.72 },
          { transform: 'translate(-50%,0) scale(1.45,.40)', opacity: 0 },
        ],
        { duration: 95, easing: 'ease-in' },
      )
    }
    return () => {
      flight?.cancel()
      cue.current = () => {}
    }
  }, [cue])
  const end = () => {
    if (timer.current !== null) clearInterval(timer.current)
    timer.current = null
    active.current?.stream?.finish()
    if (active.current?.mode === 'dropper')
      setTip((old) => (old?.kind === 'dropper' ? { ...old, released: true } : old))
    active.current = null
  }
  useEffect(() => {
    const c = canvas.current!
    let frame = 0
    const lost = (e: Event) => {
      e.preventDefault()
      end()
      onFallback()
    }
    c.addEventListener('webglcontextlost', lost)
    try {
      const renderer = (engine === 'webgl' ? webglRenderer : canvasRenderer)(c, field)
      renderer.draw()
      c.dataset.flow = field.moving ? 'moving' : 'settled'
      let lastStep = performance.now()
      const tick = (now: number) => {
        frame = 0
        if (field.moving && now - lastStep >= 1000 / 30) {
          field.advance()
          lastStep = now - ((now - lastStep) % (1000 / 30))
        }
        renderer.draw()
        const flow = field.moving ? 'moving' : 'settled'
        if (c.dataset.flow !== flow) c.dataset.flow = flow
        if (field.moving) frame = requestAnimationFrame(tick)
      }
      draw.current = () => {
        if (!frame) frame = requestAnimationFrame(tick)
      }
      if (field.moving) draw.current()
      const visibility = () => {
        if (document.hidden) end()
      }
      document.addEventListener('visibilitychange', visibility)
      window.addEventListener('blur', end)
      return () => {
        end()
        document.removeEventListener('visibilitychange', visibility)
        window.removeEventListener('blur', end)
        c.removeEventListener('webglcontextlost', lost)
        cancelAnimationFrame(frame)
        draw.current = () => {}
        renderer.dispose()
      }
    } catch (error) {
      c.removeEventListener('webglcontextlost', lost)
      if (engine === 'webgl') {
        onFallback()
        return
      }
      throw error
    }
  }, [field, engine, draw, onFallback])
  useEffect(() => {
    setTip(null)
    return end
  }, [tool])
  const pos = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    return {
      x: Math.min(W - 1, Math.max(0, ((e.clientX - rect.left) * W) / rect.width)),
      y: Math.min(H - 1, Math.max(0, ((e.clientY - rect.top) * H) / rect.height)),
    }
  }
  const pulse = (time: number, x: number, y: number) => {
    const p = active.current
    if (!p?.stream || !p.ink) return
    const added = p.stream.update(time - p.eventStart, x, y)
    if (added) {
      onDose(p.ink, added / 10)
      cue.current(x, y, p.ink)
    }
    const doses = p.stream.doses
    if (doses)
      setTip((old) =>
        old?.kind === 'dropper' &&
        old.x === x &&
        old.y === y &&
        old.doses === doses &&
        !old.released
          ? old
          : { kind: 'dropper', x, y, doses, released: false },
      )
  }
  const hover = (x: number, y: number) => {
    if (cursor.current) {
      cursor.current.classList.toggle('below', (y / H) * (canvas.current?.clientHeight ?? 0) < 43)
      cursor.current.style.left = (x / W) * 100 + '%'
      cursor.current.style.top = (y / H) * 100 + '%'
      cursor.current.hidden = tool !== 'dropper'
    }
  }
  const down = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (active.current || e.button !== 0) return
    const p = pos(e)
    hover(p.x, p.y)
    if (tool === 'pick') {
      const hex = field.sampleAt(p.x, p.y)
      onPick(hex)
      setTip(hex ? { ...p, kind: 'pick', hex, id: ++sequence.current } : null)
      return
    }
    if (tool !== 'mix' && !color) {
      setTip(null)
      return
    }
    if (tool === 'paint') {
      if (grams !== null && color) {
        field.deposit(p.x, p.y, color, grams)
        onDose(color, grams)
        cue.current(p.x, p.y, color)
        draw.current()
      }
      return
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    active.current = {
      id: e.pointerId,
      ...p,
      mode: tool,
      ink: color,
      stream:
        tool === 'dropper' && color
          ? new TubeStroke({ ...p }, (x, y, grams) => {
              field.deposit(x, y, color, grams)
              draw.current()
            })
          : null,
      clockStart: performance.now(),
      eventStart: e.timeStamp,
    }
    if (tool === 'dropper') {
      pulse(e.timeStamp, p.x, p.y)
      timer.current = setInterval(() => {
        const held = active.current
        if (held) pulse(held.eventStart + performance.now() - held.clockStart, held.x, held.y)
      }, 50)
    }
  }
  const move = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const prev = active.current
    if (!prev && tool !== 'dropper') return
    if (prev && prev.id !== e.pointerId) return
    const p = pos(e)
    hover(p.x, p.y)
    if (!prev) return
    if (prev.mode === 'mix') {
      field.stroke(p.x, p.y, p.x - prev.x, p.y - prev.y, engine === 'webgl')
      draw.current()
    } else pulse(e.timeStamp, p.x, p.y)
    Object.assign(prev, p)
  }
  const up = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (active.current?.id !== e.pointerId) return
    if (e.type === 'pointerup') {
      const p = pos(e)
      pulse(e.timeStamp, p.x, p.y)
    }
    end()
    if (cursor.current && e.pointerType !== 'mouse') cursor.current.hidden = true
  }
  const hints = {
    mix: t('mixHint'),
    dropper: color ? t('dropHint') : t('invalid'),
    paint: !color ? t('invalid') : grams === null ? t('massError') : t('place', grams.toFixed(1)),
    pick: t('pickHint'),
  }
  const tools = ['mix', 'dropper', 'paint', 'pick'] as const
  return (
    <section className="panel surface" aria-label={t('canvas')}>
      <div className="panel-head">
        <h2>
          <Palette /> {t('palette')}
        </h2>
        <div className="surface-actions">
          <span className="weight">{total.toFixed(1)} g</span>
          <button
            className="quiet"
            onClick={() => {
              end()
              setTip(null)
              reset()
            }}
          >
            <RotateCcw /> {t('reset')}
          </button>
        </div>
      </div>
      <div className="plate">
        <canvas
          key={engine}
          ref={canvas}
          width={W}
          height={H}
          className={'paint ' + (tool === 'paint' ? 'place' : tool)}
          aria-label={t('surface')}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onLostPointerCapture={up}
          onPointerLeave={() => {
            if (cursor.current) cursor.current.hidden = true
          }}
        />
        {tool === 'dropper' && (
          <span ref={cursor} className="dropper-tip" hidden aria-hidden="true">
            <ToolIcon tool="dropper" color={color} nozzle />
          </span>
        )}
        {tip && tip.kind === tool && (
          <PaletteTip
            key={tip.kind === 'pick' ? tip.id : 'dropper'}
            tip={tip}
            clear={() => setTip(null)}
          />
        )}
        <i ref={bead} className="falling-bead" aria-hidden="true" />
      </div>
      <div className="tooltray" role="group" aria-label={t('tools')}>
        {tools.map((key) => (
          <button
            key={key}
            className={tool === key ? 'chosen' : ''}
            aria-pressed={tool === key}
            onClick={() => setTool(key)}
          >
            <ToolIcon tool={key} color={color} />
            {t(key)}
          </button>
        ))}
        <button
          className="mix-all"
          disabled={!total}
          onClick={() => {
            end()
            setTip(null)
            field.mixAll()
            draw.current()
          }}
        >
          <Blend />
          {t('all')}
        </button>
      </div>
      <div className="surface-foot">
        <span>{hints[tool]}</span>
      </div>
    </section>
  )
}
