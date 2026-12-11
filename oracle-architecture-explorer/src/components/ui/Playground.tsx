import { useState } from 'react'
import { scenarioById } from '../../data/scenarios'
import { classifySql, PLAYGROUND_EXAMPLES, type ParseResult } from '../../lib/sqlParser'
import { useExplorerStore } from '../../store/useExplorerStore'

/** SQL Playground: type a statement, we detect its type and play the matching scenario. */
export function Playground() {
  const [sql, setSql] = useState('')
  const [result, setResult] = useState<ParseResult | null>(null)
  const [open, setOpen] = useState(true)

  const run = (text: string) => {
    const r = classifySql(text)
    setResult(r)
    if (r.kind === 'ok') useExplorerStore.getState().openScenario(r.scenarioId, { sql: r.sql, play: true })
  }

  return (
    <div className="rounded-lg border border-emerald-400/25 bg-emerald-500/[0.06]">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between px-4 py-2.5 text-left"
        aria-expanded={open}
      >
        <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">SQL Playground</span>
        <span className="text-xs text-slate-400">{open ? 'Hide' : 'Show'}</span>
      </button>
      {open && (
        <form
          className="space-y-2.5 px-4 pb-4"
          onSubmit={(e) => {
            e.preventDefault()
            run(sql)
          }}
        >
          <p className="text-xs text-slate-400">Type a statement and watch Oracle run it.</p>
          <div className="flex items-stretch gap-2 rounded-md border border-white/10 bg-black/50 focus-within:border-emerald-400/60">
            <span className="pl-3 pt-2 font-mono text-xs text-slate-500">SQL&gt;</span>
            <textarea
              value={sql}
              onChange={(e) => setSql(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  run(sql)
                }
              }}
              rows={2}
              spellCheck={false}
              placeholder="UPDATE emp SET sal = 6000 WHERE empno = 7839;"
              aria-label="SQL statement"
              className="min-w-0 flex-1 resize-none bg-transparent py-2 pr-2 font-mono text-[13px] text-sky-100 outline-none placeholder:text-slate-600"
            />
          </div>
          <div className="flex items-center gap-2">
            <button type="submit" className="rounded-md bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400">
              Run ▶
            </button>
            <span className="text-[11px] text-slate-500">Enter to run · Shift+Enter for a new line</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PLAYGROUND_EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => {
                  setSql(ex)
                  run(ex)
                }}
                className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-slate-300 hover:bg-white/15"
              >
                {ex.split(' ')[0].replace(';', '')}
              </button>
            ))}
          </div>
          {result && <ResultMessage result={result} />}
        </form>
      )}
    </div>
  )
}

function ResultMessage({ result }: { result: ParseResult }) {
  if (result.kind === 'empty') return <p className="text-xs text-amber-300">Type a SQL statement first.</p>
  if (result.kind === 'unsupported') {
    return (
      <div className="rounded-md border border-amber-400/30 bg-amber-400/10 p-2.5 text-xs leading-relaxed text-amber-100">
        {result.statementType && <b className="text-amber-300">{result.statementType}: </b>}
        {result.message}
      </div>
    )
  }
  return (
    <div className="space-y-1 rounded-md border border-emerald-400/30 bg-emerald-400/10 p-2.5 text-xs text-emerald-100">
      <div>
        Detected <b className="text-emerald-300">{result.statementType}</b>: playing "{scenarioById[result.scenarioId].title}".
      </div>
      {result.tip && <div className="text-amber-200">⚠ {result.tip}</div>}
      <div className="text-slate-400">The animation uses the EMP example data; your statement follows the same path.</div>
    </div>
  )
}
