import { useRef, useState, type ReactNode } from 'react'
import { parseDate } from '../lib/time'
import { colors, dateLabel, dueShortcuts, type Task, type TaskList } from './model'
import { Icon } from './TaskIcon'

export function Star({ value, title, onChange }: {
  value: boolean; title: string; onChange: (value: boolean) => void
}) {
  const label = `${value ? 'Unstar' : 'Star'} ${title}`
  return (
    <button type="button" className="task-icon task-star" aria-label={label} title={label}
      aria-pressed={value} onClick={() => onChange(!value)}>
      <Icon name="starred" size={19} />
    </button>
  )
}

export function Check({ task, toggle }: { task: Task; toggle: () => void }) {
  const done = task.completedAt !== null
  return (
    <button type="button" className="task-check" aria-label={`${done ? 'Reopen' : 'Complete'} ${task.title}`}
      onClick={toggle} title={done ? 'Reopen task' : 'Complete task'} data-checked={done}>
      <span><Icon name="check" size={15} /></span>
    </button>
  )
}

export function Picker({ label, children, options, value, onChange }: {
  label: string; children: ReactNode; options: Record<string, string>; value: string
  onChange: (value: string) => void
}) {
  return (
    <label className="task-picker task-control">
      {children}
      <Icon name="down" size={14} />
      <select aria-label={label} value={value} onChange={event => onChange(event.target.value)}>
        {Object.entries(options).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
  )
}

export function ListLabel({ list }: { list?: TaskList }) {
  return <>
    {list ? <i className="task-dot" style={{ backgroundColor: colors[list.color] }} /> : <Icon name="inbox" size={16} />}
    <span>{list?.name ?? 'Inbox'}</span>
  </>
}

export function ListPicker({ lists, value, label, fieldLabel, onChange }: {
  lists: TaskList[]; value: string | null; label: string; fieldLabel?: string; onChange: (value: string | null) => void
}) {
  return (
    <Picker label={label} value={value ?? ''} onChange={id => onChange(id || null)}
      options={{ '': 'Inbox', ...Object.fromEntries(lists.map(list => [list.id, list.name])) }}>
      {fieldLabel && <span className="task-field-label">{fieldLabel}</span>}
      <ListLabel list={lists.find(list => list.id === value)} />
    </Picker>
  )
}

export function DuePicker({ today, value, label, fieldLabel, onChange }: {
  today: string; value: string | null; label: string; fieldLabel?: string; onChange: (value: string | null) => void
}) {
  const popover = useRef<HTMLDialogElement>(null)
  const [date, setDate] = useState('')
  function choose(next: string | null) {
    onChange(next)
    popover.current?.close()
  }
  return (
    <>
      <button className="task-control task-date" type="button" aria-haspopup="dialog" aria-label={label}
        title={value ?? label} data-dated={!!value} onClick={event => {
          const box = event.currentTarget.getBoundingClientRect()
          const panel = popover.current!
          panel.style.left = `${Math.max(8, Math.min(box.left, window.innerWidth - 266))}px`
          panel.style.top = `${Math.max(8, Math.min(box.bottom + 5, window.innerHeight - 262))}px`
          setDate(value ?? '')
          panel.showModal()
        }}>
        {fieldLabel && <span className="task-field-label">{fieldLabel}</span>}
        <Icon name="upcoming" size={16} />
        <span>{value ? dateLabel(value, today) : fieldLabel ? 'No date' : 'Due date'}</span>
        {fieldLabel && <Icon name="down" size={14} />}
      </button>
      <dialog ref={popover} className="task-dates" aria-label={label}
        onClick={event => {
          if (event.target === event.currentTarget) event.currentTarget.close()
        }}>
        {dueShortcuts(today).map(item => (
          <button key={item.label} type="button" onClick={() => choose(item.date)}>
            {item.label}<span>{parseDate(item.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
          </button>
        ))}
        <div>
          <input aria-label="Choose date" type="date" min="1000-01-01" max="9999-12-31"
            value={date} onChange={event => setDate(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter') {
                event.preventDefault()
                if (date && event.currentTarget.validity.valid) choose(date)
              }
            }} />
          <button type="button" disabled={!date || date < '1000-01-01' || date.length !== 10}
            onClick={() => choose(date)}>Set</button>
        </div>
        <button type="button" onClick={() => choose(null)}>No date</button>
      </dialog>
    </>
  )
}
