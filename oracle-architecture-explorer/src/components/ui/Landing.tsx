import { scenarios } from '../../data/scenarios'
import { glossary } from '../../data/glossary'
import { useExplorerStore } from '../../store/useExplorerStore'
import { useProgressStore } from '../../store/useProgressStore'

/** Landing page shown over the slowly rotating architecture. */
export function Landing() {
  const setView = useExplorerStore((s) => s.setView)
  const resetCamera = useExplorerStore((s) => s.resetCamera)
  const started = useProgressStore((s) => Object.keys(s.completed).length + Object.keys(s.quizBest).length > 0)

  return (
    <div className="pointer-events-none absolute inset-0 z-40 flex items-end bg-gradient-to-t from-[#060a18] via-[#060a18]/90 to-[#060a18]/30 md:bg-gradient-to-r md:from-[#060a18]/95 md:via-[#060a18]/70 md:to-transparent md:items-center">
      <div className="pointer-events-auto max-w-xl p-6 md:p-12">
        <p className="mb-3 text-sm font-semibold text-sky-300">For new and future Oracle DBAs</p>
        <h2 className="text-[clamp(32px,5vw,52px)] font-bold leading-[1.05] text-white [text-wrap:balance]">
          See how the Oracle Database really works
        </h2>
        <p className="mt-4 text-base leading-relaxed text-slate-300 md:text-[17px]">
          Rotate the instance, click any part to learn what it does, and watch {scenarios.length} animated scenarios: from a SELECT and a COMMIT to
          checkpoints, log switches and crash recovery. Then test yourself with quizzes.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              setView('explorer')
              resetCamera()
            }}
            className="rounded-lg bg-sky-500 px-6 py-3 text-base font-semibold text-slate-950 shadow-[0_0_30px_rgba(56,189,248,0.35)] transition hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
          >
            {started ? 'Continue learning' : 'Start Learning'}
          </button>
          <button
            type="button"
            onClick={() => setView('learning-path')}
            className="rounded-lg border border-white/20 px-5 py-3 text-base font-medium text-slate-100 transition hover:bg-white/10"
          >
            See the learning path
          </button>
        </div>
        <ul className="mt-8 grid grid-cols-2 gap-x-6 gap-y-2 text-sm text-slate-300">
          <li>▸ {scenarios.length} step-by-step scenarios</li>
          <li>▸ SQL playground</li>
          <li>▸ {scenarios.length * 5} quiz questions</li>
          <li>▸ {glossary.length}-term glossary</li>
        </ul>
      </div>
    </div>
  )
}
