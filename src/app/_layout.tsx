import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { useColorScheme } from 'react-native';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import { ThemeChoiceProvider, useThemeChoice } from '@/hooks/use-theme';

import { ensureDbInitialized } from '@/lib/dbInit';

function LayoutContent() {
  const colorScheme = useColorScheme();
  const { themeChoice } = useThemeChoice();

  const effectiveScheme = themeChoice === 'system' ? colorScheme : themeChoice;

  return (
    <ThemeProvider value={effectiveScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      <AppTabs />
    </ThemeProvider>
  );
}

export default function TabLayout() {
  useEffect(() => {
    ensureDbInitialized();
  }, []);

  return (
    <ThemeChoiceProvider>
      <SafeAreaProvider>
        <LayoutContent />
      </SafeAreaProvider>
    </ThemeChoiceProvider>
  );
}
