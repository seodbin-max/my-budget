import { useEffect, useRef, useState } from 'react'

const DURATION = 400

/** 값이 바뀔 때만 0.4초 동안 굴러가며 바뀐다. 동작 줄이기면 바로 바뀐다. */
export function useRolling(value: number): number {
  const [shown, setShown] = useState(value)
  const current = useRef(value)

  useEffect(() => {
    const from = current.current
    if (from === value) return
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    let start: number | undefined
    const step = (time: number) => {
      start ??= time
      const progress = still ? 1 : Math.min((time - start) / DURATION, 1)
      current.current = progress === 1 ? value : Math.round(from + (value - from) * progress)
      setShown(current.current)
      if (progress < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [value])

  return shown
}
