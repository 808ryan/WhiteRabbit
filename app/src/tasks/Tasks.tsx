import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ButtonHTMLAttributes } from 'react'
import { createPortal } from 'react-dom'
import { TaskIllustration } from './TaskIllustration'
import { formatDate, parseDate, shiftDate } from '../lib/time'
import { newTaskId, dateLabel, inView, sorts, taskGroups, views, type Sort, type Task, type TaskList } from './model'
import { useTaskStore } from './useTaskStore'
import { Icon } from './TaskIcon'
import { Check, DuePicker, ListLabel, ListPicker, Picker, Star } from './TaskControls'
import { ListDialog } from './ListDialog'
import { TaskDetails } from './TaskDetails'
import './Tasks.css'

type Notice = { message: string; undo: Task }
const sections = ['all', 'today', 'upcoming', 'starred', 'completed'] as const
const emptyViews: Record<string, [string, string]> = {
  all: ['A clean slate', 'Type a task above and press Enter to get started.'],
  today: ['You’re all caught up', 'Tasks due today and anything overdue will appear here.'],
  upcoming: ['Nothing coming up', 'Tasks with a future due date will appear here.'],
  starred: ['No starred tasks', 'Star a task to keep it close at hand.'],
  completed: ['Nothing completed yet', 'Check off a task and you’ll find it here.'],
  inbox: ['Your inbox is clear', 'Tasks without a list will appear here.'],
}

