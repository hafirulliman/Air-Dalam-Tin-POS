import { Easing } from 'remotion'
import { kf } from '../theme'

/**
 * Minimal, choreographed motion. 1 unit = 100 mm.
 * The camera never zooms: it stays at one distance and only orbits a little.
 * Every move between scenes eases in and out (IO).
 */
export type Pose = { p: [number, number, number]; r: [number, number, number]; s: number; v: number }

export const IO = Easing.bezier(0.65, 0, 0.35, 1) // symmetric ease-in-out for every transition
type K = [number, number][]
const tr = (f: number, k: K) => kf(f, k, IO)
const float = (f: number, amp: number, period: number, phase: number) => Math.sin((f / 30 / period) * Math.PI * 2 + phase) * amp

export const SC = { logo: 0, intro: 120, pos: 270, sales: 510, phone: 690, print: 900, hero: 1050, end: 1200 }
export const DIST = 10.4

// ---- the tablet-to-phone morph: one 360° turn, eased in and out ----
const SPIN_A = 690
const SPIN_B = 780
const T_RY = -0.34 // the tablet's resting three-quarter angle
const P_RY = -0.16
/** Extra turn (0..2π) during the morph. */
const spin = (f: number) => kf(f, [[SPIN_A, 0], [SPIN_B, Math.PI * 2]], IO)
/** The swap happens when the device is edge-on to the camera, so it cannot be seen. */
const SWAP_ANGLE = (Math.PI * 3) / 2 - T_RY
const swapped = (f: number) => f >= SPIN_A && spin(f) >= SWAP_ANGLE
const PHONE_S = 1.55
const PHONE_S0 = (1.687 / 1.476) * 1.0 // phone height = tablet height at the swap

export function camera(f: number) {
  const az = tr(f, [
    [0, -0.1], [120, 0.06], [270, 0.0], [510, 0.05], [690, -0.02], [800, 0.06], [900, 0.0], [960, 0.14], [1050, 0.06], [1200, -0.04],
  ])
  const el = tr(f, [[0, 0.05], [270, 0.1], [690, 0.1], [800, 0.06], [900, 0.06], [960, 0.24], [1040, 0.24], [1100, 0.1], [1200, 0.1]])
  const ty = tr(f, [[0, 0.05], [130, 0.05], [220, 0.18], [690, 0.18], [780, -0.1], [900, -0.1], [960, -0.15], [1040, -0.15], [1100, 0.2], [1200, 0.2]])
  return { dist: DIST, az, el, target: [0, ty, 0] as [number, number, number] }
}

/** The favicon tile: extrudes, catches a light sweep, then rises away; returns for the end. */
export function logo(f: number): Pose & { extrude: number; sweep: number } {
  const extrude = tr(f, [[8, 0.04], [56, 1]])
  const sweep = kf(f, [[48, 0], [96, 1]])
  if (f < 200) {
    const y = tr(f, [[0, 0.05], [104, 0.05], [160, 3.9]])
    return {
      p: [0, y + float(f, 0.02, 3.5, 0), 0],
      r: [tr(f, [[0, 0.14], [90, 0.04]]), tr(f, [[0, -0.42], [100, 0.08], [160, 0.3]]), 0],
      s: 1.25,
      v: f < 160 ? 1 : 0,
      extrude,
      sweep,
    }
  }
  const y = tr(f, [[1070, 4.2], [1128, 1.95]])
  return {
    p: [0, y + float(f, 0.012, 3.5, 1), 0],
    r: [0.05, tr(f, [[1070, 0.4], [1135, -0.04]]), 0],
    s: 0.68,
    v: f >= 1070 ? 1 : 0,
    extrude: 1,
    sweep: kf(f, [[1135, 0], [1180, 1]]),
  }
}

export function tablet(f: number): Pose {
  if (f >= 1000) {
    // hero: glides in from the left, smaller, centred with the phone
    const x = tr(f, [[1040, -4.6], [1105, -0.4]])
    return {
      p: [x, -0.28 + float(f, 0.015, 4, 0.5), 0],
      r: [tr(f, [[1040, 0.1], [1110, -0.14]]), tr(f, [[1040, 0.8], [1115, 0.3]]), 0],
      s: 0.88,
      v: f >= 1040 ? 1 : 0,
    }
  }
  // enters from below, rests at a three-quarter angle so its depth shows
  const y = tr(f, [[112, -4.4], [214, 0.18], [SPIN_A, 0.18], [SPIN_B, -0.15]])
  const rx = tr(f, [[112, 0.5], [224, -0.17], [SPIN_A, -0.17], [SPIN_B, 0.0]])
  const sway = tr(f, [[224, T_RY], [300, T_RY], [420, T_RY + 0.06], [520, T_RY - 0.02], [640, T_RY + 0.04], [SPIN_A, T_RY]])
  const ry = f < 224 ? tr(f, [[112, -0.75], [224, T_RY]]) : sway + spin(f)
  return {
    p: [0, y + float(f, 0.02, 4, 0.5), 0],
    r: [rx, ry, 0],
    s: 1,
    v: f >= 112 && !swapped(f) ? 1 : 0,
  }
}

export function phone(f: number): Pose {
  if (f >= 1000) {
    const x = tr(f, [[1066, 4.4], [1128, 0.8]])
    return {
      p: [x, -0.58 + float(f, 0.015, 3.6, 2), 0.85],
      r: [0.02, tr(f, [[1066, -0.8], [1136, -0.3]]), 0],
      s: 0.88,
      v: f >= 1066 ? 1 : 0,
    }
  }
  // born from the tablet's turn, then the monitoring scene; leaves to the left
  const a = spin(f)
  const grow = Math.min(1, Math.max(0, (a - SWAP_ANGLE) / (Math.PI * 2 - SWAP_ANGLE)))
  const s = f < SPIN_B ? PHONE_S0 + (PHONE_S - PHONE_S0) * grow : PHONE_S
  const y = tr(f, [[SPIN_A, 0.18], [SPIN_B, -0.15]])
  const ry = f < SPIN_B ? T_RY + a - Math.PI * 2 + (P_RY - T_RY) * grow : tr(f, [[SPIN_B, P_RY], [830, -0.06], [880, -0.2], [960, 0.5]])
  const x = tr(f, [[902, 0], [962, -4.4]])
  return {
    p: [x, y + float(f, 0.02, 3.6, 2), 0],
    r: [tr(f, [[SPIN_A, -0.1], [SPIN_B, 0.02]]), ry, 0],
    s,
    v: swapped(f) && f < 962 ? 1 : 0,
  }
}

export function printer(f: number) {
  const x = tr(f, [[906, 4.6], [966, 0.05], [1040, 0.05], [1096, -4.6]])
  const ry = tr(f, [[906, -1.0], [970, -0.32], [1036, -0.2], [1096, 0.6]])
  const led = kf(f, [[966, 0], [974, 1]])
  const paper = kf(f, [[976, 0], [1038, 1]], Easing.bezier(0.3, 0, 0.6, 1))
  return {
    p: [x, -0.75 + float(f, 0.012, 3, 0.3), 0] as [number, number, number],
    r: [0.34, ry, 0] as [number, number, number],
    s: 1.95,
    led,
    paper,
    v: f > 902 && f < 1098,
  }
}

export function lights(f: number) {
  return { key: 1.6, rim: kf(f, [[0, 0], [30, 1]]) }
}
