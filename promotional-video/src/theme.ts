import { Easing, interpolate } from 'remotion'

export const WIDTH = 1080
export const HEIGHT = 1920
export const FPS = 30
export const TOTAL = 40 * FPS // exactly 40 seconds = 1200 frames

/** Scene start frames. Scenes overlap a little at each hand-over. */
export const S1 = 0 // brand      0:00–0:04
export const S2 = 4 * FPS // tablet 0:04–0:13
export const S3 = 13 * FPS // phone 0:13–0:22
export const S4 = 22 * FPS // features 0:22–0:32
export const S5 = 32 * FPS // final 0:32–0:40

export const C = {
  white: '#FFFFFF',
  grey: '#F2F4F6',
  blue: '#8CCFF0',
  blueDeep: '#3E9FD3', // the same blue, darker, only where text must stay readable on white
  ink: '#1F2329',
  ink2: '#5B6472',
  line: '#E3E7EC',
}

export const FONT = '"Inter Variable", Inter, system-ui, sans-serif'

/** One easing for the whole film, so every move feels the same. */
export const EASE = Easing.bezier(0.45, 0, 0.15, 1)
export const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1)

/** Value at `frame` from keyframes [[frame, value], ...], eased between each pair. */
export function kf(frame: number, keys: [number, number][], ease = EASE): number {
  const fs = keys.map((k) => k[0])
  const vs = keys.map((k) => k[1])
  return interpolate(frame, fs, vs, { easing: ease, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
}

/** 0 → 1 between two frames. */
export function prog(frame: number, from: number, to: number, ease = EASE): number {
  return kf(frame, [[from, 0], [to, 1]], ease)
}
