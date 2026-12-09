import { useEffect, useRef, type RefObject, type PointerEvent as ReactPointerEvent } from 'react'
import { Droplet, Scan, MousePointer2, RotateCcw, Maximize, Minimize } from 'lucide-react'
import { Field, W, H } from './graphics/field'
import { canvasRenderer } from './graphics/canvas'
import { webglRenderer } from './graphics/webgl'
import { useState } from 'react'
export type Engine = 'canvas' | 'webgl'
export type Tool = 'mix' | 'pour'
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
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null),
    bead = useRef<HTMLElement>(null),
    [expanded, setExpanded] = useState(false)
  const active = useRef<{ id: number; x: number; y: number; mode: Tool } | null>(null),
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
      if (active.current?.mode === 'pour') {
        node.dataset.pouring = 'true'
        return
      }
      flight = node.animate(
        [
          { transform: 'translate(-50%,-34px) scale(.65,1.12)', opacity: 0.8 },
          { transform: 'translate(-50%,-4px) scale(.96,.93)', opacity: 1, offset: 0.72 },
          { transform: 'translate(-50%,0) scale(1.45,.40)', opacity: 0 },
        ],
        { duration: 145, easing: 'ease-in' },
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
      window.addEventListener('blur', end)
      return () => {
        end()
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
  const down = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (active.current || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    active.current = { id: e.pointerId, ...pos(e), mode: tool }
    if (tool === 'pour') {
      const drop = () => {
        const p = active.current
        if (p) onDrop(p.x, p.y, 0.3)
      }
      drop()
      timer.current = setInterval(drop, 100)
    }
  }
  const move = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const prev = active.current
    if (!prev || e.pointerId !== prev.id) return
    const p = pos(e)
    if (prev.mode === 'mix') {
      field.stroke(p.x, p.y, p.x - prev.x, p.y - prev.y, engine === 'webgl')
      draw.current()
    }
    Object.assign(prev, p)
  }
  const up = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (active.current?.id === e.pointerId) end()
  }
  return (
    <section className={'panel surface ' + (expanded ? 'expanded' : '')} aria-label="Mixing canvas">
      <div className="panel-head">
        <h2>
          <Scan />
          Mixing canvas
        </h2>
        <button className="quiet" onClick={reset}>
          <RotateCcw size={14} />
          Reset
        </button>
      </div>
      <div className="plate">
        <canvas
          key={engine}
          ref={canvas}
          width={W}
          height={H}
          className={'paint ' + tool}
          aria-label="Editable paint surface"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onLostPointerCapture={up}
        />
        <i ref={bead} className="falling-bead" aria-hidden="true" />
        <div className="plate-id">
          <i />
          LIVE SURFACE
        </div>
        <button
          className="expand"
          aria-label={expanded ? 'Close expanded canvas' : 'Expand canvas'}
          aria-pressed={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <Minimize /> : <Maximize />}
        </button>
        <i className="cross tl" />
        <i className="cross tr" />
        <i className="cross bl" />
        <i className="cross br" />
        <div className="tooltray" role="group" aria-label="Paint tools">
          <button
            className={tool === 'mix' ? 'chosen' : ''}
            aria-pressed={tool === 'mix'}
            onClick={() => setTool('mix')}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m3 21 2-7 5-4 4 4-4 5-7 2Zm9-9 3-3 2 1 4-6-1-1-5 5" />
            </svg>
            Spatula<kbd>1</kbd>
          </button>
          <button
            className={tool === 'pour' ? 'chosen' : ''}
            aria-pressed={tool === 'pour'}
            onClick={() => setTool('pour')}
          >
            <Droplet />
            Pour<kbd>2</kbd>
          </button>
        </div>
      </div>
      <div className="surface-foot">
        <span>
          <MousePointer2 size={13} />
          {tool === 'mix' ? 'Drag across the paint to mix' : 'Press and hold to pour paint'}
        </span>
        <span className="mono">{total.toFixed(1)} g</span>
      </div>
    </section>
  )
}
