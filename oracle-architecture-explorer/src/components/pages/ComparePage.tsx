import { useExplorerStore } from '../../store/useExplorerStore'
import type { SimulationOptions } from '../../types'
import { PageShell } from './PageShell'

interface Side {
  title: string
  color: string
  summary: string
  watch: { scenarioId: string; options: Partial<SimulationOptions>; label: string }
}

interface Comparison {
  id: string
  title: string
  left: Side
  right: Side
  rows: { aspect: string; left: string; right: string }[]
  takeaway: string
}

const COMPARISONS: Comparison[] = [
  {
    id: 'parse',
    title: 'Soft parse vs hard parse',
    left: {
      title: 'Soft parse',
      color: '#35d07f',
      summary: 'A shareable cursor for the exact same SQL text is found in the library cache and its plan is reused.',
      watch: { scenarioId: 'select-query', options: { softParse: true }, label: 'Watch a soft parse' },
    },
    right: {
      title: 'Hard parse',
      color: '#ff9a3c',
      summary: 'No shareable cursor exists, so the optimizer builds a new execution plan and stores it in the library cache.',
      watch: { scenarioId: 'select-query', options: { softParse: false }, label: 'Watch a hard parse' },
    },
    rows: [
      { aspect: 'Library cache lookup', left: 'SQL_ID found, cursor shareable', right: 'Not found (or not shareable)' },
      { aspect: 'Optimizer runs?', left: 'No, plan reused', right: 'Yes, compares access paths with statistics' },
      { aspect: 'Cost', left: 'Cheap: little CPU, few latches', right: 'Expensive: CPU, shared pool latches and mutexes, new memory' },
      { aspect: 'Typical cause', left: 'Same SQL with bind variables (WHERE empno = :id)', right: 'Literals in SQL (WHERE empno = 7839), first execution, invalidated cursor' },
      { aspect: 'At scale', left: 'Scales to thousands of executions per second', right: 'Shared pool contention, ORA-04031, high CPU' },
      { aspect: 'How to see it', left: 'parse count (total) rises in V$SYSSTAT', right: 'parse count (hard) rises; "hard parses" in AWR Load Profile' },
      { aspect: 'How to get more of it', left: 'Bind variables, SESSION_CACHED_CURSORS', right: 'Avoid: use binds, or CURSOR_SHARING=FORCE as a stop-gap' },
    ],
    takeaway: 'Bind variables turn thousands of hard parses into soft parses. It is one of the most effective changes an application can make.',
  },
  {
    id: 'server',
    title: 'Dedicated server vs Shared Server',
    left: {
      title: 'Dedicated server',
      color: '#ff9a3c',
      summary: 'Every client connection gets its own server process, started by the listener.',
      watch: { scenarioId: 'connect', options: { sharedServer: false }, label: 'Watch a dedicated connection' },
    },
    right: {
      title: 'Shared Server',
      color: '#ffc07a',
      summary: 'Dispatchers accept many connections; a small pool of shared server processes runs their requests.',
      watch: { scenarioId: 'connect', options: { sharedServer: true }, label: 'Watch a Shared Server connection' },
    },
    rows: [
      { aspect: 'Processes', left: 'One server process per connection', right: 'A few dispatchers + a pool of shared servers (S000...)' },
      { aspect: 'Listener hands the connection to', left: 'A newly spawned server process', right: 'The least-loaded dispatcher (D000...)' },
      { aspect: 'Session memory (UGA)', left: 'In the private PGA', right: 'In the SGA (Large Pool)' },
      { aspect: 'Request path', left: 'Client ↔ server process directly', right: 'Client ↔ dispatcher ↔ request/response queues ↔ shared server' },
      { aspect: 'Scalability', left: 'Limited by PROCESSES and RAM per process', right: 'Many more connections per server' },
      { aspect: 'Best for', left: 'Batch jobs, long queries, DBA work (SYSDBA, RMAN)', right: 'Many mostly-idle OLTP connections with short calls' },
      { aspect: 'Key parameters', left: 'PROCESSES, PGA_AGGREGATE_TARGET', right: 'DISPATCHERS, SHARED_SERVERS, LARGE_POOL_SIZE' },
      { aspect: 'Seen in V$SESSION.SERVER', left: 'DEDICATED', right: 'SHARED (or NONE when idle)' },
    ],
    takeaway: 'Dedicated server is the default and the right choice for most systems; today application connection pools usually solve the "too many connections" problem better than Shared Server.',
  },
]

/** Side-by-side comparisons of commonly confused concepts. */
export function ComparePage() {
  const openScenario = useExplorerStore((s) => s.openScenario)
  return (
    <PageShell
      title="Compare"
      intro="Side-by-side explanations of concepts that new DBAs often mix up. Each side has a button that plays it in the 3D explorer with the right switch already set."
    >
      <div className="space-y-12">
        {COMPARISONS.map((c) => (
          <section key={c.id}>
            <h3 className="mb-4 text-2xl font-semibold text-white">{c.title}</h3>
            <div className="grid gap-4 md:grid-cols-2">
              {[c.left, c.right].map((side) => (
                <div key={side.title} className="rounded-xl border bg-[#0d1530]/80 p-5" style={{ borderColor: `${side.color}55` }}>
                  <h4 className="text-lg font-semibold" style={{ color: side.color }}>
                    {side.title}
                  </h4>
                  <p className="mt-1 text-sm text-slate-300">{side.summary}</p>
                  <button
                    type="button"
                    onClick={() => openScenario(side.watch.scenarioId, { options: side.watch.options, play: true })}
                    className="mt-3 rounded-md border px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-white/10"
                    style={{ borderColor: `${side.color}88` }}
                  >
                    ▶ {side.watch.label}
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-4 overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="bg-white/[0.04] text-left text-xs uppercase tracking-wider text-slate-400">
                    <th className="w-1/5 px-4 py-2.5 font-semibold">Aspect</th>
                    <th className="px-4 py-2.5 font-semibold" style={{ color: c.left.color }}>
                      {c.left.title}
                    </th>
                    <th className="px-4 py-2.5 font-semibold" style={{ color: c.right.color }}>
                      {c.right.title}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {c.rows.map((r) => (
                    <tr key={r.aspect} className="border-t border-white/5 align-top">
                      <td className="px-4 py-2.5 font-medium text-slate-300">{r.aspect}</td>
                      <td className="px-4 py-2.5 text-slate-200">{r.left}</td>
                      <td className="px-4 py-2.5 text-slate-200">{r.right}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 rounded-lg border border-violet-400/30 bg-violet-500/[0.08] p-3 text-sm text-slate-200">
              <b className="text-violet-300">Takeaway: </b>
              {c.takeaway}
            </p>
          </section>
        ))}
      </div>
    </PageShell>
  )
}
