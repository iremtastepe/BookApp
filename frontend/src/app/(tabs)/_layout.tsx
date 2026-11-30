import { Tabs } from 'expo-router';
import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from '../../theme/colors';

const tabs: { name: string; title: string; icon: SymbolViewProps['name'] }[] = [
  { name: 'home', title: 'Ana Sayfa', icon: { ios: 'house.fill', android: 'home', web: 'home' } },
  { name: 'library', title: 'Kitaplığım', icon: { ios: 'books.vertical', android: 'library_books', web: 'library_books' } },
  { name: 'explore', title: 'Keşfet', icon: { ios: 'magnifyingglass', android: 'search', web: 'search' } },
  { name: 'goals', title: 'Hedefler', icon: { ios: 'target', android: 'track_changes', web: 'track_changes' } },
  { name: 'profile', title: 'Profil', icon: { ios: 'person', android: 'person', web: 'person' } },
];

export default function TabLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          height: 70 + insets.bottom,
          paddingTop: 8,
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
        },
      }}>
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ color }) => <SymbolView name={tab.icon} size={25} tintColor={color} />,
            tabBarLabel: ({ color, focused }) => (
              <View style={{ alignItems: 'center', marginTop: 4, gap: 3 }}>
                <Text style={{ color, fontSize: 11, fontFamily: focused ? fonts.bold : fonts.sans }}>{tab.title}</Text>
                <View style={{ width: 28, height: 3, borderRadius: 2, backgroundColor: focused ? colors.primary : 'transparent' }} />
              </View>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}