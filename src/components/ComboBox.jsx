import { useEffect, useId, useMemo, useRef, useState } from 'react'

// A dropdown you can also type into (30 Nov 2026, owner's request for the Field box).
// Tap or click to see the whole list like a normal picker; type to narrow it down.
// options: [{ value, label, note? }]. allLabel: the "no choice" row (for example "Any field"); leave it out to hide that row.
export default function ComboBox({ options, value, onChange, allLabel, placeholder = 'Type or pick', ariaLabel, className = '', id }) {
  const autoId = useId()
  const listId = `${id || autoId}-list`
  const current = options.find((o) => o.value === value)
  const [text, setText] = useState(current ? current.label : '')
  const [open, setOpen] = useState(false)
  const [typing, setTyping] = useState(false)
  const [active, setActive] = useState(0)
  const inputRef = useRef(null)
  useEffect(() => { setText(current ? current.label : '') }, [value, current?.label]) // eslint-disable-line react-hooks/exhaustive-deps

  // While the person has not typed anything new, show the whole list (picker behaviour).
  const words = typing ? text.trim().toLowerCase().split(/\s+/).filter(Boolean) : []
  const rows = useMemo(() => {
    const hits = words.length ? options.filter((o) => words.every((w) => o.label.toLowerCase().includes(w))) : options
    return allLabel && !words.length ? [{ value: '', label: allLabel }, ...hits] : hits
  }, [options, text, typing, allLabel]) // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (o) => { onChange(o.value); setText(o.value ? o.label : ''); setTyping(false); setOpen(false) }
  const close = () => { setOpen(false); setTyping(false); setText(current ? current.label : '') }
  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, rows.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
    else if (e.key === 'Enter' && open && rows[active]) { e.preventDefault(); pick(rows[active]) }
    else if (e.key === 'Escape') close()
  }

  return (
    <div className={`relative ${className}`}>
      <input
        ref={inputRef} id={id} className="input !pr-10" type="text" role="combobox" aria-label={ariaLabel}
        aria-expanded={open} aria-controls={listId} aria-autocomplete="list" autoComplete="off"
        placeholder={current ? current.label : (allLabel || placeholder)}
        value={text}
        onChange={(e) => { setText(e.target.value); setTyping(true); setActive(0); setOpen(true) }}
        onFocus={(e) => { setOpen(true); e.target.select() }}
        onBlur={() => setTimeout(close, 150)}
        onKeyDown={onKey}
      />
      <button type="button" tabIndex={-1} aria-label="Show the list" className="absolute right-2 top-1/2 -translate-y-1/2 px-2 text-neutral-500"
        onMouseDown={(e) => { e.preventDefault(); if (open) close(); else { setOpen(true); inputRef.current?.focus() } }}>
        ▾
      </button>
      {open && (
        <ul id={listId} role="listbox" className="absolute z-20 left-0 right-0 mt-1 max-h-72 min-w-[14rem] overflow-auto rounded-xl border border-neutral-300 bg-white shadow-lg">
          {rows.map((o, i) => (
            <li key={o.value || '__all'} role="option" aria-selected={o.value === value}
              className={`px-4 py-3 cursor-pointer text-sm flex justify-between gap-3 ${i === active ? 'bg-brand-green-soft' : ''} ${o.value === value ? 'font-semibold' : ''}`}
              onMouseDown={(e) => { e.preventDefault(); pick(o) }}>
              <span>{o.label}</span>{o.note && <span className="text-neutral-500">{o.note}</span>}
            </li>
          ))}
          {rows.length === 0 && <li className="px-4 py-3 text-sm text-neutral-500">Nothing matches. Try fewer letters.</li>}
        </ul>
      )}
    </div>
  )
}
