import { useQuery } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { Animated, Easing, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button } from '../../../components/ui'
import { api } from '../../../lib/api'
import { usd } from '../../../lib/format'

export default function Clinched() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const insets = useSafeAreaInsets()
  const q = useQuery({ queryKey: ['goals', id], queryFn: () => api.goal(id) })
  const g = q.data
  const [scale] = useState(() => new Animated.Value(0.6))
  const [fade] = useState(() => new Animated.Value(0))

  useEffect(() => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 5, tension: 80, useNativeDriver: true }),
      Animated.timing(fade, { toValue: 1, duration: 400, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start()
  }, [scale, fade])

  const safe = g ? Math.min(g.safeUsd, Math.max(g.targetUsd, g.safeUsd)) : 0
  return (
    <View className="flex-1 bg-safe px-6 justify-between" style={{ paddingTop: insets.top + 64, paddingBottom: insets.bottom + 24 }}>
      <Animated.View style={{ transform: [{ scale }], opacity: fade }} className="gap-6">
        <View className="h-24 w-24 rounded-full bg-white/15 items-center justify-center">
          <Text className="text-white text-5xl font-black">✓</Text>
        </View>
        <Text className="text-white text-5xl font-black tracking-tight">Goal clinched.</Text>
        {g ? (
          <View className="gap-2">
            <Text className="text-white text-2xl font-bold">{usd(safe)} is safe.</Text>
            {g.growUsd >= 0.01 ? <Text className="text-white/85 text-xl">{usd(g.growUsd)} is still growing.</Text> : null}
            <Text className="text-white/75 text-base mt-2">{g.name}. A crash tomorrow can&apos;t take it away.</Text>
          </View>
        ) : null}
      </Animated.View>
      <View className="gap-3">
        <Button kind="secondary" label="See the goal" onPress={() => router.replace(`/goals/${id}`)} />
        <Button kind="ghost" label="View on-chain history" onPress={() => router.push({ pathname: '/activity', params: { goalId: id } })} />
      </View>
    </View>
  )
}
