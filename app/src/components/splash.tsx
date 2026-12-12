/**
 * Launch splash. The native splash (app.json, expo-splash-screen) shows the
 * white mark on ink while JS loads. This view looks identical, stays while a
 * saved session is restored, then fades out so the first page never flashes
 * in half-loaded.
 */
import { useEffect, useState } from 'react'
import { Animated, StyleSheet } from 'react-native'
import { EASE_OUT, useReducedMotion } from '../lib/motion'
import { COLOR, Mark } from './ui'

export function BrandSplash({ ready }: { ready: boolean }) {
  const reduce = useReducedMotion()
  const [gone, setGone] = useState(false)
  const [opacity] = useState(() => new Animated.Value(1))
  const [scale] = useState(() => new Animated.Value(1))

  useEffect(() => {
    if (!ready) return
    // Exit: fade out over 250ms; the mark grows slightly as it leaves.
    Animated.parallel([
      Animated.timing(opacity, { toValue: 0, duration: 250, easing: EASE_OUT, useNativeDriver: true }),
      Animated.timing(scale, { toValue: reduce ? 1 : 1.08, duration: 250, easing: EASE_OUT, useNativeDriver: true }),
    ]).start(() => setGone(true))
  }, [ready, reduce, opacity, scale])

  if (gone) return null
  return (
    <Animated.View
      pointerEvents={ready ? 'none' : 'auto'}
      style={[StyleSheet.absoluteFill, styles.wrap, { opacity }]}
      accessibilityLabel="Clinch is loading"
    >
      <Animated.View style={{ transform: [{ scale }] }}>
        <Mark size={120} color={COLOR.paper} />
      </Animated.View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: COLOR.ink, alignItems: 'center', justifyContent: 'center', zIndex: 100 },
})
