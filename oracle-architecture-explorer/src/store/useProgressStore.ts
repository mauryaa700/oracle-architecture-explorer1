import { create } from 'zustand'

/**
 * Learner progress, saved in this browser (localStorage). If storage is not
 * available (private mode, sandboxed frames) everything still works, it just
 * isn't remembered.
 */
const STORAGE_KEY = 'oracle-explorer-progress-v1'

export interface ProgressData {
  /** Scenario ids the learner has played to the last step. */
  completed: Record<string, true>
  /** Best quiz score per scenario (0-5). */
  quizBest: Record<string, number>
}

function load(): ProgressData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ProgressData>
      return { completed: parsed.completed ?? {}, quizBest: parsed.quizBest ?? {} }
    }
  } catch {
    /* storage unavailable */
  }
  return { completed: {}, quizBest: {} }
}

function save(data: ProgressData) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    /* storage unavailable */
  }
}

interface ProgressState extends ProgressData {
  markCompleted: (scenarioId: string) => void
  recordQuiz: (scenarioId: string, score: number) => void
  resetProgress: () => void
}

export const useProgressStore = create<ProgressState>((set, get) => ({
  ...load(),
  markCompleted: (scenarioId) => {
    if (get().completed[scenarioId]) return
    const completed = { ...get().completed, [scenarioId]: true as const }
    set({ completed })
    save({ completed, quizBest: get().quizBest })
  },
  recordQuiz: (scenarioId, score) => {
    const best = Math.max(score, get().quizBest[scenarioId] ?? 0)
    const quizBest = { ...get().quizBest, [scenarioId]: best }
    set({ quizBest })
    save({ completed: get().completed, quizBest })
  },
  resetProgress: () => {
    set({ completed: {}, quizBest: {} })
    save({ completed: {}, quizBest: {} })
  },
}))
