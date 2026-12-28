import { describe, expect, it } from 'vitest'
import { applyChange, dueShortcuts, inView, taskGroups, type Task, type Workspace } from '../src/tasks/model'

const today = '2026-12-31'
function make(id: string, fields: Partial<Task> = {}): Task {
  return {
    id, title: id, notes: '', dueDate: null, listId: null, starred: false,
    createdAt: 0, completedAt: null, steps: [], ...fields,
  }
}
const data: Workspace = {
  lists: [{ id: 'a', name: 'Planning', color: 'Teal' }],
  tasks: [
    make('unscheduled'),
    make('next', { dueDate: '2027-01-01', starred: true, listId: 'a' }),
    make('due', { dueDate: today }),
    make('late', { dueDate: '2026-12-22', notes: 'Schedule review' }),
    make('finished', { dueDate: today, starred: true, completedAt: new Date(2026, 11, 31).getTime(),
      listId: 'a', steps: [{ id: '1', title: 'Arrange review', done: true }] }),
  ],
}
const ids = (view: string, query = '') =>
  taskGroups(data, view, today, query, 'due').flatMap(([, tasks]) => tasks.map(t => t.id))

describe('task views', () => {
  it('keeps overdue work visible and rolls future tasks into Today at local midnight', () => {
    expect(ids('all')).toEqual(['late', 'due', 'next', 'unscheduled'])
    expect(ids('today')).toEqual(['late', 'due'])
    expect(ids('upcoming')).toEqual(['next'])
    expect(data.tasks.filter(t => inView(t, 'today', '2027-01-01')).map(t => t.id)).toEqual(['next', 'due', 'late'])
    expect(taskGroups(data, 'upcoming', today, '', 'due')[0][0]).toBe('Tomorrow')
  })

  it('offers distinct shortcuts on Sundays and finds the following Monday across the year boundary', () => {
    expect(dueShortcuts('2026-12-27').map(item => item.date)).toEqual(['2026-12-27', '2026-12-28', '2027-01-03'])
    expect(dueShortcuts('2026-12-28')[2].date).toBe('2027-01-04')
    expect(dueShortcuts(today)[2].date).toBe('2027-01-04')
  })

  it('separates completed history from open lists and stars', () => {
    expect(ids('starred')).toEqual(['next'])
    expect(ids('completed')).toEqual(['finished'])
    expect(ids('inbox')).toEqual(['late', 'due', 'unscheduled'])
    expect(ids('a')).toEqual(['next'])
  })

  it('finds notes, steps and list names across all views, including completed work', () => {
    expect(ids('inbox', '  ReView ')).toEqual(['late', 'finished'])
    expect(ids('today', 'planning')).toEqual(['next', 'finished'])
  })

  it('returns existing tasks to Inbox when a list is deleted without changing history', () => {
    const next = applyChange(data, { kind: 'deleteList', id: 'a' })
    expect(next.lists).toHaveLength(0)
    expect(next.tasks).toEqual(data.tasks.map(task => ({ ...task, listId: null })))
    expect(data.tasks[1].listId).toBe('a')
  })

  it('prioritizes stars on the same day and supports alternative sort orders', () => {
    const workspace = { lists: [], tasks: [
      make('z', { dueDate: today, createdAt: 2 }),
      make('a', { dueDate: today, starred: true }),
      make('b', { createdAt: 1 }),
    ] }
    const order = (sort: Parameters<typeof taskGroups>[4]) =>
      taskGroups(workspace, 'all', today, '', sort).flatMap(([, tasks]) => tasks.map(t => t.id))
    expect(order('due')).toEqual(['a', 'z', 'b'])
    expect(order('recent')).toEqual(['z', 'b', 'a'])
    expect(order('title')).toEqual(['a', 'b', 'z'])
  })
})
