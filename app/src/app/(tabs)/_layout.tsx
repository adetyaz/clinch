/** The four main places, always one tap away. Goal pages and forms open over the tabs. */
import { Tabs } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { COLOR, FONT, Icon, type IconName } from '../../components/ui'

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'goals', title: 'Home', icon: 'home' },
  { name: 'markets', title: 'Markets', icon: 'markets' },
  { name: 'activity', title: 'Activity', icon: 'activity' },
  { name: 'account', title: 'Account', icon: 'account' },
]

export default function TabsLayout() {
  const insets = useSafeAreaInsets()
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLOR.ink,
        tabBarInactiveTintColor: COLOR.faint,
        tabBarStyle: {
          backgroundColor: COLOR.paper,
          borderTopColor: COLOR.card2,
          borderTopWidth: 1,
          elevation: 0,
          height: 60 + insets.bottom,
          paddingTop: 6,
          paddingBottom: insets.bottom + 6,
        },
        tabBarLabelStyle: { fontFamily: FONT[600], fontSize: 11 },
        sceneStyle: { backgroundColor: COLOR.paper },
      }}
    >
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarAccessibilityLabel: t.title,
            tabBarIcon: ({ color, focused }: { color: string; focused: boolean }) => (
              <Icon name={t.icon} size={23} color={color} stroke={focused ? 2.2 : 1.8} />
            ),
          }}
        />
      ))}
    </Tabs>
  )
}
