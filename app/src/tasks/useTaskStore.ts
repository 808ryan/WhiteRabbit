import { useEffect, useRef, useState } from 'react'
import { tasksApply, tasksLoad } from '../lib/api'
import { applyChange, type Change, type Workspace } from './model'

export function useTaskStore(active: boolean) {
  const [data, setData] = useState<Workspace | null>(null)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const queue = useRef<Change[]>([])
  const writing = useRef(false)

  useEffect(() => {
    if (!active || data) return
    let cancelled = false
    tasksLoad().then(result => {
      if (!cancelled) {
        setData(result)
        setError('')
      }
    }).catch(() => {
      if (!cancelled) setError('Couldn’t load tasks. Try again to open your lists.')
    })
    return () => { cancelled = true }
  }, [active, data, loadAttempt])

  // Keep edits responsive, but never let a slow write overtake a newer one.
  // A failed write stays at the head of the queue until the user retries.
  async function flush() {
    if (writing.current) return
    writing.current = true
    setSaving(true)
    try {
      while (queue.current.length) {
        await tasksApply(queue.current[0])
        queue.current.shift()
      }
    } catch {
      setError('Changes aren’t saved. Retry before closing WhiteRabbit.')
    } finally {
      writing.current = false
      setSaving(false)
    }
  }

  function change(next: Change) {
    setData(previous => previous && applyChange(previous, next))
    const last = queue.current.at(-1)
    if (queue.current.length > 1 && next.kind === 'saveTask' && last?.kind === 'saveTask'
      && next.task.id === last.task.id) {
      queue.current.pop()
    }
    queue.current.push(next)
    if (!error) void flush()
  }

  function retry() {
    setError('')
    if (data) void flush()
    else setLoadAttempt(attempt => attempt + 1)
  }

  return { data, change, error, retry, saving }
}
