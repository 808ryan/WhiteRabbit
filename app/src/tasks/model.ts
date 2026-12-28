import { formatDate, parseDate, shiftDate } from '../lib/time'

// Some desktop webviews lack randomUUID on their local protocol.
export function newTaskId() {
  return crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)),
    byte => byte.toString(16).padStart(2, '0')).join('')
}

export const colors = {
  Blue: '#4285ef', Violet: '#9270df', Rose: '#e16992', Coral: '#ea705a',
  Amber: '#da901c', Green: '#46a86a', Teal: '#1da39e', Slate: '#778ba7',
}

export type TaskList = { id: string; name: string; color: keyof typeof colors }
export type Step = { id: string; title: string; done: boolean }
export type Task = {
  id: string
  title: string
  listId: string | null
  dueDate: string | null
  starred: boolean
  notes: string
  steps: Step[]
  createdAt: number
  completedAt: number | null
}
export type Workspace = { tasks: Task[]; lists: TaskList[] }
export type Change =
  | { kind: 'saveTask'; task: Task }
  | { kind: 'deleteTask'; id: string }
  | { kind: 'saveList'; list: TaskList }
  | { kind: 'deleteList'; id: string }

export function applyChange(data: Workspace, change: Change): Workspace {
  const { lists, tasks } = data
  switch (change.kind) {
    case 'saveTask': {
      const { task } = change
      return { lists, tasks: tasks.some(t => t.id === task.id)
        ? tasks.map(t => t.id === task.id ? task : t)
        : [task, ...tasks] }
    }
    case 'deleteTask':
      return { lists, tasks: tasks.filter(t => t.id !== change.id) }
    case 'saveList': {
      const { list } = change
      return { tasks, lists: lists.some(l => l.id === list.id)
        ? lists.map(l => l.id === list.id ? list : l)
        : [...lists, list] }
    }
    case 'deleteList':
      return {
        lists: lists.filter(l => l.id !== change.id),
        tasks: tasks.map(t => t.listId === change.id ? { ...t, listId: null } : t),
      }
  }
}

export const views = {
  all: 'All tasks', today: 'Today', upcoming: 'Upcoming', starred: 'Starred', completed: 'Completed',
  inbox: 'Inbox',
}
export const sorts = { due: 'Due date', star: 'Starred first', recent: 'Newest first', title: 'Title' }
export type Sort = keyof typeof sorts

export function inView(task: Task, view: string, today: string) {
  if (task.completedAt !== null) return view === 'completed'
  switch (view) {
    case 'all': return true
    case 'completed': return false
    case 'starred': return task.starred
    case 'today': return !!task.dueDate && task.dueDate <= today
    case 'upcoming': return !!task.dueDate && task.dueDate > today
    case 'inbox': return !task.listId
    default: return task.listId === view
  }
}

export function dueShortcuts(today: string) {
  const weekday = parseDate(today).getDay()
  return [
    { label: 'Today', date: today },
    { label: 'Tomorrow', date: shiftDate(today, 1) },
    weekday === 0
      ? { label: 'In one week', date: shiftDate(today, 7) }
      : { label: 'Next Monday', date: shiftDate(today, 8 - weekday) },
  ]
}

export function dateLabel(date: string, today: string) {
  if (date === today) return 'Today'
  if (date === shiftDate(today, 1)) return 'Tomorrow'
  if (date === shiftDate(today, -1)) return 'Yesterday'
  return parseDate(date).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: date.slice(0, 4) !== today.slice(0, 4) ? 'numeric' : undefined,
  })
}

export function taskGroups({ tasks, lists }: Workspace, view: string, today: string, query: string, sort: Sort) {
  const names = new Map(lists.map(list => [list.id, list.name]))
  const search = query.trim().toLocaleLowerCase()
  const visible = tasks.filter(task => search
    ? [task.title, task.notes, task.listId ? names.get(task.listId) : 'Inbox', ...task.steps.map(step => step.title)]
        .some(text => text?.toLocaleLowerCase().includes(search))
    : inView(task, view, today))
  visible.sort((a, b) => {
    if (a.completedAt !== null || b.completedAt !== null) {
      if (a.completedAt === null) return -1
      if (b.completedAt === null) return 1
      return b.completedAt - a.completedAt
    }
    const star = Number(b.starred) - Number(a.starred)
    if (sort === 'star' && star) return star
    if (sort === 'recent') return b.createdAt - a.createdAt
    if (sort === 'title') return a.title.localeCompare(b.title, undefined, { numeric: true })
    if (!a.dueDate && b.dueDate) return 1
    if (a.dueDate && !b.dueDate) return -1
    return (a.dueDate ?? '').localeCompare(b.dueDate ?? '') || star || b.createdAt - a.createdAt
  })
  const groups = new Map<string, Task[]>()
  for (const task of visible) {
    let group = 'Open'
    if (task.completedAt !== null) {
      group = search ? 'Completed' : dateLabel(formatDate(new Date(task.completedAt)), today)
    } else if (sort === 'due') {
      group = !task.dueDate ? 'No date' : task.dueDate < today ? 'Overdue'
        : task.dueDate === today ? 'Today' : view === 'upcoming' ? dateLabel(task.dueDate, today) : 'Upcoming'
    } else if (sort === 'star') {
      group = task.starred ? 'Starred' : 'Other tasks'
    }
    const items = groups.get(group) ?? []
    items.push(task)
    groups.set(group, items)
  }
  return [...groups]
}