export function Tasks({ active, today, sidebar, rabbitButton }: {
  active: boolean
  today: string
  sidebar: HTMLElement | null
  rabbitButton: ButtonHTMLAttributes<HTMLButtonElement>
}) {
  const { data, change, error, retry, saving } = useTaskStore(active)
  const [view, setView] = useState('all')
  const [sort, setSort] = useState<Sort>('due')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [listDialog, setListDialog] = useState<TaskList | null | undefined>()
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [title, setTitle] = useState('')
  const [draft, setDraft] = useState<Partial<Pick<Task, 'listId' | 'dueDate' | 'starred'>>>({})
  const search = useRef<HTMLInputElement>(null)
  const composer = useRef<HTMLInputElement>(null)
  const results = useRef<HTMLDivElement>(null)
  const searching = !!query.trim()
  const listsById = useMemo(() => new Map(data?.lists.map(item => [item.id, item])), [data?.lists])
  const counts = useMemo(() => {
    const counts = new Map<string, number>()
    function add(key: string) {
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    for (const task of data?.tasks ?? []) {
      if (task.completedAt !== null) {
        add('completed')
        if (formatDate(new Date(task.completedAt)) === today) add('completedToday')
      } else {
        add('all')
        add(task.listId ?? 'inbox')
        if (task.starred) add('starred')
        if (task.dueDate) add(task.dueDate <= today ? 'today' : 'upcoming')
      }
    }
    return counts
  }, [data?.tasks, today])
  const groups = useMemo(() => data ? taskGroups(data, view, today, query, sort) : [], [data, view, today, query, sort])
  useLayoutEffect(() => {
    const node = menuRef.current
    if (!menu || !node) return
    node.style.left = `${Math.max(4, Math.min(menu.x, window.innerWidth - node.offsetWidth - 4))}px`
    node.style.top = `${Math.max(4, Math.min(menu.y, window.innerHeight - node.offsetHeight - 4))}px`
    node.querySelector('button')?.focus({ preventScroll: true })

    const close = () => setMenu(null)
    const outside = (event: Event) => {
      if (!node.contains(event.target as Node)) close()
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('focusin', outside)
    window.addEventListener('blur', close)
    window.addEventListener('resize', close)
    window.addEventListener('scroll', close, true)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('focusin', outside)
      window.removeEventListener('blur', close)
      window.removeEventListener('resize', close)
      window.removeEventListener('scroll', close, true)
    }
  }, [menu, active])
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 6500)
    return () => window.clearTimeout(timer)
  }, [notice])
  useEffect(() => {
    if (!active || listDialog !== undefined) return
    function keydown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.altKey) return
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'f') {
        event.preventDefault()
        search.current?.focus()
        search.current?.select()
      } else if (!event.metaKey && !event.ctrlKey && event.key === 'n'
        && !(event.target as HTMLElement)?.closest?.('input, textarea, select, [contenteditable]')) {
        event.preventDefault()
        if (composer.current) composer.current.focus()
        else {
          setQuery('')
          setView('all')
          setSelected(null)
          requestAnimationFrame(() => composer.current?.focus())
        }
      } else if (event.key === 'Escape' && !document.querySelector('dialog[open]')) {
        if (menu) {
          setMenu(null)
          document.getElementById(`task-${menu.id}`)?.querySelector<HTMLButtonElement>('.task-open')?.focus({ preventScroll: true })
        } else if (selected) setSelected(null)
        else if (query) setQuery('')
        else if (document.activeElement === composer.current) composer.current?.blur()
      }
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [active, listDialog, selected, query, menu])

  const warning = error && (
    <div className="task-error" role="alert">{error}<button onClick={retry}>Retry</button></div>
  )
  if (!active && !data) return null
  if (!data) return <section className="panel task-loading">{warning || 'Loading tasks…'}</section>
  const { tasks, lists } = data
  const list = listsById.get(view)
  const menuTask = menu && tasks.find(task => task.id === menu.id)
  const detail = tasks.find(task => task.id === selected)
  const heading = searching ? 'Search results' : list?.name ?? views[view as keyof typeof views]
  const count = groups.reduce((total, [, items]) => total + items.length, 0)
  const [emptyTitle, hint] = searching ? ['No matching tasks', 'Try another word or clear your search.']
    : view === 'all' && tasks.length ? ['All done', 'You can find your finished tasks in Completed.']
      : emptyViews[view] ?? ['This list is empty', 'Add a task above to start this list.']
  const defaultDate = view === 'today' ? today : view === 'upcoming' ? shiftDate(today, 1) : null
  const dueDate = draft.dueDate === undefined ? defaultDate : draft.dueDate
  const listId = draft.listId === undefined ? list?.id ?? null : draft.listId
  const starred = draft.starred ?? view === 'starred'
  const completedToday = counts.get('completedToday') ?? 0

  function navigate(id: string) {
    setView(id)
    setSelected(null)
    setQuery('')
    setDraft({})
    results.current?.scrollTo(0, 0)
  }
  function save(task: Task) {
    change({ kind: 'saveTask', task })
  }
  function addTask(event: React.FormEvent) {
    event.preventDefault()
    if (!title.trim()) return
    const task: Task = {
      id: newTaskId(), title: title.trim(), dueDate, listId, starred, steps: [],
      notes: '', createdAt: new Date().getTime(), completedAt: null,
    }
    save(task)
    setTitle('')
    setDraft({})
    if (!inView(task, view, today)) navigate(listId ?? 'all')
    setNotice(null)
    composer.current?.focus()
    requestAnimationFrame(() => document.getElementById(`task-${task.id}`)?.scrollIntoView({ block: 'nearest' }))
  }
  function toggle(task: Task) {
    const done = task.completedAt !== null
    save({ ...task, completedAt: done ? null : new Date().getTime() })
    if (task.id === selected) setSelected(null)
    setNotice({ message: done ? 'Task reopened' : 'Task completed', undo: task })
  }
  function deleteTask(task: Task) {
    change({ kind: 'deleteTask', id: task.id })
    if (task.id === selected) setSelected(null)
    setNotice({ message: 'Task deleted', undo: task })
  }
  function navItem(id: string) {
    const custom = listsById.get(id)
    const key = id as keyof typeof views
    const number = counts.get(id) ?? 0
    const current = !searching && id === view
    return (
      <div className="task-nav-item" data-current={current} key={id}>
        <button onClick={() => navigate(id)} aria-current={current ? 'page' : undefined} title={custom?.name ?? views[key]}>
          {custom ? <ListLabel list={custom} /> : <>
            <Icon name={key} size={19} /><span>{views[key]}</span>
          </>}
          {number > 0 && <small aria-hidden="true">{number}</small>}
        </button>
        {custom && (
          <button className="task-icon" aria-label={`Edit list ${custom.name}`} title="Edit list"
            onClick={() => setListDialog(custom)}><Icon name="more" /></button>
        )}
      </div>
    )
  }

  return (
    <>
      {!active && error && <div className="app-notices">{warning}</div>}
      {active && menuTask && createPortal(
        <div ref={menuRef} className="timeline-context-menu" role="menu" aria-label={`Actions for ${menuTask.title}`}>
          <button type="button" role="menuitem" className="timeline-context-menu-item is-danger"
            onClick={() => {
              setMenu(null)
              deleteTask(menuTask)
            }}>
            <Icon name="delete" size={16} />Delete task
          </button>
        </div>, document.body,
      )}
      {sidebar && createPortal(
        <nav className="task-nav" aria-label="Task views">
          <div className="task-search">
            <Icon name="search" />
            <input ref={search} placeholder="Search tasks" aria-label="Search all tasks" value={query}
              onChange={event => {
                setQuery(event.target.value)
                setSelected(null)
                results.current?.scrollTo(0, 0)
              }} />
            {query ? <button className="task-icon" aria-label="Clear search" onClick={() => setQuery('')}>
              <Icon name="close" size={16} /></button> : <kbd>{/Mac/.test(navigator.platform) ? '⌘F' : 'Ctrl F'}</kbd>}
          </div>
          <div className="task-nav-scroll">
            {sections.map(navItem)}
            <div className="task-lists-heading">
              <h3>Lists</h3>
              <button className="task-icon" aria-label="New list" title="New list" onClick={() => setListDialog(null)}>
                <Icon name="add" size={19} />
              </button>
            </div>
            {navItem('inbox')}
            {lists.map(l => navItem(l.id))}
            {!lists.length && <button className="task-new-list" onClick={() => setListDialog(null)}>
              <Icon name="add" />Create a list
            </button>}
          </div>
          <div className="task-day-tally"><Icon name="completed" />Completed today<strong>{completedToday}</strong></div>
        </nav>, sidebar,
      )}
      <section className={`panel tasks-panel${detail ? ' has-detail' : ''}`} aria-label="Tasks" hidden={!active}>
        <div className="task-main">
          <header className="task-heading">
            <div>
              <h2 className="view-title" title={heading}>{heading}</h2>
              <p className="view-subtitle">{searching ? `${count} ${count === 1 ? 'match' : 'matches'} across all lists`
                : view === 'completed' ? `${count} completed`
                  : parseDate(today).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
            </div>
            {(searching || view !== 'completed') && (
              <Picker label="Sort tasks" value={sort} options={sorts} onChange={id => {
                setSort(id as Sort)
                results.current?.scrollTo(0, 0)
              }}>
                <Icon name="sort" size={17} /><span>{sorts[sort]}</span>
              </Picker>
            )}
          </header>
          {warning}
          {!searching && view !== 'completed' && (
            <form className="task-composer" noValidate onSubmit={addTask}>
              <label>
                <Icon name="add" size={21} />
                <input ref={composer} value={title} onChange={event => setTitle(event.target.value)}
                  aria-label="New task" placeholder="Add a task…" title="New task (N)" />
              </label>
              <div className="task-composer-tools">
                <DuePicker label="New task due date" today={today} value={dueDate}
                  onChange={dueDate => setDraft({ ...draft, dueDate })} />
                <ListPicker label="New task list" lists={lists} value={listId}
                  onChange={listId => setDraft({ ...draft, listId })} />
                <Star title="new task" value={starred} onChange={starred => setDraft({ ...draft, starred })} />
                <button type="submit" className="task-primary" disabled={!title.trim()}>Add</button>
              </div>
            </form>
          )}
          <div className="task-results" ref={results}>
            {!count && (
              <div className="task-empty">
                <button type="button" className="task-empty-rabbit" {...rabbitButton}>
                  <TaskIllustration />
                </button>
                <h3>{emptyTitle}</h3><p>{hint}</p>
                {searching && <button onClick={() => setQuery('')}>Clear search</button>}
              </div>
            )}
            {groups.map(([group, items]) => (
              <section className="task-group" key={group}>
                <h3 data-overdue={group === 'Overdue'}>{group}<span>{items.length}</span></h3>
                <ul>
                  {items.map(task => {
                    const taskList = task.listId ? listsById.get(task.listId) : undefined
                    const done = task.completedAt !== null
                    return (
                      <li key={task.id} id={`task-${task.id}`} className="task-row"
                        data-selected={task.id === selected} data-done={done}
                        onContextMenu={event => {
                          event.preventDefault()
                          const bounds = event.currentTarget.getBoundingClientRect()
                          setMenu({ id: task.id, x: event.clientX || bounds.left + 32, y: event.clientY || bounds.bottom })
                        }}>
                        <Check task={task} toggle={() => toggle(task)} />
                        <button className="task-open" aria-label={`Open ${task.title}`} aria-expanded={task.id === selected}
                          onClick={() => setSelected(task.id === selected ? null : task.id)}>
                          <span className="task-row-summary">
                            <strong>{task.title}</strong>
                            <span className="task-meta">
                              <ListLabel list={taskList} />
                              {task.steps.length > 0 && <span><Icon name="all" size={14} />
                                {task.steps.filter(s => s.done).length}/{task.steps.length}</span>}
                              {task.notes.trim() && <Icon name="notes" size={14} />}
                            </span>
                          </span>
                          {task.dueDate && !done && (
                            <span className="task-when" data-day={task.dueDate < today ? 'late' : task.dueDate === today ? 'today' : ''}
                              title={task.dueDate}><Icon name="upcoming" size={15} />{dateLabel(task.dueDate, today)}</span>
                          )}
                        </button>
                        <Star value={task.starred} title={task.title} onChange={starred => {
                          save({ ...task, starred })
                          if (!starred && view === 'starred' && selected === task.id) setSelected(null)
                        }} />
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))}
          </div>
          {notice && (
            <div className="task-notice" role="status">
              <Icon name="check" />{notice.message}
              <button onClick={() => {
                const previous = notice.undo
                const current = tasks.find(t => t.id === previous.id)
                const restored = current ? { ...current, completedAt: previous.completedAt } : previous
                save({ ...restored, listId: restored.listId && listsById.has(restored.listId) ? restored.listId : null })
                setNotice(null)
              }}>Undo</button>
              <button className="task-icon" aria-label="Dismiss" onClick={() => setNotice(null)}><Icon name="close" size={16} /></button>
            </div>
          )}
        </div>
        {detail && <TaskDetails key={detail.id} task={detail} lists={lists} today={today} saving={saving}
          update={changes => save({ ...detail, ...changes })} toggle={() => toggle(detail)}
          close={() => setSelected(null)} remove={() => deleteTask(detail)} />}
        {active && listDialog !== undefined && <ListDialog list={listDialog} lists={lists}
          close={() => setListDialog(undefined)} save={item => {
            change({ kind: 'saveList', list: item })
            if (!listDialog) navigate(item.id)
            setListDialog(undefined)
          }} remove={id => {
            change({ kind: 'deleteList', id })
            if (view === id) navigate('inbox')
            else if (draft.listId === id) setDraft({ ...draft, listId: null })
            setListDialog(undefined)
          }} />}
      </section>
    </>
  )
}
