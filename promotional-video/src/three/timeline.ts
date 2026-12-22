import { Easing } from 'remotion'
import { EASE, kf } from '../theme'

/**
 * Where everything is at frame f. 1 unit = 100 mm. The camera stays the same
 * distance from its target with a fixed lens (no zoom): all motion is the camera
 * orbiting and the objects themselves moving.
 */
export type Pose = { p: [number, number, number]; r: [number, number, number]; s: number; v: number }

const TAU = Math.PI * 2
const OUT = Easing.bezier(0.16, 1, 0.3, 1)
const FALL = Easing.bezier(0.55, 0, 0.9, 0.45) // gravity: slow start, fast end

type K = [number, number][]
/** keyframes per axis */
function track(f: number, k: K, e = EASE) {
  return kf(f, k, e)
}
const float = (f: number, amp: number, period: number, phase: number) => Math.sin((f / 30 / period) * TAU + phase) * amp

// Scene starts (frames)
export const SC = { logo: 0, reveal: 150, dash: 330, cats: 510, print: 720, hero: 900, finale: 1050, end: 1200 }

export const R = 10 // camera distance, constant
export function camera(f: number) {
  const az = track(f, [
    [0, 0.55], [140, -0.12], [170, -0.32], [320, 0.28], [340, 0.16], [500, -0.14], [520, -0.1], [710, 0.12],
    [730, 0.75], [880, 0.12], [910, 0.3], [1040, -0.25], [1060, -0.1], [1200, 0.08],
  ])
  const el = track(f, [
    [0, 0.2], [150, 0.08], [330, 0.12], [510, 0.1], [720, 0.12], [740, 0.34], [880, 0.16], [900, 0.1], [1050, 0.12], [1200, 0.1],
  ])
  const ty = track(f, [[0, 0.2], [150, 0], [730, 0], [760, 0.15], [880, 0.15], [910, 0], [1200, 0]])
  return { az, el, target: [0, ty, 0] as [number, number, number] }
}

export function logo(f: number): Pose {
  // S1: spins in and settles; lifts away for the devices. S6/S7: returns.
  const inY = track(f, [[0, -0.4], [60, 0.25], [130, 0.25], [168, 4.6]], OUT)
  const spin = track(f, [[0, -TAU * 1.25], [115, 0]], OUT)
  const s1 = f < 200
  if (s1) {
    return {
      p: [0, inY + float(f, 0.03, 3, 0), 0],
      r: [track(f, [[0, 0.35], [100, 0.05], [168, -0.7]]), spin, track(f, [[0, -0.2], [100, 0]])],
      s: 1.55,
      v: track(f, [[0, 0], [20, 1]]),
    }
  }
  // hero + finale
  const y = track(f, [[895, -4.2], [945, 0.12], [1040, 0.12], [1070, 1.05]], OUT)
  const z = track(f, [[895, -0.6], [1040, -0.6], [1070, 0]])
  const s = track(f, [[1040, 1.0], [1075, 1.22]])
  const rot = track(f, [[895, -TAU], [960, 0], [1045, 0], [1110, TAU]], EASE)
  return { p: [0, y + float(f, 0.025, 3.2, 1), z], r: [0, rot, 0], s, v: f >= 895 ? 1 : 0 }
}

export function tablet(f: number): Pose {
  const x = track(f, [
    [150, 5.2], [215, 0.12], [330, 0.12], [370, 0], [720, 0], [760, 3.6], [895, 3.6], [940, 0], [1040, 0], [1060, 0], [1200, 0],
  ], OUT)
  const y = (() => {
    if (f < 1045)
      return track(f, [[150, 1.2], [215, 0.95], [330, 0.95], [370, 0.62], [510, 0.62], [540, 0.45], [720, 0.45], [760, 3.8], [895, 3.8], [940, 1.48], [1040, 1.48]], OUT)
    if (f < 1080) return track(f, [[1045, 1.48], [1078, 7]], Easing.bezier(0.5, 0, 0.8, 0.6))
    // fall from above and settle
    return track(f, [[1080, 6.2], [1132, -1.12], [1146, -1.06], [1160, -1.1]], FALL) + (f > 1132 ? 0 : 0)
  })()
  const z = track(f, [[150, -0.8], [330, -0.8], [370, 0.6], [510, 0.6], [540, 0.8], [720, 0.8], [760, -0.5], [895, -0.5], [940, -0.3], [1040, -0.3], [1080, 0.2]])
  const ry = (() => {
    if (f < 900) {
      const cam = camera(f).az
      return track(f, [[150, Math.PI * 1.1], [240, -0.25], [330, -0.18], [370, cam * 0.75], [700, cam * 0.75], [760, 1.6]], OUT) * 1 +
        (f >= 370 && f <= 700 ? 0 : 0)
    }
    if (f < 1045) return track(f, [[900, -1.2], [945, 0], [950, 0], [1035, TAU]], EASE)
    return track(f, [[1080, -2.2], [1140, 0.12]], OUT)
  })()
  const rx = f < 1080 ? track(f, [[150, 0.3], [240, -0.06], [700, -0.06], [760, -0.9], [895, 0.5], [940, -0.04]]) : track(f, [[1080, 1.1], [1138, -0.1], [1160, -0.12]], OUT)
  const rz = f < 1080 ? track(f, [[150, -0.25], [240, 0.04], [330, 0], [720, 0], [760, 0.5], [895, -0.4], [940, 0]]) : track(f, [[1080, 0.8], [1140, 0]], OUT)
  const fl = f < 1132 ? float(f, 0.035, 3.4, 0.5) : float(f, 0.012, 3.4, 0.5)
  return { p: [x, y + fl, z], r: [rx, ry, rz], s: 1, v: 1 }
}

