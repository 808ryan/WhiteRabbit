// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from '../src/App'
import * as api from '../src/lib/api'
import { buildDefaultReportingState } from '../src/lib/reporting'
import { buildDefaultSummaryLayoutState } from '../src/lib/summaryLayout'
import type { ActiveTimer, Engagement, TimelineEntry, TimelineWeekView } from '../src/lib/types'

vi.mock('../src/lib/api', async (importOriginal) => {
  const original = await importOriginal<typeof api>()
  return Object.fromEntries(Object.entries(original).map(([name, value]) => [
    name,
    name === 'AppCommandError' || name === 'isAppCommandError' ? value : vi.fn(),
  ]))
})
vi.mock('../src/lib/runtime', () => ({ isAppRuntime: () => true, isTauriRuntime: () => false }))

function entry(date: string, index = 0): TimelineEntry {
  return {
    id: `${date}-${index}`, date, startMinute: 480 + index * 60, endMinute: 540 + index * 60,
    durationMinutes: 60, description: `${date} activity ${index}`, userSubmissionText: '',
    source: 'manual', confidence: 1, engagementId: null, activityId: null,
    engagementCode: null, engagementName: null, engagementType: null,
    activityCode: null, activityName: null, usedActivityFallback: false,
    usedTemporalFallback: false, durationDefaulted: false, fallbackSummary: null,
    sourceMessageEntryIndex: null, sourceMessageEntryCount: null,
    modelUsed: null, modelUsedLabel: null, transcriptionModelUsed: null,
    transcriptionModelUsedLabel: null, warningFlags: [], createdAt: 0, updatedAt: 0,
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => { resolve = done })
  return { promise, resolve }
}

let root: Root
let container: HTMLDivElement

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 8, 19, 23, 59, 30))
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  HTMLElement.prototype.scrollTo = vi.fn()
  vi.mocked(api.engagementList).mockResolvedValue([])
  vi.mocked(api.timerGetActive).mockResolvedValue(null)
  vi.mocked(api.quickAddSuggestions).mockResolvedValue({ suggestions: [] })
  vi.mocked(api.summaryLayoutStateGet).mockResolvedValue(buildDefaultSummaryLayoutState())
  vi.mocked(api.reportingStateGet).mockResolvedValue(buildDefaultReportingState())
  vi.mocked(api.settingsGetStatus).mockResolvedValue({
    hasOpenAiKey: false, storageHealth: 'ok', keySource: 'none', statusLevel: 'ok', lastError: null,
    selectedOpenAiModel: 'gpt-6.1-sol-low', availableOpenAiModels: [
      { id: 'gpt-6.1-sol-low', label: 'GPT-6.1 Sol — Low', group: 'GPT-6.1 Sol' },
      { id: 'gpt-6.1-terra-medium', label: 'GPT-6.1 Terra — Medium', group: 'GPT-6.1 Terra' },
      { id: 'gpt-6-luna-none', label: 'GPT-6 Luna — No reasoning', group: 'GPT-6 Luna' },
      { id: 'gpt-6-astra-low', label: 'GPT-6 Astra — Low', group: 'GPT-6 Astra' },
    ],
    selectedCalendarBulkModel: 'gpt-6.1-terra-medium', selectedTranscriptionModel: 'gpt-transcribe',
    availableTranscriptionModels: [{ id: 'gpt-transcribe', label: 'GPT-Transcribe' }], timelineExcludeUncategorizedFromDailyTotals: false,
    timelineShowUncategorizedDailyTotal: false, timelineIncludeExternalInTotals: true,
    timelineIncludeInternalInTotals: true, timelineSeparateEngagementTypeTotals: false,
    timelineWeekStartDay: 'saturday', calendarBulkIgnoredKeywords: [],
    calendarBulkIgnoreAllDayEvents: true, showDiagnosticsTab: false,
    quickAddPreferences: {
      engagementOrder: [], hiddenEngagementIds: [], activityOrder: {}, hiddenActivityIds: [],
    },
  })
  vi.mocked(api.timelineMonthSummary).mockResolvedValue([])
  vi.mocked(api.timelineListForDate).mockImplementation(async ({ date }) => (
    Array.from({ length: date === '2026-09-19' ? 8 : 2 }, (_, index) => entry(date, index))
  ))
  vi.mocked(api.timelineListForWeekView).mockImplementation(async ({ date }) => ({
    weekStartDate: date, weekEndDate: date, days: [{ date }], entries: [entry(date)],
  }))
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root?.unmount())
  container?.remove()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.resetAllMocks()
  vi.unstubAllGlobals()
})

async function render() {
  await act(async () => root.render(<App />))
}

async function selectDay(day: number) {
  const button = [...container.querySelectorAll<HTMLButtonElement>('.mini-calendar-day')]
    .find((candidate) => candidate.classList.contains('current-month') && candidate.textContent === `${day}`)
  expect(button).toBeDefined()
  await act(async () => button!.click())
}

function selectedDay() {
  return container.querySelector('.mini-calendar-day.is-selected')?.textContent
}

