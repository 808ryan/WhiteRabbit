import { useState } from 'react'
import { formatDate } from '../lib/time'
import { newTaskId, dateLabel, type Task, type TaskList } from './model'
import { Check, DuePicker, ListPicker, Star } from './TaskControls'
import { Icon } from './TaskIcon'

function EditableTitle({ value, label, save }: { value: string; label: string; save: (text: string) => void }) {
  const [text, setText] = useState(value)
  const props = {
    'aria-label': label,
    value: text,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const next = event.target.value.replace(/[\r\n]+/g, ' ')
      setText(next)
      if (next.trim()) save(next.trim())
    },
    onBlur: () => setText(value),
    onKeyDown: (event: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
        event.preventDefault()
        event.currentTarget.blur()
      }
    },
  }
  return label === 'Task title' ? <textarea {...props} rows={2} /> : <input {...props} />
}

export function TaskDetails({ task, lists, today, update, toggle, remove, close, saving }: {
  task: Task; lists: TaskList[]; today: string; update: (changes: Partial<Task>) => void
  toggle: () => void; remove: () => void; close: () => void; saving: boolean
}) {
  const [stepTitle, setStepTitle] = useState('')
  const { steps } = task
  return (
    <aside className="task-details" aria-label="Task details">
      <header>
        <h3>Task details</h3>
        <button className="task-icon" aria-label="Close task details" title="Close (Esc)" onClick={close}>
          <Icon name="close" />
        </button>
      </header>
      <div className="task-detail-body">
        <div className="task-title-edit">
          <Check task={task} toggle={toggle} />
          <EditableTitle value={task.title} label="Task title" save={title => update({ title })} />
          <Star value={task.starred} onChange={starred => update({ starred })} title="selected task" />
        </div>
        <div className="task-detail-fields">
          <ListPicker fieldLabel="List" label="Task list" lists={lists} value={task.listId}
            onChange={listId => update({ listId })} />
          <DuePicker fieldLabel="Due" today={today} label="Task due date" value={task.dueDate}
            onChange={dueDate => update({ dueDate })} />
        </div>
        <section className="task-steps">
          <h4>Checklist {steps.length > 0 && <span>{steps.filter(s => s.done).length} / {steps.length}</span>}</h4>
          {steps.map((step, index) => (
            <div className="task-step" key={step.id}>
              <input type="checkbox" aria-label={step.title} checked={step.done}
                onChange={() => update({ steps: steps.map(s => s.id === step.id ? { ...s, done: !s.done } : s) })} />
              <EditableTitle value={step.title} label={`Step ${index + 1}`}
                save={title => update({ steps: steps.map(s => s.id === step.id ? { ...s, title } : s) })} />
              <button className="task-icon" aria-label={`Remove step ${step.title}`}
                onClick={() => update({ steps: steps.filter(s => s.id !== step.id) })}>
                <Icon name="close" size={15} />
              </button>
            </div>
          ))}
          <form onSubmit={event => {
            event.preventDefault()
            if (!stepTitle.trim()) return
            update({ steps: [...steps, { id: newTaskId(), title: stepTitle.trim(), done: false }] })
            setStepTitle('')
          }}>
            <Icon name="add" size={16} />
            <input placeholder="Add a step" aria-label="Add a step" value={stepTitle}
              onChange={event => setStepTitle(event.target.value)} />
            {stepTitle.trim() && <button type="submit" className="task-icon" aria-label="Save step"><Icon name="check" /></button>}
          </form>
        </section>
        <label className="task-notes">Notes
          <textarea aria-label="Notes" placeholder="Add notes…" value={task.notes}
            onChange={event => update({ notes: event.target.value })} />
        </label>
      </div>
      <footer>
        <span>{saving ? 'Saving…' : task.completedAt !== null
          ? `Completed · ${dateLabel(formatDate(new Date(task.completedAt)), today)}`
          : `Created · ${dateLabel(formatDate(new Date(task.createdAt)), today)}`}</span>
        <button className="task-icon" title="Delete task" aria-label="Delete task" onClick={remove}>
          <Icon name="delete" />
        </button>
      </footer>
    </aside>
  )
}