export function phone(f: number): Pose {
  const x = track(f, [
    [150, -4.6], [225, -0.62], [330, -0.62], [370, 0], [510, 0], [545, -0.8], [720, -0.8], [760, -4], [895, -4], [940, 0], [1040, 0], [1080, 0.78],
  ], OUT)
  const y = (() => {
    if (f < 1045)
      return track(f, [[150, -1.3], [225, -0.95], [330, -0.95], [370, -1.42], [510, -1.42], [545, -1.38], [720, -1.38], [760, -4.5], [895, -4.5], [940, -1.52], [1040, -1.52]], OUT)
    if (f < 1080) return track(f, [[1048, -1.52], [1082, 7]], Easing.bezier(0.5, 0, 0.8, 0.6))
    return track(f, [[1088, 6.6], [1142, -1.44], [1156, -1.38], [1170, -1.42]], FALL)
  })()
  const z = track(f, [[150, 0.9], [330, 0.9], [370, 1.3], [510, 1.3], [545, 0.4], [720, 0.4], [895, 0.9], [1040, 0.9], [1080, 1.25]])
  const ry = (() => {
    if (f < 900) {
      const cam = camera(f).az
      return track(f, [[150, -TAU - 0.8], [250, 0.35], [330, 0.3], [370, cam * 0.75], [510, cam * 0.75], [545, 0.42], [720, 0.42], [760, -1.4]], OUT)
    }
    if (f < 1045) return track(f, [[900, 1.2], [945, 0], [950, 0], [1035, TAU]], EASE)
    return track(f, [[1088, 3.4], [1150, -0.32]], OUT)
  })()
  const rx = f < 1088 ? track(f, [[150, -0.2], [250, 0.02], [720, 0.02], [760, 0.8], [895, -0.5], [940, 0]]) : track(f, [[1088, -0.9], [1150, 0]], OUT)
  const rz = f < 1088 ? track(f, [[150, 0.3], [250, -0.05], [330, 0], [545, -0.06], [720, -0.06], [760, -0.6], [895, 0.4], [940, 0]]) : track(f, [[1088, -0.7], [1150, 0.05]], OUT)
  const fl = f < 1142 ? float(f, 0.04, 2.9, 2) : float(f, 0.012, 2.9, 2)
  return { p: [x, y + fl, z], r: [rx, ry, rz], s: 1, v: 1 }
}

export function printer(f: number) {
  const y = track(f, [[718, -5.2], [775, -1.25], [880, -1.25], [915, -5.6]], OUT)
  const ry = track(f, [[718, -1.6], [780, -0.42], [860, -0.2], [915, 0.6]], OUT)
  const rx = track(f, [[718, 0.9], [780, 0.48], [880, 0.42], [915, 0.9]])
  const led = kf(f, [[782, 0], [790, 1]])
  const paper = kf(f, [[796, 0], [868, 1]], Easing.bezier(0.3, 0, 0.6, 1))
  return { p: [0, y + float(f, 0.02, 3, 0.3), 0.6] as [number, number, number], r: [rx, ry, 0] as [number, number, number], s: 1.75, led, paper, v: f > 712 && f < 920 }
}

/** The light gets warmer/brighter with each scene and dims for the finale. */
export function lights(f: number) {
  return {
    key: track(f, [[0, 0.2], [40, 1.8], [150, 2.2], [1040, 2.2], [1060, 1.4], [1120, 2.4]]),
    rim: track(f, [[0, 0], [60, 2.5], [1200, 2.5]]),
    bg: track(f, [[0, 0.35], [60, 1], [1040, 1], [1070, 0.55], [1200, 0.7]]),
  }
}
