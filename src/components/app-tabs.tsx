import { router, Slot, usePathname } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@/hooks/use-theme';

const tabs = [
  ['/', 'Home'],
  ['/favorites', 'Favorites'],
  ['/files', 'Files'],
  ['/settings', 'Settings'],
] as const;

export default function AppTabs() {
  const pathname = usePathname();
  const colors = useTheme();
  const isEditorRoute = pathname.startsWith('/snippets');

  return (
    <SafeAreaView style={styles.root}>
      <Slot />
      {!isEditorRoute ? (
        <View style={[styles.tabBar, { backgroundColor: colors.backgroundElement }]}>
          {tabs.map(([href, label]) => {
            const isFocused = pathname === href;

            return (
              <Pressable
                key={href}
                accessibilityRole="button"
                accessibilityLabel={label}
                onPress={() => router.push(href as any)}
                style={[styles.tabItem, isFocused ? { backgroundColor: colors.backgroundSelected } : null]}>
                <Text style={[styles.tabLabel, { color: isFocused ? colors.text : colors.textSecondary }]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  tabBar: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    borderRadius: 8,
    padding: 8,
    flexDirection: 'row',
    gap: 6,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    borderRadius: 8,
    paddingVertical: 9,
    paddingHorizontal: 6,
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '800',
  },
});
