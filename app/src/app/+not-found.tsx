/** Any link that doesn't match a page, for example an old push notification. */
import { router } from 'expo-router'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ErrorState } from '../components/ui'

export default function NotFound() {
  const insets = useSafeAreaInsets()
  return (
    <View className="flex-1 bg-paper px-5" style={{ paddingTop: insets.top, paddingBottom: insets.bottom + 16 }}>
      <ErrorState
        kind="missing"
        body="The link may be old, or the goal was closed."
        action="Back to your goals"
        onAction={() => router.replace('/goals')}
      />
    </View>
  )
}
