import { useQuery } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import { router, useLocalSearchParams } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { Animated, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, COLOR, Icon, T } from '../../../components/ui'
import { api } from '../../../lib/api'
import { usd } from '../../../lib/format'
import { EASE_OUT, useReducedMotion } from '../../../lib/motion'

/**
 * The one celebration. The check springs in (scale .6 to 1, bounce about 0.2,
 * 500ms), the ring opens, then each line lifts in 80ms after the last.
 * Reduced motion: everything fades in, nothing moves.
 */
export default function Clinched() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const insets = useSafeAreaInsets()
  const reduce = useReducedMotion()
  const q = useQuery({ queryKey: ['goals', id], queryFn: () => api.goal(id) })
  const g = q.data
  const [check] = useState(() => new Animated.Value(0))
  const [ring] = useState(() => new Animated.Value(0))
  const [lines] = useState(() => [0, 1, 2, 3].map(() => new Animated.Value(0)))

  useEffect(() => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    const lift = (v: Animated.Value, delay: number) =>
      Animated.timing(v, { toValue: 1, duration: reduce ? 200 : 300, delay, easing: EASE_OUT, useNativeDriver: true })
    Animated.parallel([
      reduce
        ? Animated.timing(check, { toValue: 1, duration: 200, useNativeDriver: true })
        : Animated.spring(check, { toValue: 1, speed: 14, bounciness: 6, useNativeDriver: true }),
      Animated.timing(ring, {
        toValue: 1,
        duration: reduce ? 200 : 600,
        delay: 120,
        easing: EASE_OUT,
        useNativeDriver: true,
      }),
      ...lines.map((v, i) => lift(v, 150 + i * 80)),
    ]).start()
  }, [check, ring, lines, reduce])

  const rise = (v: Animated.Value) => ({
    opacity: v,
    transform: [{ translateY: reduce ? 0 : v.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
  })
  const safe = g ? Math.min(g.safeUsd, Math.max(g.targetUsd, g.safeUsd)) : 0

  return (
    <View className="flex-1 bg-safe px-6" style={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 16 }}>
      <StatusBar style="light" />
      <View className="flex-1 justify-center">
        <View className="h-[88px] w-[88px] items-center justify-center">
          <Animated.View
            className="absolute rounded-full"
            style={{
              width: 180,
              height: 180,
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.22)',
              backgroundColor: 'rgba(255,255,255,0.05)',
              opacity: ring,
              transform: [{ scale: reduce ? 1 : ring.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }],
            }}
          />
          <Animated.View
            className="h-[88px] w-[88px] rounded-full bg-paper items-center justify-center"
            style={{
              opacity: check.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
              transform: [{ scale: reduce ? 1 : check.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
            }}
          >
            <Icon name="check" size={40} color={COLOR.safe} stroke={2.5} />
          </Animated.View>
        </View>

        <Animated.View style={[rise(lines[0]!), { marginTop: 44 }]}>
          <T w={800} className="text-paper text-[60px] leading-[57px] tracking-[-2.6px]">
            Goal{'\n'}clinched.
          </T>
        </Animated.View>
        {g ? (
          <>
            <Animated.View style={[rise(lines[1]!), { marginTop: 22 }]}>
              <T w={700} className="text-paper text-[26px] tracking-[-0.5px]">
                {usd(safe)} is safe.
              </T>
            </Animated.View>
            {g.growUsd >= 0.01 ? (
              <Animated.View style={[rise(lines[2]!), { marginTop: 10, alignSelf: 'flex-start' }]}>
                <View className="bg-grow-soft rounded-full px-3.5 py-1.5">
                  <T w={600} className="text-grow-deep text-[15px]">
                    {usd(g.growUsd)} is still growing.
                  </T>
                </View>
              </Animated.View>
            ) : null}
            <Animated.View style={[rise(lines[3]!), { marginTop: 30 }]}>
              <T w={700} className="text-white/80 text-[15px]">
                {g.name}
              </T>
              <T className="text-white/80 text-[15px]">A crash tomorrow can&apos;t take it away.</T>
            </Animated.View>
          </>
        ) : null}
      </View>
      <View className="gap-1">
        <Button
          kind="white"
          label="See the goal"
          textColor={COLOR.safe}
          onPress={() => router.replace(`/goals/${id}`)}
        />
        <Button
          kind="ghost"
          label="View on-chain history"
          textColor={COLOR.paper}
          onPress={() => router.push({ pathname: '/activity', params: { goalId: id } })}
        />
      </View>
    </View>
  )
}
