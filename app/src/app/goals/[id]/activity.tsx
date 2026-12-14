import { useLocalSearchParams } from 'expo-router'
import { ActivityList } from '../../../components/activity-list'

/** One goal's moves, opened from its page. */
export default function GoalActivity() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <ActivityList goalId={id} />
}
