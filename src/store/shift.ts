/**
 * The current shift (Open Shift / Close Shift).
 *
 * One shift is open at a time for real sales, and one for training mode.
 * The open shift is read from the database, kept up to date by Realtime
 * (a shift opened on the tablet shows on the owner's phone straight away)
 * and remembered on this device so the POS still knows about it when the
 * internet drops. Opening and closing a shift always needs the internet:
 * the database records it and calculates the report.
 */
import { useEffect, useSyncExternalStore } from 'react'
import type { Shift, ShiftReport } from '@/types'
import * as api from '@/data/api'
import { errorMessage, isNetworkError } from '@/lib/supabase'
import { useTrainingMode } from './mode'

export interface ShiftState {
  status: 'idle' | 'loading' | 'ready' | 'error'
  shift: Shift | null
  /** Shown from this device's memory because the server could not be reached */
  fromCache: boolean
  error?: string
  /** The database has no shifts table yet (setup SQL not run) */
  missingSetup?: boolean
}

type Mode = 'real' | 'sample'
const CACHE_KEY = 'adt.shift.v1'
const IDLE: ShiftState = { status: 'idle', shift: null, fromCache: false }

let state: Record<Mode, ShiftState> = { real: IDLE, sample: IDLE }
const listeners = new Set<() => void>()

const modeOf = (sample: boolean): Mode => (sample ? 'sample' : 'real')

function readCache(): Partial<Record<Mode, Shift | null>> {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}')
  } catch {
    return {}
  }
}

function set(mode: Mode, next: ShiftState) {
  state = { ...state, [mode]: next }
  listeners.forEach((l) => l())
  if (next.status === 'ready' && !next.fromCache) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ ...readCache(), [mode]: next.shift }))
    } catch {
      /* storage full — not critical */
    }
  }
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function getShiftState(sample: boolean): ShiftState {
  return state[modeOf(sample)]
}

/** The shift for the mode this device is in (real or training) */
export function useCurrentShift(): ShiftState & { sample: boolean } {
  const sample = useTrainingMode()
  const s = useSyncExternalStore(subscribe, () => state[modeOf(sample)])
  useEffect(() => {
    if (s.status === 'idle') void loadShift(sample)
  }, [s.status, sample])
  return { ...s, sample }
}

export async function loadShift(sample: boolean): Promise<void> {
  const mode = modeOf(sample)
  const current = state[mode]
  if (current.status === 'idle') set(mode, { ...current, status: 'loading' })
  try {
    const shift = await api.fetchOpenShift(sample)
    set(mode, { status: 'ready', shift, fromCache: false })
  } catch (e) {
    const code = (e as { code?: string })?.code
    if (code === 'PGRST205' || code === '42P01') {
      set(mode, {
        status: 'error',
        shift: null,
        fromCache: false,
        missingSetup: true,
        error: 'Shifts are not set up in the database yet. Run supabase/migrations/20261214000001_shifts.sql in the Supabase SQL Editor.',
      })
      return
    }
    const cached = readCache()[mode]
    if (isNetworkError(e) && cached !== undefined) {
      set(mode, { status: 'ready', shift: cached, fromCache: true })
      return
    }
    set(mode, { status: current.shift ? 'ready' : 'error', shift: current.shift, fromCache: current.fromCache, error: errorMessage(e) })
  }
}

/** Reload every mode that has been looked at (after reconnecting) */
export function reloadShifts() {
  for (const mode of ['real', 'sample'] as const) {
    if (state[mode].status !== 'idle') void loadShift(mode === 'sample')
  }
}

export async function openShift(openingCash: number, sample: boolean): Promise<Shift> {
  await api.rpcOpenShift(openingCash, sample)
  await loadShift(sample)
  const shift = state[modeOf(sample)].shift
  if (!shift) throw new Error('The shift was opened but could not be loaded. Check the connection and try again.')
  return shift
}

export async function closeShift(shift: Shift, countedCash: number | undefined, note: string): Promise<ShiftReport> {
  const report = await api.rpcCloseShift(shift.id, countedCash, note)
  set(modeOf(shift.isSample), { status: 'ready', shift: null, fromCache: false })
  return report
}

/** Called by Realtime when a shift is opened or closed on any device */
export function applyRemoteShift(shift: Shift) {
  const mode = modeOf(shift.isSample)
  const current = state[mode]
  if (shift.status === 'open') set(mode, { status: 'ready', shift, fromCache: false })
  else if (current.shift?.id === shift.id) set(mode, { status: 'ready', shift: null, fromCache: false })
}

export function resetShifts() {
  state = { real: IDLE, sample: IDLE }
  listeners.forEach((l) => l())
}
