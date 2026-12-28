import { useEffect, useRef, useState } from 'react'
import { newTaskId, colors, views, type TaskList } from './model'
import { Icon } from './TaskIcon'

export function ListDialog({ list, lists, save, remove, close }: {
  list: TaskList | null; lists: TaskList[]; save: (list: TaskList) => void
  remove: (id: string) => void; close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const palette = Object.keys(colors) as TaskList['color'][]
  const [name, setName] = useState(list?.name ?? '')
  const [color, setColor] = useState(list?.color ?? palette[lists.length % palette.length])
  const [deleting, setDeleting] = useState(false)
  const taken = [...Object.values(views), ...lists.filter(l => l.id !== list?.id).map(l => l.name)]
    .some(other => other.toLocaleLowerCase() === name.trim().toLocaleLowerCase())
  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  return (
    <dialog ref={dialog} className="task-dialog" onCancel={close} aria-labelledby="list-dialog-title">
      {deleting && list ? (
        <>
          <h3 id="list-dialog-title">Delete “{list.name}”?</h3>
          <p>All tasks in this list will move to Inbox. Completed tasks will stay completed.</p>
          <footer>
            <button type="button" onClick={() => setDeleting(false)}>Cancel</button>
            <button type="button" className="task-danger" onClick={() => remove(list.id)}>Delete list</button>
          </footer>
        </>
      ) : (
        <form onSubmit={event => {
          event.preventDefault()
          if (name.trim() && !taken) save({ id: list?.id ?? newTaskId(), name: name.trim(), color })
        }}>
          <h3 id="list-dialog-title">{list ? 'Edit list' : 'New list'}</h3>
          <input aria-label="List name" placeholder="List name" autoFocus maxLength={80} value={name}
            onChange={event => setName(event.target.value)} />
          {taken && <p role="alert">That name is already in use.</p>}
          <div role="group" aria-label="List color" className="task-palette">
            {palette.map(key => (
              <button type="button" key={key} title={key} aria-label={key} aria-pressed={color === key}
                style={{ backgroundColor: colors[key] }} onClick={() => setColor(key)}>
                {color === key && <Icon name="check" size={16} />}
              </button>
            ))}
          </div>
          <footer>
            {list && <button className="task-danger" type="button" onClick={() => setDeleting(true)}>Delete list</button>}
            <button type="button" onClick={close}>Cancel</button>
            <button type="submit" className="task-primary" disabled={!name.trim() || taken}>
              {list ? 'Save' : 'Create list'}
            </button>
          </footer>
        </form>
      )}
    </dialog>
  )
}
