type Point = { x: number; y: number }
type Place = (x: number, y: number, grams: number) => void

// Keep bends between updates. Midpoint samples are equally spaced by arc length,
// so a pointer event at a corner doesn't leave a larger lump there.
function layTrail(points: Point[], length: number, grams: number, place: Place) {
  // Below 0.0002 g a deposit between grid cells can miss every cell.
  // Let very fast strokes break into droplets instead of dividing indefinitely.
  const count = Math.max(1, Math.min(Math.ceil(length / 2), Math.floor(grams / 0.0002)))
  if (count === 1) {
    const end = points[points.length - 1]
    place(end.x, end.y, grams)
    return
  }
  const spacing = length / count
  let distance = spacing / 2
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i]
    const dx = b.x - a.x,
      dy = b.y - a.y
    const segment = Math.hypot(dx, dy)
    while (distance < segment) {
      place(a.x + (dx * distance) / segment, a.y + (dy * distance) / segment, grams / count)
      distance += spacing
    }
    distance -= segment
  }
}

// A dose leaves the tube every 100 ms. While moving, spread the dose in
// flight along the path. Release/cancel drains just the already metered paint.
export class TubeStroke {
  private points: Point[]
  private length = 0
  private placed = 0
  private lastMove = -Infinity
  doses = 0
  constructor(
    start: Point,
    private readonly place: Place,
  ) {
    this.points = [start]
  }
  update(elapsed: number, x: number, y: number) {
    const previous = this.points[this.points.length - 1]
    const step = Math.hypot(x - previous.x, y - previous.y)
    if (step > 0) {
      this.lastMove = elapsed
      this.points.push({ x, y })
      this.length += step
    }
    const due = Math.floor(elapsed / 100) + 1
    const added = Math.max(0, due - this.doses)
    this.doses += added
    // A timer can run just before the next pointer event. Don't stamp a
    // stationary bead into the middle of a moving line.
    if (!this.length && elapsed - this.lastMove <= 100) return added
    const target = this.length > 0 ? elapsed / 1000 : (this.doses - 1) / 10
    const grams = target - this.placed
    // Accumulate a little more paint for a long jump, but never borrow
    // from the next interval or let high speed stall the trail.
    if (grams >= 0.016 && (grams >= 0.08 || grams >= this.length * 0.0007))
      this.flush(Math.min(target, this.doses / 10 - 0.001))
    return added
  }
  finish() {
    this.flush(this.doses / 10)
  }
  private flush(target: number) {
    const grams = target - this.placed
    if (grams < 1e-8) return
    const end = this.points[this.points.length - 1]
    if (this.length > 0) layTrail(this.points, this.length, grams, this.place)
    else {
      // Preserve the footprint of individual stationary drops after a delayed timer.
      for (let remaining = grams; remaining > 1e-8; remaining -= 0.1)
        this.place(end.x, end.y, Math.min(0.1, remaining))
    }
    this.points = [end]
    this.length = 0
    this.placed = target
  }
}
