import type { ReactNode } from 'react'

/** Scrollable page layout used by the non-3D pages. */
export function PageShell({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="scroll-thin min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-6xl px-6 py-8">
        <h2 className="text-3xl font-bold text-white">{title}</h2>
        <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-slate-300">{intro}</p>
        <div className="mt-8">{children}</div>
      </div>
    </div>
  )
}
