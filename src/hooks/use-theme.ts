
/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import { createContext, createElement, useCallback, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

const THEME_KEY = 'app_theme';

type ThemeChoice = 'system' | 'light' | 'dark';

type ThemeContextValue = {
  themeChoice: ThemeChoice;
  setThemeChoice: (value: ThemeChoice) => void;
};

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeChoiceProvider({ children }: PropsWithChildren) {
  const [themeChoice, setThemeChoice] = useState<ThemeChoice>('system');
  const updateThemeChoice = useCallback((value: ThemeChoice) => {
    setThemeChoice(value);
    AsyncStorage.setItem(THEME_KEY, value).catch(() => {});
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY).then((stored) => {
      if (stored === 'light' || stored === 'dark' || stored === 'system') {
        setThemeChoice(stored);
      }
    });
  }, []);

  return createElement(ThemeContext.Provider, { value: { themeChoice, setThemeChoice: updateThemeChoice } }, children);
}

export function useThemeChoice() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error('useThemeChoice must be used within ThemeChoiceProvider');
  }

  return context;
}

export function useTheme() {
  const systemScheme = useColorScheme();
  const { themeChoice } = useThemeChoice();

  const effectiveScheme = themeChoice === 'system' ? systemScheme : themeChoice;
  const normalizedScheme =
    effectiveScheme === 'dark' ? 'dark' : 'light';

  return Colors[normalizedScheme];
}
