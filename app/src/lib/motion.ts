/**
 * Shared motion vocabulary (docs/design-preview.html, "Motion").
 * Only transform and opacity animate, always on the native driver.
 */
import { useEffect, useState } from 'react'
import { AccessibilityInfo, Easing } from 'react-native'

/** Strong ease-out for entrances and state changes: cubic-bezier(0.23, 1, 0.32, 1). */
export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1)
/** Icon swaps: cubic-bezier(0.2, 0, 0, 1). */
export const EASE_ICON = Easing.bezier(0.2, 0, 0, 1)

export const DUR = {
  press: 160,
  icon: 200,
  swap: 200,
  bar: 350,
} as const

/** True when the user asked the system for less motion. */
export function useReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false)
  useEffect(() => {
    let alive = true
    void AccessibilityInfo.isReduceMotionEnabled().then((v) => alive && setReduce(v))
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce)
    return () => {
      alive = false
      sub.remove()
    }
  }, [])
  return reduce
}
