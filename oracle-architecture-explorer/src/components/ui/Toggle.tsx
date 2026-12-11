interface Props {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  title?: string
}

/** Small switch used for simulation options. */
export function Toggle({ checked, onChange, label, title }: Props) {
  return (
    <label className="flex cursor-pointer select-none items-center gap-2 text-xs text-slate-300" title={title}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${checked ? 'bg-sky-500' : 'bg-slate-600'}`}
      >
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${checked ? 'left-4.5' : 'left-0.5'}`} />
      </button>
      {label}
    </label>
  )
}
