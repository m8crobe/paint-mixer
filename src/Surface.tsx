import { useEffect, useRef, type RefObject, type PointerEvent as ReactPointerEvent } from 'react'
import {
  Droplets,
  Pipette,
  Paintbrush,
  Palette,
  Blend,
  ScanEye,
  RotateCcw,
  Maximize,
  Minimize,
} from 'lucide-react'
import { Field, W, H } from './graphics/field'
import { canvasRenderer } from './graphics/canvas'
import { webglRenderer } from './graphics/webgl'
import { useState } from 'react'
export type Engine = 'canvas' | 'webgl'
export type Tool = 'mix' | 'dropper' | 'paint' | 'pick'
export type DropCue = (x: number, y: number, hex: string) => void
type Props = {
  cue: RefObject<DropCue>
  field: Field
  engine: Engine
  tool: Tool
  setTool: (t: Tool) => void
  draw: RefObject<() => void>
  onFallback: () => void
  onDrop: (x: number, y: number, g: number) => void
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
  onDrop,
  reset,
  total,
  grams,
  color,
  onPick,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null),
    bead = useRef<HTMLElement>(null),
    [expanded, setExpanded] = useState(false)
  const cursor = useRef<HTMLSpanElement>(null)
  const active = useRef<{
      id: number
      x: number
      y: number
      mode: Tool
      next: number
      time: number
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
    active.current = null
    if (bead.current) delete bead.current.dataset.pouring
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
        c.dataset.flow = field.moving ? 'moving' : 'settled'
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
  useEffect(() => end, [tool])
  useEffect(() => {
    if (!expanded) return
    const exit = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false)
    }
    window.addEventListener('keydown', exit)
    return () => window.removeEventListener('keydown', exit)
  }, [expanded])
  const pos = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    return {
      x: Math.min(W - 1, Math.max(0, ((e.clientX - rect.left) * W) / rect.width)),
      y: Math.min(H - 1, Math.max(0, ((e.clientY - rect.top) * H) / rect.height)),
    }
  }
  const pulse = (time: number, x: number, y: number) => {
    const p = active.current
    if (!p || p.mode !== 'dropper') return
    // Schedule by elapsed time; a late timer accounts for every due 0.1 g dose.
    while (p.next <= time) {
      const t = time > p.time ? Math.max(0, Math.min(1, (p.next - p.time) / (time - p.time))) : 1
      onDrop(p.x + (x - p.x) * t, p.y + (y - p.y) * t, 0.1)
      p.next += 100
    }
  }
  const hover = (x: number, y: number) => {
    if (cursor.current) {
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
      onPick(field.sampleAt(p.x, p.y))
      return
    }
    if (tool === 'paint') {
      if (grams !== null) onDrop(p.x, p.y, grams)
      return
    }
    if (tool === 'dropper' && !color) return
    e.currentTarget.setPointerCapture(e.pointerId)
    active.current = {
      id: e.pointerId,
      ...p,
      mode: tool,
      next: e.timeStamp + 100,
      time: e.timeStamp,
      clockStart: performance.now(),
      eventStart: e.timeStamp,
    }
    if (tool === 'dropper') {
      onDrop(p.x, p.y, 0.1)
      timer.current = setInterval(() => {
        const held = active.current
        if (held) pulse(held.eventStart + performance.now() - held.clockStart, held.x, held.y)
      }, 50)
    }
  }
  const move = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const p = pos(e),
      prev = active.current
    if (prev && prev.id !== e.pointerId) return
    hover(p.x, p.y)
    if (!prev) return
    if (prev.mode === 'mix') {
      field.stroke(p.x, p.y, p.x - prev.x, p.y - prev.y, engine === 'webgl')
      draw.current()
    } else pulse(e.timeStamp, p.x, p.y)
    Object.assign(prev, p, { time: e.timeStamp })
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
    mix: 'Drag through the paint to blend',
    dropper: 'Tap for 0.1 g · hold for more',
    paint: grams === null ? 'Enter a valid amount' : 'Click to place ' + grams.toFixed(1) + ' g',
    pick: 'Click the paint to sample its pigment',
  }
  const tools = [
    ['mix', 'Spatula', Paintbrush],
    ['dropper', 'Dropper', Pipette],
    ['paint', 'Paint', Droplets],
    ['pick', 'Color picker', ScanEye],
  ] as const
  return (
    <section className={'panel surface ' + (expanded ? 'expanded' : '')} aria-label="Mixing canvas">
      <div className="panel-head">
        <h2>
          <Palette /> Mixing palette
        </h2>
        <div className="surface-actions">
          <span className="weight">{total.toFixed(1)} g</span>
          <button
            className="quiet"
            onClick={() => {
              end()
              reset()
            }}
          >
            <RotateCcw /> Reset
          </button>
          <button
            className="icon-button"
            aria-label={expanded ? 'Close expanded canvas' : 'Expand canvas'}
            aria-pressed={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? <Minimize /> : <Maximize />}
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
          aria-label="Editable paint surface"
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
            <Pipette fill={color ?? 'white'} />
          </span>
        )}
        <i ref={bead} className="falling-bead" aria-hidden="true" />
      </div>
      <div className="tooltray" role="group" aria-label="Paint tools">
        {tools.map(([key, label, Icon]) => (
          <button
            key={key}
            className={tool === key ? 'chosen' : ''}
            aria-pressed={tool === key}
            onClick={() => setTool(key)}
          >
            <Icon />
            {label}
          </button>
        ))}
        <button
          className="mix-all"
          disabled={!total}
          onClick={() => {
            end()
            field.mixAll()
            draw.current()
          }}
        >
          <Blend />
          Mix all
        </button>
      </div>
      <div className="surface-foot">
        <span>{hints[tool]}</span>
      </div>
    </section>
  )
}
