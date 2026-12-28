const paths = {
  all: 'M3 6l1.6 1.6L8 4M3 13l1.6 1.6L8 11M3 20l1.6 1.6L8 18M12 6h9M12 13h9M12 20h9',
  today: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z',
  upcoming: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4m10-4v4M3 10h18M8 14h2m4 0h2m-8 3.5h2',
  starred: 'M12 2.6l2.94 5.97 6.59.96-4.77 4.64 1.13 6.56L12 17.64l-5.89 3.09 1.13-6.56-4.77-4.64 6.59-.96Z',
  completed: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM8 12l2.75 2.75L16.5 9',
  inbox: 'M3 13l3-8h12l3 8v6H3ZM3 13h5l1.5 3h5l1.5-3h5',
  check: 'M5 12l4.5 4.5L19 7',
  close: 'M6 6l12 12M6 18 18 6',
  add: 'M5 12h14M12 5v14',
  search: 'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0ZM15.5 15.5 21 21',
  sort: 'M3 6h11M3 12h8M3 18h5M18 5v14m-3-3 3 3 3-3',
  notes: 'M5 3h14v13l-5 5H5ZM14 21v-5h5M9 8h6m-6 4h4',
  edit: 'M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1ZM14 6l4 4',
  delete: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  down: 'm6 9 6 6 6-6',
  more: 'M5 12h.1M12 12h.1M19 12h.1',
}

export function Icon({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={name === 'more' ? 3.5 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  )
}
