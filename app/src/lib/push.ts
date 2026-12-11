/** Push: ask once after sign-in, send the Expo token to the API. */
import Constants from 'expo-constants'
import * as Device from 'expo-device'
import * as Notifications from 'expo-notifications'
import { AndroidImportance } from 'expo-notifications'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Platform } from 'react-native'
import { api } from './api'

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
})

export type PushState = 'unknown' | 'granted' | 'denied' | 'unavailable'

async function register(): Promise<PushState> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('coach', {
      name: 'Coach',
      importance: AndroidImportance.HIGH,
    })
  }
  const current = await Notifications.getPermissionsAsync()
  let status = current.status
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status
  if (status !== 'granted') return 'denied'
  if (!Device.isDevice && Platform.OS !== 'android') return 'unavailable'
  try {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId
    const { data } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)
    await api.registerPush(data)
    return 'granted'
  } catch (e) {
    console.warn('Push registration failed', e)
    return 'unavailable'
  }
}

/** Registers when signed in; routes taps on coach pushes to the goal. */
export function usePush(signedIn: boolean): PushState {
  const [state, setState] = useState<PushState>('unknown')

  useEffect(() => {
    if (!signedIn) return
    void register().then(setState)
  }, [signedIn])

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const data = r.notification.request.content.data as { goalId?: string; screen?: string }
      if (data?.goalId) {
        router.push(data.screen === 'clinched' ? `/goals/${data.goalId}/clinched` : `/goals/${data.goalId}`)
      }
    })
    return () => sub.remove()
  }, [])

  return state
}
