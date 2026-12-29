export function TaskIllustration() {
  return (
    <svg className="task-illustration" aria-hidden="true" viewBox="0 0 240 162" fill="none">
      <defs>
        <linearGradient id="task-sky" x2="0" y2="1">
          <stop stopColor="var(--sky-top, #dfedff)"/><stop offset="1" stopColor="var(--sky-bottom, #f4f9ff)"/>
        </linearGradient>
        <linearGradient id="task-board" x2=".6" y2="1">
          <stop stopColor="#78baff"/><stop offset="1" stopColor="#3479ed"/>
        </linearGradient>
        <linearGradient id="task-fur" x2=".25" y2="1">
          <stop offset=".6" stopColor="white"/><stop offset="1" stopColor="#eaf1ff"/>
        </linearGradient>
      </defs>
      <path fill="url(#task-sky)" d="M30 138a90 90 0 1 1 180 0Z"/>
      <ellipse cx="120" cy="139" rx="107" ry="7" fill="var(--ground, #dae9fe)"/>
      <path d="M52 138c-15-3-27-13-27-22 13-1 24 9 27 22Zm0-2c-13-22-11-35-5-41 8 4 13 21 5 41Zm130 2c7-17 19-29 34-27-2 16-18 26-34 27Z" fill="#a6cdfd"/>
      <path d="M187 136c-4-15 3-37 12-39 5 8 3 26-12 39ZM55 138c-16-11-29-11-37-6 6 8 25 10 37 6Z" fill="#77abf1"/>
      <g transform="rotate(-8 96 97)">
        <rect x="56" y="46" width="86" height="97" rx="13" fill="url(#task-board)"/>
        <rect x="63" y="53" width="72" height="83" rx="8" fill="var(--paper, white)"/>
        <path d="M87 43h5a8 8 0 0 1 16 0h4a5 5 0 0 1 5 5v9H82v-9a5 5 0 0 1 5-5Z" fill="#2967cc"/>
        <circle cx="100" cy="43" r="3" fill="white"/>
        <path d="M94 76h27M94 95h23M94 114h25" stroke="var(--lines, #c8defb)" strokeWidth="5" strokeLinecap="round"/>
        <path d="m74 75 4 4 8-9m-12 24 4 4 8-9" stroke="#3f8cfa" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
        <circle cx="80" cy="114" r="5" stroke="#a6c8f9" strokeWidth="2.5"/>
      </g>
      <g fill="url(#task-fur)" stroke="#a8c6ed" strokeWidth="1.5">
        <ellipse cx="182" cy="125" rx="10" ry="10"/>
        <path d="M157 93c25 0 38 47 14 47h-37c-18 0-4-13 5-13-9-18 1-34 18-34Z"/>
        <path d="M137 68c-12-21-14-47-5-48 10-2 17 29 18 42h5c0-21 10-48 20-45 10 4 1 38-7 51 10 6 15 15 13 25-2 11-15 18-31 18-19 0-34-8-33-21 0-10 9-18 20-22Z"/>
        <path d="M144 114q-10-9-14-3t10 13m25 16q-12-1-8-7 2-4 10-6"/>
      </g>
      <path d="M142 61q-12-31-9-32 5-2 12 31m15 1q9-38 14-35 3 3-10 36" fill="#ffcdd7"/>
      <g fill="#28456b"><ellipse cx="134" cy="86" rx="2.2" ry="3.3"/><ellipse cx="158" cy="85" rx="2.2" ry="3.3"/></g>
      <path d="M143 91q3-2 6 0l-3 3Z" fill="#df879a"/>
      <path d="M141 95q2 3 5-1 2 4 5 1" stroke="#537096" strokeWidth="1.4" strokeLinecap="round"/>
      <g fill="#ffdae0"><ellipse cx="128" cy="93" rx="5" ry="3"/><ellipse cx="165" cy="92" rx="6" ry="3"/></g>
      <path d="m45 51 3 9 9 3-9 3-3 9-3-9-9-3 9-3Zm154 9 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="#f6b94b"/>
      <path d="M78 22v10m-5-5h10m128 58v7m-3.5-3.5h7" stroke="#7bb5ff" strokeWidth="3" strokeLinecap="round"/>
    </svg>
  )
}