function blockCount() {
  return container.querySelectorAll('.timeline-grid[aria-label="Timeline entries"] .timeline-block').length
}

describe('model settings', () => {
  it('offers current models for both workloads and saves the selected preset', async () => {
    await render()
    const settings = [...container.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find((item) => item.textContent === 'Settings')!
    expect(settings).toBeDefined()
    await act(async () => settings.click())
    const interpretation = container.querySelector<HTMLSelectElement>('#settings-openai-model')!
    const calendar = container.querySelector<HTMLSelectElement>('#settings-calendar-bulk-model')!
    const speech = container.querySelector<HTMLSelectElement>('#settings-transcription-model')!
    for (const select of [interpretation, calendar]) {
      expect([...select.querySelectorAll('optgroup')].map((group) => group.label)).toEqual(['GPT-6.1 Sol', 'GPT-6.1 Terra', 'GPT-6 Luna', 'GPT-6 Astra'])
      expect(select.textContent).not.toMatch(/GPT-5\./)
    }
    expect(interpretation.value).toBe('gpt-6.1-sol-low')
    expect(calendar.value).toBe('gpt-6.1-terra-medium')
    expect([...speech.options].map((option) => option.value)).toEqual(['gpt-transcribe'])
    await act(async () => {
      interpretation.value = 'gpt-6-luna-none'
      interpretation.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await act(async () => interpretation.closest('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(api.settingsSetOpenAiModel).toHaveBeenCalledWith('gpt-6-luna-none')
  })
})

describe('timeline activity search', () => {
  it.each(['click', 'submit'])('creates an uncategorized block from a search with no matches via %s', async (method) => {
    const engagement: Engagement = {
      id: 'engagement-1', name: 'Client', code: null, client: null,
      engagementType: 'external', colorHex: null, tags: [], describeWhenToUse: null,
      isActive: true, createdAt: 0, updatedAt: 0,
      activities: [{
        id: 'activity-1', engagementId: 'engagement-1', name: 'Audit', code: null,
        colorHex: null, tags: [], describeWhenToUse: null, isActive: true,
        createdAt: 0, updatedAt: 0,
      }],
    }
    vi.mocked(api.engagementList).mockResolvedValue([engagement])
    vi.mocked(api.timelineCreateEntry).mockResolvedValue({ id: 'created-entry' })
    await render()
    const canvas = container.querySelector('.timeline-grid[aria-label="Timeline entries"] .timeline-canvas')!
    await act(async () => canvas.dispatchEvent(new MouseEvent('dblclick', {
      bubbles: true, clientX: 100, clientY: 300,
    })))
    const dialog = document.querySelector('[aria-label="Create timeline entry"]')!
    expect(dialog).not.toBeNull()
    const input = dialog.querySelector('input')!
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    const search = async (value: string) => {
      await act(async () => {
        setValue.call(input, value)
        input.dispatchEvent(new Event('input', { bubbles: true }))
      })
    }

    expect(dialog.textContent).toContain('Audit')
    expect(dialog.querySelector('[aria-label="Create Uncategorized"]')).toBeNull()
    await search('a query with no matching activity')
    expect(dialog.textContent).not.toContain('No matching activities')
    const fallback = dialog.querySelector<HTMLButtonElement>('[aria-label="Create Uncategorized"]')!
    expect(fallback).not.toBeNull()
    await act(async () => input.focus())
    expect(input.getAttribute('aria-activedescendant')).toBe(fallback.id)

    await search('Audit')
    expect(dialog.textContent).toContain('Audit')
    expect(dialog.querySelector('[aria-label="Create Uncategorized"]')).toBeNull()
    await search('a query with no matching activity')
    await act(async () => {
      if (method === 'click') {
        dialog.querySelector<HTMLButtonElement>('[aria-label="Create Uncategorized"]')!.click()
      } else {
        dialog.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
      }
    })
    expect(api.timelineCreateEntry).toHaveBeenCalledOnce()
    expect(api.timelineCreateEntry).toHaveBeenCalledWith({
      date: '2026-09-19', startMinute: expect.any(Number), endMinute: expect.any(Number),
      engagementId: null, activityId: null, description: '',
    })
    const saved = vi.mocked(api.timelineCreateEntry).mock.calls[0][0]
    expect(saved.endMinute - saved.startMinute).toBe(30)
    expect(document.querySelector('[aria-label="Create timeline entry"]')).toBeNull()
  })
})

async function changeInput(input: HTMLInputElement, value: string) {
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  await act(async () => {
    setValue.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

async function openCreateSearch() {
  const canvas = container.querySelector('.timeline-grid[aria-label="Timeline entries"] .timeline-canvas')!
  await act(async () => canvas.dispatchEvent(new MouseEvent('dblclick', {
    bubbles: true, clientX: 100, clientY: 300,
  })))
  return document.querySelector<HTMLElement>('[aria-label="Create timeline entry"]')!
}

function adHocEntry(activityCode: string | null = null): TimelineEntry {
  return {
    ...entry('2026-09-19'),
    adHoc: { engagementCode: 'E-1234', activityCode },
    engagementCode: 'E-1234', activityCode, engagementType: 'external', description: '',
  }
}

function mockAdHocPersistence(initial: TimelineEntry[] = []) {
  let saved = initial
  vi.mocked(api.timelineListForDate).mockImplementation(async ({ date }) => saved.filter((item) => item.date === date))
  vi.mocked(api.timelineListForWeekView).mockImplementation(async ({ date }) => ({
    weekStartDate: date, weekEndDate: date, days: [{ date }], entries: saved,
  }))
  vi.mocked(api.timelineCreateEntry).mockImplementation(async (input) => {
    const created = {
      ...adHocEntry(), ...input, id: 'created-ad-hoc',
      engagementCode: input.adHoc?.engagementCode ?? null,
      activityCode: input.adHoc?.activityCode ?? null,
      durationMinutes: input.endMinute - input.startMinute,
      description: input.description ?? '', engagementId: null, activityId: null,
    }
    saved = [...saved, created]
    return { id: created.id }
  })
  vi.mocked(api.timelineUpdateEntry).mockImplementation(async (input) => {
    saved = saved.map((item) => item.id === input.id ? {
      ...item, ...input,
      engagementCode: input.adHoc?.engagementCode ?? null,
      activityCode: input.adHoc?.activityCode ?? null,
      engagementType: input.adHoc?.engagementCode.startsWith('E-') ? 'external' : 'internal',
      durationMinutes: input.endMinute - input.startMinute,
    } : item)
  })
  return () => saved
}

async function selectView(label: string) {
  const tab = [...container.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
    .find((button) => button.textContent === label)!
  await act(async () => tab.click())
}

describe('appearance', () => {
  function handRotations() {
    return [...container.querySelectorAll<SVGPathElement>('.rabbit-mark .clock-hand')]
      .map(hand => hand.style.transform)
  }

  afterEach(() => {
    window.localStorage.removeItem('whiterabbit.theme')
    delete document.documentElement.dataset.theme
  })

  it('shares the saved theme across tabs, both rabbits and the Interface switch', async () => {
    vi.mocked(api.tasksLoad).mockResolvedValue({ lists: [], tasks: [] })
    await render()
    const rabbit = () => container.querySelector<HTMLButtonElement>('button.rabbit-mark')!
    expect(document.documentElement.dataset.theme).toBe('light')
    await act(async () => rabbit().click())
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(rabbit().title).toBe('Switch to light mode')

    await act(async () => root.unmount())
    root = createRoot(container)
    await render()
    await selectView('Settings')
    const mode = container.querySelector<HTMLInputElement>('#settings-dark-mode')!
    expect(mode.checked).toBe(true)
    await act(async () => mode.click())
    expect(rabbit().getAttribute('aria-pressed')).toBe('false')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(api.settingsSetInterfacePreferences).not.toHaveBeenCalled()

    await selectView('Tasks')
    const input = container.querySelector<HTMLInputElement>('[aria-label="New task"]')!
    await changeInput(input, 'Unfinished draft')
    await act(async () => container.querySelector<HTMLButtonElement>('.task-empty-rabbit')!.click())
    expect(rabbit().getAttribute('aria-pressed')).toBe('true')
    expect(input.value).toBe('Unfinished draft')
    expect(api.tasksApply).not.toHaveBeenCalled()
  })

  it('spins the two hands clockwise from either rabbit and keeps the clock still on tab changes', async () => {
    vi.mocked(api.tasksLoad).mockResolvedValue({ lists: [], tasks: [] })
    await render()
    expect(handRotations()).toEqual(['rotate(0turn)', 'rotate(0turn)'])
    await act(async () => container.querySelector<HTMLButtonElement>('.rabbit-mark')!.click())
    expect(handRotations()).toEqual(['rotate(1turn)', 'rotate(2turn)'])
    await selectView('Tasks')
    expect(handRotations()).toEqual(['rotate(1turn)', 'rotate(2turn)'])
    await act(async () => container.querySelector<HTMLButtonElement>('.task-empty-rabbit')!.click())
    expect(handRotations()).toEqual(['rotate(2turn)', 'rotate(4turn)'])
  })

  it('syncs appearance changes from another window without animating them', async () => {
    await render()
    const rabbit = container.querySelector<HTMLButtonElement>('button.rabbit-mark')!
    window.localStorage.setItem('whiterabbit.theme', 'dark')
    await act(async () => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'whiterabbit.theme', newValue: 'dark' }))
    })
    expect(rabbit.getAttribute('aria-pressed')).toBe('true')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(handRotations()).toEqual(['rotate(0turn)', 'rotate(0turn)'])
  })

  it('respects reduced motion and still works when preferences cannot be stored', async () => {
    await render()
    const rabbit = container.querySelector<HTMLButtonElement>('button.rabbit-mark')!
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Unavailable') })
    await act(async () => rabbit.click())
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(handRotations()).toEqual(['rotate(0turn)', 'rotate(0turn)'])
  })
})

describe('timeline editor engagement choices', () => {
  function engagement(id: string, isActive = true): Engagement {
    return {
      id, name: `${id} engagement`, code: `EXAMPLE-${id}`, client: null,
      engagementType: 'external', colorHex: null, tags: [], describeWhenToUse: null,
      isActive, createdAt: 0, updatedAt: 0,
      activities: [{
        id: `${id}-activity`, engagementId: id, name: 'Example activity', code: 'A01',
        colorHex: null, tags: [], describeWhenToUse: null, isActive: true,
        createdAt: 0, updatedAt: 0,
      }],
    }
  }

  function selectableEngagementIds(select: HTMLSelectElement) {
    return [...select.options].filter((option) => !option.disabled && !option.hidden)
      .map((option) => option.value)
  }

  it.each(['Timeline', 'Week'])('excludes inactive engagements when editing an existing block in %s', async (view) => {
    vi.mocked(api.engagementList).mockResolvedValue([
      engagement('active'), engagement('inactive', false), engagement('other-active'),
    ])
    await render()
    if (view === 'Week') await selectView(view)
    await act(async () => container.querySelector<HTMLButtonElement>('.timeline-block')!.click())
    const select = container.querySelector<HTMLSelectElement>('.timeline-editor select')!
    expect(selectableEngagementIds(select)).toEqual(['', 'active', 'other-active'])
    expect(select.querySelector('[value="inactive"]')).toBeNull()
  })

  it('preserves an archived assignment when editing a description, without offering it as a choice', async () => {
    const archived = engagement('archived', false)
    vi.mocked(api.engagementList).mockResolvedValue([archived, engagement('active')])
    const historicalEntry = {
      ...entry('2026-09-19'), engagementId: archived.id, activityId: archived.activities[0].id,
      engagementName: archived.name, engagementCode: archived.code, engagementType: archived.engagementType,
      activityName: archived.activities[0].name, activityCode: archived.activities[0].code,
    }
    vi.mocked(api.timelineListForDate).mockResolvedValue([historicalEntry])
    vi.mocked(api.timelineUpdateEntry).mockResolvedValue(undefined)
    await render()
    await act(async () => container.querySelector<HTMLButtonElement>('.timeline-block')!.click())
    const select = container.querySelector<HTMLSelectElement>('.timeline-editor select')!
    expect(select.value).toBe('archived')
    expect(select.selectedOptions[0].textContent).toContain('(inactive)')
    expect(select.selectedOptions[0].disabled).toBe(true)
    expect(select.selectedOptions[0].hidden).toBe(true)
    expect(selectableEngagementIds(select)).toEqual(['', 'active'])
    expect(api.timelineUpdateEntry).not.toHaveBeenCalled()

    const description = container.querySelector<HTMLTextAreaElement>('[aria-label="Entry description"]')!
    const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
    await act(async () => {
      setValue.call(description, 'Updated historical note')
      description.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () => { await vi.advanceTimersByTimeAsync(700) })
    expect(api.timelineUpdateEntry).toHaveBeenCalledWith(expect.objectContaining({
      id: historicalEntry.id, engagementId: archived.id,
      activityId: archived.activities[0].id, description: 'Updated historical note',
    }))

    await act(async () => {
      select.value = 'active'
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(select.value).toBe('active')
    expect(select.querySelector('[value="archived"]')).toBeNull()
  })

  it.each([true, false])('offers only active engagements for a live timer with an active current assignment: %s', async (isActive) => {
    const current = engagement('current', isActive)
    vi.mocked(api.engagementList).mockResolvedValue([
      current, engagement('other-inactive', false), engagement('other-active'),
    ])
    const timer: ActiveTimer = {
      engagementId: current.id, activityId: current.activities[0].id,
      engagementCode: current.code, engagementName: current.name, engagementColorHex: null,
      activityCode: current.activities[0].code, activityName: current.activities[0].name,
      activityColorHex: null, startDate: '2026-09-19', startMinute: 480,
      startedAt: new Date(2026, 8, 19, 8).getTime(), description: 'Example timer',
    }
    vi.mocked(api.timerGetActive).mockResolvedValue(timer)
    await render()
    await act(async () => container.querySelector<HTMLButtonElement>('.active-timer-preview')!.click())
    const select = container.querySelector<HTMLSelectElement>('.live-timer-editor select')!
    expect(select.value).toBe(current.id)
    expect(selectableEngagementIds(select)).toEqual(isActive ? ['current', 'other-active'] : ['other-active'])
    expect(select.querySelector('[value="other-inactive"]')).toBeNull()
    if (!isActive) {
      expect(select.selectedOptions[0].disabled).toBe(true)
      expect(select.selectedOptions[0].hidden).toBe(true)
    }
    expect(api.timerUpdateActive).not.toHaveBeenCalled()
  })
})

describe('ad hoc timeline entries', () => {
  it.each(['click', 'submit'])('inserts an entry via %s, saves without an activity, and focuses the text field', async (method) => {
    const saved = mockAdHocPersistence()
    await render()
    const dialog = await openCreateSearch()
    await changeInput(dialog.querySelector('input')!, ' e-1234 ')
    const insert = dialog.querySelector<HTMLButtonElement>('[aria-label="Insert E-1234"]')!
    expect(insert).not.toBeNull()
    expect(dialog.querySelector('[aria-label="Create Uncategorized"]')).toBeNull()
    expect(dialog.querySelector('input')!.getAttribute('aria-activedescendant')).toBe(insert.id)
    await act(async () => {
      if (method === 'click') insert.click()
      else dialog.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })
    await act(async () => { await vi.advanceTimersByTimeAsync(20) })
    expect(api.timelineCreateEntry).toHaveBeenCalledOnce()
    expect(saved()[0].adHoc).toEqual({ engagementCode: 'E-1234', activityCode: null })
    expect(api.engagementUpsert).not.toHaveBeenCalled()
    expect(api.activityUpsert).not.toHaveBeenCalled()
    expect(document.querySelector('[aria-label="Create timeline entry"]')).toBeNull()
    const editor = container.querySelector('.timeline-editor')!
    expect(editor.querySelector('select')).toBeNull()
    expect(editor.querySelector<HTMLInputElement>('[aria-label="Engagement code"]')!.value).toBe('E-1234')
    const activity = editor.querySelector<HTMLInputElement>('[aria-label="Activity code"]')!
    expect(activity.placeholder).toBe('Activity Code (e.g. 0124)')
    expect(activity.getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Activity code')
    expect(editor.textContent).toContain('Activity code missing')
    expect(container.querySelector('.timeline-block.missing-activity.selected')).not.toBeNull()
    const live = editor.querySelector<HTMLButtonElement>('.timeline-editor-live-button')!
    expect(live.disabled).toBe(true)
    expect(live.parentElement!.title).toContain('Live timers require saved engagement and activity codes')
  })

  it.each(['E-', 'I-', 'A-', 'random text', 'B-1234', 'E-1234 notes'])('keeps Uncategorized for non-code query %s', async (query) => {
    mockAdHocPersistence()
    await render()
    const dialog = await openCreateSearch()
    await changeInput(dialog.querySelector('input')!, query)
    expect(dialog.querySelector('[aria-label^="Insert "]')).toBeNull()
    expect(dialog.querySelector('[aria-label="Create Uncategorized"]')).not.toBeNull()
  })

  it.each(['I-1234', 'A-343412'])('offers the ad hoc result for %s', async (query) => {
    mockAdHocPersistence()
    await render()
    const dialog = await openCreateSearch()
    await changeInput(dialog.querySelector('input')!, query)
    expect(dialog.querySelector(`[aria-label="Insert ${query}"]`)).not.toBeNull()
  })

  it.each([true, false])('does not offer Insert for a saved engagement with available activities: %s', async (withActivity) => {
    const engagement: Engagement = {
      id: 'saved-engagement', name: 'Client', code: 'E-1234', client: null,
      engagementType: 'external', colorHex: null, tags: [], describeWhenToUse: null,
      isActive: withActivity, createdAt: 0, updatedAt: 0,
      activities: withActivity ? [{
        id: 'saved-activity', engagementId: 'saved-engagement', code: '0124', name: 'Audit',
        colorHex: null, tags: [], describeWhenToUse: null, isActive: true, createdAt: 0, updatedAt: 0,
      }] : [],
    }
    vi.mocked(api.engagementList).mockResolvedValue([engagement])
    await render()
    const dialog = await openCreateSearch()
    await changeInput(dialog.querySelector('input')!, ' e-1234 ')
    expect(dialog.querySelector('[aria-label^="Insert "]')).toBeNull()
    if (withActivity) expect(dialog.textContent).toContain('Audit')
  })

  it('autosaves codes as text, clears and restores the warning, and survives reopening and date changes', async () => {
    const saved = mockAdHocPersistence([adHocEntry()])
    await render()
    await act(async () => container.querySelector<HTMLButtonElement>('.timeline-block')!.click())
    const activity = container.querySelector<HTMLInputElement>('[aria-label="Activity code"]')!
    await changeInput(activity, '0124')
    expect(activity.getAttribute('aria-invalid')).toBe('false')
    expect(container.querySelector('.timeline-block.missing-activity')).toBeNull()
    await act(async () => { await vi.advanceTimersByTimeAsync(750) })
    expect(saved()[0].adHoc?.activityCode).toBe('0124')
    const engagement = container.querySelector<HTMLInputElement>('[aria-label="Engagement code"]')!
    await changeInput(engagement, ' a-343412 ')
    await act(async () => { await vi.advanceTimersByTimeAsync(750) })
    expect(saved()[0].adHoc?.engagementCode).toBe('A-343412')
    await act(async () => container.querySelector<HTMLButtonElement>('[aria-label="Close edit entry"]')!.click())
    await selectView('Week')
    expect(container.querySelector('.timeline-block')!.textContent).toContain('A-343412')
    await act(async () => container.querySelector<HTMLButtonElement>('.timeline-block')!.click())
    const reopened = container.querySelector<HTMLInputElement>('[aria-label="Activity code"]')!
    expect(reopened.value).toBe('0124')
    await changeInput(reopened, '  ')
    await act(async () => { await vi.advanceTimersByTimeAsync(750) })
    expect(saved()[0].adHoc?.activityCode).toBeNull()
    expect(container.querySelector('.timeline-block.missing-activity.selected')).not.toBeNull()
    const date = container.querySelector<HTMLInputElement>('.timeline-editor input[type="date"]')!
    await changeInput(date, '2026-09-20')
    await act(async () => { await vi.advanceTimersByTimeAsync(750) })
    expect(saved()[0].date).toBe('2026-09-20')
    expect(saved()[0].adHoc).toEqual({ engagementCode: 'A-343412', activityCode: null })
    expect(api.engagementUpsert).not.toHaveBeenCalled()
  })

  it('preserves the ad hoc codes when dragging a timeline block', async () => {
    const saved = mockAdHocPersistence([adHocEntry('0124')])
    await render()
    const block = container.querySelector<HTMLButtonElement>('.timeline-block')!
    const startY = Number.parseFloat(block.style.top) + 10
    const pointer = (type: string, y: number) => {
      const event = new MouseEvent(type, { bubbles: true, clientX: 100, clientY: y, button: 0 })
      Object.defineProperty(event, 'pointerId', { value: 1 })
      return event
    }
    await act(async () => block.dispatchEvent(pointer('pointerdown', startY)))
    await act(async () => window.dispatchEvent(pointer('pointermove', startY + 30)))
    await act(async () => window.dispatchEvent(pointer('pointerup', startY + 30)))
    expect(api.timelineUpdateEntry).toHaveBeenCalledWith(expect.objectContaining({
      mode: 'drag', startMinute: 510, endMinute: 570,
      adHoc: { engagementCode: 'E-1234', activityCode: '0124' },
    }))
    expect(saved()[0].adHoc).toEqual({ engagementCode: 'E-1234', activityCode: '0124' })
    expect(saved()[0].startMinute).toBe(510)
  })

  it('displays the engagement with blank activity in reporting and includes the hours in totals', async () => {
    mockAdHocPersistence([adHocEntry()])
    const breakdown = { primaryMinutes: 60, externalMinutes: 60, internalMinutes: 0, uncategorizedMinutes: 0 }
    vi.mocked(api.timelineWeeklySummary).mockResolvedValue({
      weekStartDate: '2026-09-19', weekEndDate: '2026-09-25', days: [{ date: '2026-09-19' }],
      rows: [{ isAdHoc: true, isUncategorized: false, engagementId: null, activityId: null,
        engagementCode: 'E-1234', activityCode: null, engagementName: '', activityName: '', clientName: '',
        engagementType: 'external', cells: [{ totalMinutes: 60, notes: [] }], rowTotalMinutes: 60 }],
      dayTotalMinutes: [60], weekTotalMinutes: 60, dayTotalBreakdowns: [breakdown], weekTotalBreakdown: breakdown,
    })
    const reporting = buildDefaultReportingState()
    reporting.displayPresets[0].columns = [
      { kind: 'field', id: 'engagement-code', fieldKey: 'engagementCode' },
      { kind: 'field', id: 'activity-code', fieldKey: 'activityCode' },
      { kind: 'field', id: 'activity', fieldKey: 'activity' },
      { kind: 'dayGroup', id: 'days' }, { kind: 'rowTotal', id: 'total' },
    ]
    vi.mocked(api.reportingStateGet).mockResolvedValue(reporting)
    await render()
    await selectView('Reporting')
    const row = container.querySelector('.reporting-v2-body .reporting-v2-row')!
    expect(row).not.toBeNull()
    expect(row.textContent).toContain('E-1234')
    expect(row.textContent).not.toContain('UNCAT')
    const fields = row.querySelectorAll('.reporting-v2-field-cell')
    expect(fields[1].textContent).toBe('')
    expect(fields[2].textContent).toBe('')
  })
})

describe('timeline lifecycle', () => {
  it('follows today after overnight resume without reinitializing, and preserves yesterday’s entries', async () => {
    await render()
    expect(selectedDay()).toBe('19')
    expect(blockCount()).toBe(8)

    vi.setSystemTime(new Date(2026, 8, 20, 9))
    await act(async () => window.dispatchEvent(new Event('focus')))
    expect(selectedDay()).toBe('20')
    expect(blockCount()).toBe(2)
    expect(api.settingsGetStatus).toHaveBeenCalledTimes(1)
    expect(api.engagementList).toHaveBeenCalledTimes(1)

    await selectDay(19)
    expect(blockCount()).toBe(8)
  })

  it('keeps a historical date and all its blocks selected across midnight', async () => {
    await render()
    await selectDay(18)
    expect(blockCount()).toBe(2)
    await act(async () => { await vi.advanceTimersByTimeAsync(31_000) })
    expect(selectedDay()).toBe('18')
    expect(blockCount()).toBe(2)
    expect(api.timelineListForDate).toHaveBeenLastCalledWith({ date: '2026-09-18' })
    expect(api.settingsGetStatus).toHaveBeenCalledTimes(1)
  })

  it('follows today at midnight even without a focus or visibility event', async () => {
    await render()
    expect(blockCount()).toBe(8)
    await act(async () => { await vi.advanceTimersByTimeAsync(31_000) })
    expect(selectedDay()).toBe('20')
    expect(blockCount()).toBe(2)
    expect(api.settingsGetStatus).toHaveBeenCalledTimes(1)
  })

  it('handles a multi-day, month-boundary resume on visibility change', async () => {
    await render()
    vi.setSystemTime(new Date(2026, 9, 2, 9))
    await act(async () => document.dispatchEvent(new Event('visibilitychange')))
    expect(selectedDay()).toBe('2')
    expect(container.querySelector('.mini-calendar-title')?.textContent).toContain('October')
    expect(api.timelineListForDate).toHaveBeenLastCalledWith({ date: '2026-10-02' })
    expect(api.settingsGetStatus).toHaveBeenCalledTimes(1)
  })

  it('ignores an older day response after navigating to another date', async () => {
    await render()
    const oldRequest = deferred<TimelineEntry[]>()
    vi.mocked(api.timelineListForDate).mockImplementationOnce(() => oldRequest.promise)
    await selectDay(18)
    await selectDay(17)
    expect(blockCount()).toBe(2)
    await act(async () => oldRequest.resolve([entry('2026-09-18')]))
    expect(selectedDay()).toBe('17')
    expect(blockCount()).toBe(2)
  })

  it('ignores an older response even after returning to its date', async () => {
    await render()
    const oldRequest = deferred<TimelineEntry[]>()
    vi.mocked(api.timelineListForDate).mockImplementationOnce(() => oldRequest.promise)
    await selectDay(18)
    await selectDay(17)
    await selectDay(18)
    await act(async () => oldRequest.resolve([entry('2026-09-18')]))
    expect(selectedDay()).toBe('18')
    expect(blockCount()).toBe(2)
  })

  it('loads a day selected while startup is still pending', async () => {
    const startup = deferred<Awaited<ReturnType<typeof api.engagementList>>>()
    vi.mocked(api.engagementList).mockReturnValueOnce(startup.promise)
    await render()
    await selectDay(18)
    await act(async () => startup.resolve([]))
    expect(api.timelineListForDate).toHaveBeenLastCalledWith({ date: '2026-09-18' })
    expect(blockCount()).toBe(2)
  })

  it('ignores a stale week response after selecting a different week', async () => {
    await render()
    const oldRequest = deferred<TimelineWeekView>()
    vi.mocked(api.timelineListForWeekView).mockReturnValueOnce(oldRequest.promise)
    const weekTab = [...container.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
      .find((button) => button.textContent === 'Week')
    expect(weekTab).toBeDefined()
    await act(async () => weekTab!.click())
    await selectDay(10)
    await act(async () => oldRequest.resolve({
      weekStartDate: '2026-09-19', weekEndDate: '2026-09-25',
      days: [{ date: '2026-09-19' }], entries: Array.from({ length: 8 }, (_, i) => entry('2026-09-19', i)),
    }))
    expect(selectedDay()).toBe('10')
    expect(container.querySelectorAll('.week-timeline-grid .timeline-block').length).toBe(1)
  })
})

describe('Tasks tab', () => {
  const empty = { lists: [], tasks: [] }
  function button(label: string) {
    const found = [...container.querySelectorAll<HTMLButtonElement>('.task-nav button, .tasks-panel button, .task-loading button')]
      .find(item => (item.getAttribute('aria-label') ?? item.textContent) === label)
    expect(found, label).toBeDefined()
    return found!
  }
  async function click(label: string) {
    await act(async () => button(label).click())
  }
  function input(label: string) {
    return container.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!
  }
  async function submit(label: string, value: string) {
    await changeInput(input(label), value)
    await act(async () => {
      input(label).form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })
  }
  beforeEach(() => {
    vi.mocked(api.tasksLoad).mockResolvedValue(empty)
    vi.mocked(api.tasksApply).mockResolvedValue(undefined)
  })

  it('keeps a single Rabbit Clock beside the tabs without reserving a sidebar header', async () => {
    await render()
    const brand = container.querySelector('.main-view-bar button[aria-label="WhiteRabbit dark mode"]')
    expect(brand?.nextElementSibling?.getAttribute('role')).toBe('tablist')
    expect(container.querySelector('.sidebar-panel h1')).toBeNull()
    for (const view of ['Tasks', 'Day', 'Settings']) {
      await selectView(view)
      expect(container.querySelectorAll('.rabbit-mark')).toHaveLength(1)
      expect(container.querySelector('.rabbit-mark')).toBe(brand)
      expect(container.querySelector('.task-sidebar')?.hasAttribute('hidden')).toBe(view !== 'Tasks')
      expect(container.querySelector('.sidebar-calendar')?.hasAttribute('hidden')).toBe(view === 'Tasks')
    }
  })

  it('loads on demand, retains the workspace between tabs and leaves the timesheet untouched', async () => {
    await render()
    expect(api.tasksLoad).not.toHaveBeenCalled()
    await selectView('Tasks')
    expect(container.querySelector('.sidebar-capture')?.hasAttribute('hidden')).toBe(true)
    await click('Today')
    await submit('New task', '   ')
    expect(api.tasksApply).not.toHaveBeenCalled()
    await submit('New task', '  Plan review  ')
    expect(api.tasksApply).toHaveBeenCalledWith({
      kind: 'saveTask', task: expect.objectContaining({ title: 'Plan review', dueDate: '2026-09-19', listId: null }),
    })
    await click('Open Plan review')
    await submit('Add a step', 'Read notes')
    await selectView('Day')
    await selectView('Tasks')
    expect(api.tasksLoad).toHaveBeenCalledTimes(1)
    expect(input('Step 1').value).toBe('Read notes')
    await click('Complete Plan review')
    expect(container.querySelector('.task-row')).toBeNull()
    await click('Undo')
    expect(button('Open Plan review')).toBeDefined()
    await click('Open Plan review')
    await click('Delete task')
    expect(container.querySelector('.task-row')).toBeNull()
    await click('Undo')
    expect(button('Open Plan review')).toBeDefined()
    expect(api.timelineCreateEntry).not.toHaveBeenCalled()
    expect(api.timelineUpdateEntry).not.toHaveBeenCalled()
  })

  it('offers deletion on right-click, preserves other selections and supports undo', async () => {
    await render()
    await selectView('Tasks')
    await submit('New task', 'First')
    await submit('New task', 'Second')
    expect(button('Star First').nextElementSibling).toBeNull()
    async function rightClick(title: string) {
      const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 220, clientY: 100 })
      await act(async () => { button(`Open ${title}`).dispatchEvent(event) })
      expect(event.defaultPrevented).toBe(true)
      const item = document.querySelector<HTMLButtonElement>('[role="menuitem"]')!
      expect(item.textContent).toBe('Delete task')
      return item
    }
    const first = await rightClick('First')
    await act(async () => first.click())
    expect(container.querySelector('.task-details')).toBeNull()
    expect(container.querySelector('.task-row strong')?.textContent).toBe('Second')
    expect(api.tasksApply).toHaveBeenLastCalledWith({ kind: 'deleteTask', id: expect.any(String) })
    await click('Undo')
    await click('Open First')
    await rightClick('Second')
    await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })) })
    expect(document.querySelector('[role="menu"]')).toBeNull()
    expect(container.querySelectorAll('.task-row')).toHaveLength(2)
    const second = await rightClick('Second')
    await act(async () => second.click())
    expect(container.querySelector<HTMLTextAreaElement>('[aria-label="Task title"]')?.value).toBe('First')
    const selected = await rightClick('First')
    await act(async () => selected.click())
    expect(container.querySelector('.task-details')).toBeNull()
    expect(container.querySelector('.task-row')).toBeNull()
  })

  it('never replaces an unreadable workspace with an empty one and allows retry', async () => {
    vi.mocked(api.tasksLoad).mockRejectedValueOnce(new Error('Unavailable'))
    await render()
    await selectView('Tasks')
    expect(input('New task')).toBeNull()
    await click('Retry')
    expect(input('New task')).toBeDefined()
    expect(api.tasksApply).not.toHaveBeenCalled()
  })

  it('retains pending edits on write failure and retries in order', async () => {
    vi.mocked(api.tasksApply).mockRejectedValueOnce(new Error('Storage busy'))
    await render()
    await selectView('Tasks')
    await submit('New task', 'Draft')
    await click('Star Draft')
    expect(api.tasksApply).toHaveBeenCalledTimes(1)
    expect(container.querySelector('.task-error')).toBeTruthy()
    await click('Retry')
    expect(container.querySelector('.task-error')).toBeNull()
    const writes = vi.mocked(api.tasksApply).mock.calls.map(([change]) => change)
    expect(writes).toHaveLength(3)
    expect(writes[0]).toEqual(writes[1])
    expect(writes[2]).toMatchObject({ kind: 'saveTask', task: { title: 'Draft', starred: true } })
  })

  it('serializes overlapping edits and saves the latest checklist', async () => {
    const pending = deferred<void>()
    vi.mocked(api.tasksApply).mockImplementationOnce(() => pending.promise)
    await render()
    await selectView('Tasks')
    await submit('New task', 'Review')
    await click('Open Review')
    await submit('Add a step', 'Prepare')
    await changeInput(input('Step 1'), 'Prepare file')
    await click('Star selected task')
    expect(api.tasksApply).toHaveBeenCalledTimes(1)
    await act(async () => pending.resolve())
    expect(api.tasksApply).toHaveBeenCalledTimes(2)
    expect(vi.mocked(api.tasksApply).mock.calls[1][0]).toMatchObject({
      kind: 'saveTask', task: { starred: true, steps: [{ title: 'Prepare file' }] },
    })
  })
})
