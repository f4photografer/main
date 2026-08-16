/* Ellipse ring math: arc-length lookup tables, tangent angles, foreshortening. */

const TAU = Math.PI * 2;

export interface ArcLUT {
  arcs: Float64Array; // cumulative arc length at each sample angle (0..TAU)
  steps: number;
  total: number; // total circumference
}

/** Walk the ellipse in `steps` angle increments, accumulating chord distance. */
export function buildLUT(rx: number, ry: number, steps = 720): ArcLUT {
  const arcs = new Float64Array(steps + 1);
  let px = rx;
  let py = 0;
  let acc = 0;
  for (let i = 1; i <= steps; i++) {
    const th = (i / steps) * TAU;
    const x = rx * Math.cos(th);
    const y = ry * Math.sin(th);
    acc += Math.hypot(x - px, y - py);
    arcs[i] = acc;
    px = x;
    py = y;
  }
  return { arcs, steps, total: acc };
}

/** Convert a target arc length (0..total) back to a parametric angle via binary search + lerp. */
export function angleAtArc(lut: ArcLUT, s: number): number {
  const { arcs, steps, total } = lut;
  s = ((s % total) + total) % total;
  let lo = 0;
  let hi = steps;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arcs[mid] < s) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.max(1, lo);
  const s0 = arcs[i - 1];
  const s1 = arcs[i];
  const f = s1 > s0 ? (s - s0) / (s1 - s0) : 0;
  return ((i - 1 + f) / steps) * TAU;
}

/** Cumulative arc length at a given parametric angle (linear interp between samples). */
export function arcAtAngle(lut: ArcLUT, th: number): number {
  const { steps } = lut;
  const f = (((th % TAU) + TAU) % TAU) / TAU;
  const i = f * steps;
  const i0 = Math.floor(i);
  const i1 = Math.min(steps, i0 + 1);
  const fr = i - i0;
  return lut.arcs[i0] * (1 - fr) + lut.arcs[i1] * fr;
}

/**
 * True tangent angle of the ellipse at θ, normalized into [-90°, 90°]
 * so cards never render upside-down.
 */
export function tangentDeg(rx: number, ry: number, th: number): number {
  const t = (Math.atan2(ry * Math.cos(th), -rx * Math.sin(th)) * 180) / Math.PI;
  return ((((t + 90) % 180) + 180) % 180) - 90;
}

/** Horizontal foreshortening: full width at top/bottom, near-zero sliver at 3 and 9 o'clock. */
export function foreshorten(th: number): number {
  return Math.max(0.045, Math.abs(Math.sin(th)));
}
