/**
 * One Euro filter (Casiez et al.): heavy smoothing when the signal moves slowly,
 * little lag when it moves fast. Values here are screen fractions (0..1).
 */
export class OneEuro {
  private x: number | null = null
  private dx = 0
  private t = 0

  constructor(
    /** Cutoff at rest, Hz. Lower = steadier cursor, more lag. */
    private minCutoff = 1.1,
    /** How fast the cutoff rises with speed. Higher = less lag on quick moves. */
    private beta = 3.5,
    private dCutoff = 1.0,
  ) {}

  reset() {
    this.x = null
    this.dx = 0
  }

  filter(value: number, timeMs: number): number {
    if (this.x === null) {
      this.x = value
      this.t = timeMs
      return value
    }
    const dt = Math.max(1e-3, (timeMs - this.t) / 1000)
    this.t = timeMs
    const alpha = (cutoff: number) => 1 / (1 + 1 / (2 * Math.PI * cutoff * dt))
    this.dx += alpha(this.dCutoff) * ((value - this.x) / dt - this.dx)
    this.x += alpha(this.minCutoff + this.beta * Math.abs(this.dx)) * (value - this.x)
    return this.x
  }
}
