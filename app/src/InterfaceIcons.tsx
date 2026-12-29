import { useRef, type ButtonHTMLAttributes, type PointerEvent } from 'react'

interface InterfaceIconProps {
  className?: string
}

// Match the tray artwork, with separate hands that pivot around the clock pin.
export function RabbitClockButton({ turns, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { turns: number }) {
  const ears = useRef<SVGPathElement>(null)
  const hourHand = useRef<SVGPathElement>(null)

  function nod(event: PointerEvent<HTMLButtonElement>) {
    // A theme transition can fire pointerenter again while the hands are spinning.
    if (event.buttons || event.pointerType === 'touch' || hourHand.current?.getAnimations?.().length) return
    if (!window.matchMedia?.('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return

    ears.current?.animate?.([
      { transform: 'none', easing: 'ease-in-out' },
      { transform: 'rotate(10deg) scaleY(0.86)', offset: 0.4, easing: 'ease-in-out' },
      { transform: 'rotate(-2deg) scaleY(1.03)', offset: 0.72, easing: 'ease-in-out' },
      { transform: 'none' },
    ], { delay: 160, duration: 440, id: 'rabbit-nod' })
  }

  function settleEars() {
    const path = ears.current
    const nod = path?.getAnimations?.().find(animation => animation.id === 'rabbit-nod')
    if (!path || !nod) return
    const transform = getComputedStyle(path).transform
    nod.cancel()
    if (transform !== 'none') {
      path.animate([{ transform }, { transform: 'none' }], { duration: 80, easing: 'ease-out' })
    }
  }

  return (
    <button
      type="button"
      className="rabbit-mark"
      {...props}
      onPointerEnter={nod}
      onPointerLeave={settleEars}
      onPointerDown={settleEars}
      onClickCapture={settleEars}
    >
      <svg viewBox="0 0 36 36" fill="currentColor" aria-hidden="true" focusable="false">
        <path
          ref={ears}
          className="rabbit-ears"
          d="M12.8 14.5C10 11.4 9.4 1.1 13.2 1.1c3.1 0 4.7 7.3 3.8 12.4Zm6.5-1.2C20.2 7 26.1.9 28.4 3.5c2.4 2.7-1.7 8-5.7 11.5Z"
        />
        <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
          <circle cx="18" cy="23" r="10.5" />
          <path ref={hourHand} className="clock-hand" d="M18 23l-5.4-3.7" style={{ transform: `rotate(${turns}turn)` }} />
          <path className="clock-hand" d="M18 23l5.4-3.7" style={{ transform: `rotate(${turns * 2}turn)` }} />
        </g>
        <circle cx="18" cy="23" r="1.9" />
      </svg>
    </button>
  )
}

export function SearchIcon({ className }: InterfaceIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="6.6" cy="6.6" r="4.35" />
      <path d="m9.72 9.72 4.03 4.03" />
    </svg>
  )
}

export function TimerIcon({ className }: InterfaceIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M6 1.75h4" />
      <path d="M8 1.75v1.5" />
      <circle cx="8" cy="9" r="5.1" />
      <path d="M8 5.8V9l2.2 1.35" />
    </svg>
  )
}

export function TrashIcon({ className }: InterfaceIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M3.5 4.25h9" />
      <path d="M6.25 2.75h3.5" />
      <path d="M4.75 5.5v6.75h6.5V5.5" />
    </svg>
  )
}

export function StopIcon({ className }: InterfaceIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="3.75" y="3.75" width="8.5" height="8.5" rx="1.25" />
    </svg>
  )
}

export function PlusIcon({ className }: InterfaceIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M8 3.25v9.5M3.25 8h9.5" />
    </svg>
  )
}

export function ChevronDownIcon({ className }: InterfaceIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="m4.25 6.25 3.75 3.5 3.75-3.5" />
    </svg>
  )
}
