import { useMemo, useState } from 'react'
import { componentById } from '../../data/components'
import { glossary, type GlossaryTerm } from '../../data/glossary'
import { optionsUsedBy, scenarios } from '../../data/scenarios'
import { useExplorerStore } from '../../store/useExplorerStore'
import { PageShell } from './PageShell'

const CATEGORIES: GlossaryTerm['category'][] = ['Memory', 'Process', 'File', 'Network', 'Recovery', 'Concept']
const CAT_COLOR: Record<GlossaryTerm['category'], string> = {
  Memory: '#4f9dff',
  Process: '#ff9a3c',
  File: '#35d07f',
  Network: '#b07cff',
  Recovery: '#fbbf24',
  Concept: '#94a3b8',
}

/** Open the explorer focused on a component (switching on Shared Server first if needed). */
function showInExplorer(componentId: string) {
  const store = useExplorerStore.getState()
  const c = componentById[componentId]
  if (c?.visibleWhen) {
    const key = c.visibleWhen
    const sc = scenarios.find((s) => optionsUsedBy(s).includes(key))
    if (sc) store.openScenario(sc.id, { options: { [key]: true } })
  } else {
    store.setView('explorer')
  }
  // Let the 3D view mount before flying the camera.
  window.setTimeout(() => useExplorerStore.getState().select(componentId), 350)
}

/** Searchable glossary of Oracle terms. */
export function GlossaryPage() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<GlossaryTerm['category'] | 'All'>('All')

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    return glossary
      .filter((t) => category === 'All' || t.category === category)
      .filter((t) => !q || [t.term, t.definition, ...(t.aka ?? [])].some((x) => x.toLowerCase().includes(q)))
      .sort((a, b) => a.term.localeCompare(b.term))
  }, [query, category])

  return (
    <PageShell title="Glossary" intro={`${glossary.length} Oracle terms explained in plain language. Search, filter by category, and jump to the part in 3D.`}>
      <div className="sticky top-0 z-10 -mx-2 mb-6 flex flex-wrap items-center gap-3 bg-[#0a1024]/95 px-2 py-3 backdrop-blur">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search terms, e.g. redo, SCN, listener…"
          aria-label="Search the glossary"
          className="h-10 min-w-64 flex-1 rounded-md border border-white/15 bg-black/40 px-3 text-base text-slate-100 outline-none placeholder:text-slate-500 focus:border-sky-400"
        />
        <div className="flex flex-wrap gap-1.5">
          {(['All', ...CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              aria-pressed={category === cat}
              className={`rounded-full border px-3 py-1 text-xs transition ${
                category === cat ? 'border-sky-400 bg-sky-500/25 text-sky-100' : 'border-white/15 text-slate-300 hover:bg-white/10'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {results.length === 0 ? (
        <p className="rounded-lg border border-dashed border-white/15 p-6 text-center text-slate-400">No term matches "{query}". Try a shorter word.</p>
      ) : (
        <dl className="grid gap-3 md:grid-cols-2">
          {results.map((t) => (
            <div key={t.term} className="rounded-lg border border-white/10 bg-[#0d1530]/80 p-4">
              <dt className="flex items-start justify-between gap-2">
                <span className="text-base font-semibold text-white">{t.term}</span>
                <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase" style={{ color: CAT_COLOR[t.category], background: `${CAT_COLOR[t.category]}1f` }}>
                  {t.category}
                </span>
              </dt>
              {t.aka && <div className="mt-0.5 text-xs text-slate-500">Also: {t.aka.join(', ')}</div>}
              <dd className="mt-1.5 text-sm leading-relaxed text-slate-300">{t.definition}</dd>
              {t.componentId && componentById[t.componentId] && (
                <button
                  type="button"
                  onClick={() => showInExplorer(t.componentId!)}
                  className="mt-2 rounded border border-sky-400/40 px-2 py-0.5 text-[11px] text-sky-200 hover:bg-sky-400/15"
                >
                  Show in 3D →
                </button>
              )}
            </div>
          ))}
        </dl>
      )}
    </PageShell>
  )
}
