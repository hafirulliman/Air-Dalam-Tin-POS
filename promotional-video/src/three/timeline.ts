import { Easing } from 'remotion'
import { EASE, kf } from '../theme'

/**
 * Minimal, choreographed motion. 1 unit = 100 mm. Everything is keyframed with
 * the same gentle ease; devices only tilt a little and float slowly. The camera
 * orbits slowly and pushes in gently on interface details.
 */
export type Pose = { p: [number, number, number]; r: [number, number, number]; s: number; v: number }

const OUT = Easing.bezier(0.22, 1, 0.36, 1) // entrances: quick start, long soft landing
const IN = Easing.bezier(0.55, 0, 0.75, 0.2) // exits: slow start
type K = [number, number][]
const tr = (f: number, k: K, e = EASE) => kf(f, k, e)
const float = (f: number, amp: number, period: number, phase: number) => Math.sin((f / 30 / period) * Math.PI * 2 + phase) * amp

// Scene starts (frames, 30 fps)
export const SC = { logo: 0, intro: 120, pos: 270, sales: 510, phone: 690, print: 900, hero: 1050, end: 1200 }

export function camera(f: number) {
  // distance to the target: approach the tablet, push in on details, ease back
  const dist = tr(f, [
    [0, 9], [120, 9], [260, 8.4],
    [300, 8.4], [330, 7.4], [420, 7.4], [446, 7.3], [536, 7.3], [566, 9.2], [680, 9.2],
    [740, 6.4], [880, 6.4], [930, 6.8], [1040, 6.8], [1100, 9.8], [1200, 9.6],
  ])
  const az = tr(f, [
    [0, -0.18], [120, 0.04], [270, -0.08], [510, 0.06], [690, -0.04], [740, 0.12], [900, -0.08], [940, 0.22], [1050, 0.08], [1110, -0.1], [1200, 0.06],
  ])
  const el = tr(f, [[0, 0.06], [270, 0.1], [690, 0.08], [900, 0.12], [940, 0.3], [1040, 0.24], [1100, 0.1], [1200, 0.12]])
  // what the camera looks at: the part of the screen being used
  const tx = tr(f, [
    [0, 0], [300, 0], [330, -0.22], [430, -0.22], [450, 0.02], [534, 0.02], [566, 0], [1200, 0],
  ])
  const ty = tr(f, [
    [0, 0.05], [120, 0.05], [260, 0.18], [330, 0.08], [430, 0.08], [450, 0.12], [534, 0.12], [566, 0.22], [680, 0.22],
    [740, -0.12], [880, -0.12], [940, -0.05], [1040, -0.05], [1100, 0.25], [1200, 0.25],
  ])
  return { dist, az, el, target: [tx, ty, 0] as [number, number, number] }
}

/** The favicon tile: extrudes, catches a light sweep, then rises away. */
export function logo(f: number): Pose & { extrude: number; sweep: number } {
  const extrude = tr(f, [[8, 0.04], [52, 1]], OUT)
  const sweep = tr(f, [[44, 0], [92, 1]])
  if (f < 200) {
    const y = tr(f, [[0, 0.15], [100, 0.15], [150, 3.6]], IN)
    return {
      p: [0, y + float(f, 0.02, 3.5, 0), tr(f, [[100, 0], [150, -1.5]], IN)],
      r: [tr(f, [[0, 0.12], [90, 0.04]]), tr(f, [[0, -0.42], [100, 0.1]], OUT), 0],
      s: 1.5,
      v: f < 150 ? 1 : 0,
      extrude,
      sweep,
    }
  }
  // returns for the hero shot
  const y = tr(f, [[1085, 3.6], [1130, 1.95]], OUT)
  return {
    p: [0, y + float(f, 0.015, 3.5, 1), -0.3],
    r: [0.05, tr(f, [[1085, 0.35], [1140, -0.04]], OUT), 0],
    s: 0.9,
    v: f >= 1085 ? 1 : 0,
    extrude: 1,
    sweep: tr(f, [[1140, 0], [1185, 1]]),
  }
}

export function tablet(f: number): Pose {
  const x = tr(f, [[690, 0], [745, -3.6], [1050, -3.6], [1100, -0.22]], OUT)
  const y = tr(f, [[110, -4.2], [200, 0.18], [1050, 0.18], [1100, -0.05]], OUT) + (f > 690 && f < 1050 ? 0 : 0)
  const z = tr(f, [[690, 0], [745, -1.6], [1050, -1.6], [1100, 0]])
  const ry = tr(f, [[110, -0.32], [230, -0.06], [270, 0], [690, 0], [745, 0.5], [1050, 0.5], [1110, 0.1]], OUT)
  const rx = tr(f, [[110, 0.42], [220, -0.05], [690, -0.05], [745, 0.05], [1050, 0.05], [1110, -0.06]], OUT)
  const v = f >= 110 && (f < 760 || f >= 1040) ? 1 : 0
  return { p: [x, y + float(f, 0.022, 4, 0.5), z], r: [rx, ry, 0], s: 1, v }
}

export function phone(f: number): Pose {
  const x = tr(f, [[686, 2.8], [748, 0], [900, 0], [950, -2.4], [1050, -2.4], [1080, 3], [1128, 0.72]], OUT)
  const y = tr(f, [[686, -0.2], [748, -0.15], [900, -0.15], [1080, -0.42]])
  const z = tr(f, [[686, -0.4], [748, 0], [900, 0], [950, -0.6], [1080, 0.6], [1128, 1.1]])
  const ry = tr(f, [[686, -0.55], [748, -0.12], [880, 0.1], [950, 0.6], [1080, -0.6], [1135, -0.28]], OUT)
  const rx = tr(f, [[686, 0.1], [748, 0.02], [1128, 0.02]])
  const rz = tr(f, [[686, -0.06], [748, 0], [1200, 0]])
  const v = (f >= 686 && f < 960) || f >= 1078 ? 1 : 0
  return { p: [x, y + float(f, 0.02, 3.6, 2), z], r: [rx, ry, rz], s: 1, v }
}

export function printer(f: number) {
  const x = tr(f, [[905, 3.4], [960, 0.05], [1045, 0.05], [1090, 3.6]], OUT)
  const ry = tr(f, [[905, -0.9], [965, -0.3], [1040, -0.18], [1090, -0.8]], OUT)
  const led = kf(f, [[960, 0], [968, 1]])
  const paper = kf(f, [[972, 0], [1036, 1]], Easing.bezier(0.3, 0, 0.6, 1))
  return {
    p: [x, -0.95 + float(f, 0.012, 3, 0.3), 0] as [number, number, number],
    r: [0.38, ry, 0] as [number, number, number],
    s: 1.25,
    led,
    paper,
    v: f > 900 && f < 1095,
  }
}

export function lights(f: number) {
  return {
    key: tr(f, [[0, 1.6], [1200, 1.6]]),
    rim: tr(f, [[0, 0], [30, 1], [1200, 1]]),
  }
}
