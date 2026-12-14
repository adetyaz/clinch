import { describe, expect, it } from 'vitest'
import { fcmMessage, isFcmToken, parseServiceAccount } from '../src/push'

const sa = { project_id: 'clinch-test', client_email: 'push@clinch-test.iam.gserviceaccount.com', private_key: 'KEY' }

describe('firebase push', () => {
  it('reads the service account as JSON or base64', () => {
    expect(parseServiceAccount(JSON.stringify(sa))).toEqual(sa)
    expect(parseServiceAccount(Buffer.from(JSON.stringify(sa)).toString('base64'))).toEqual(sa)
    expect(parseServiceAccount(undefined)).toBeNull()
    expect(parseServiceAccount('{"project_id":"x"}')).toBeNull()
    expect(parseServiceAccount('not json')).toBeNull()
  })
  it('builds the data-only message expo-notifications shows', () => {
    const m = fcmMessage('tok', 'Home Depot is slipping', 'Top up $25.', { goalId: 'g1', screen: 'goal' }).message
    expect(m.token).toBe('tok')
    expect(m.data).toEqual({
      title: 'Home Depot is slipping',
      message: 'Top up $25.',
      channelId: 'coach',
      body: '{"goalId":"g1","screen":"goal"}',
    })
    expect(m.android.priority).toBe('HIGH')
    expect('notification' in m).toBe(false)
  })
  it('skips old Expo tokens', () => {
    expect(isFcmToken('ExponentPushToken[abc]')).toBe(false)
    expect(isFcmToken(null)).toBe(false)
    expect(isFcmToken('fGx1:APA91bH' + 'x'.repeat(40))).toBe(true)
  })
})
