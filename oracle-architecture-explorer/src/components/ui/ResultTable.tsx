import type { ResultTable as ResultTableData } from '../../types'

/** SQL*Plus-style result grid. */
export function ResultTable({ data }: { data: ResultTableData }) {
  return (
    <div className="overflow-hidden rounded-md border border-emerald-400/30 bg-black/40 font-mono text-xs">
      <table className="w-full">
        <thead>
          <tr className="bg-emerald-400/10 text-emerald-300">
            {data.columns.map((c) => (
              <th key={c} className="px-3 py-1.5 text-left font-semibold">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row, i) => (
            <tr key={i} className="border-t border-white/5 text-slate-100">
              {row.map((cell, j) => (
                <td key={j} className="px-3 py-1.5">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="border-t border-white/5 px-3 py-1 text-[10px] text-slate-500">
        {data.rows.length} row{data.rows.length === 1 ? '' : 's'} selected.
      </div>
    </div>
  )
}
