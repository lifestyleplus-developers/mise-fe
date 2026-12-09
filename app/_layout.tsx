import '@/features/notifications/sign-out';
import '@/features/pending/late-writes';
import '@/features/spot-checks/sign-out';
import '@/shared/lib/icons';
import { ApiProvider } from '@/shared/api/query-client';
import { NAV_THEME, THEME, WASH } from '@/shared/lib/theme';
import { useLanguageStore } from '@/shared/stores/language-store';
import { useAppliedTheme, useThemeStore } from '@/shared/stores/theme-store';
import {
  Montserrat_400Regular,
  Montserrat_500Medium,
  Montserrat_600SemiBold,
  Montserrat_700Bold,
} from '@expo-google-fonts/montserrat';
import { NotoSansDevanagari_400Regular } from '@expo-google-fonts/noto-sans-devanagari';
import { NotoSansKannada_400Regular } from '@expo-google-fonts/noto-sans-kannada';
import { NotoSansMalayalam_400Regular } from '@expo-google-fonts/noto-sans-malayalam';
import { PlayfairDisplay_600SemiBold } from '@expo-google-fonts/playfair-display';
import { askOnFirstOpen } from '@/features/notifications/register';
import { TapListener } from '@/features/notifications/tap-listener';
import { DismissKeyboardOnTap } from '@/shared/components/dismiss-keyboard-on-tap';
import { ScreenError } from '@/shared/components/error-screen';
import { ToastHost } from '@/shared/components/toast/toast-host';
import { ThemeTransition } from '@/shared/components/theme-transition';
import { PortalHost } from '@rn-primitives/portal';
import { LucideProvider } from 'lucide-react-native';
import { colorScheme } from 'nativewind';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { ThemeProvider } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import * as React from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import '../global.css';

// A fault in this layout itself shows the error screen in place of the whole
// app, instead of a blank screen (TODO LO9). A fault in a screen is caught
// nearer, by the Stack's screen boundary below.
export { RootError as ErrorBoundary } from '@/shared/components/error-screen';

export default function RootLayout() {
  const theme = useThemeStore((state) => state.theme);
  const hasHydrated = useThemeStore((state) => state.hasHydrated);
  React.useLayoutEffect(() => {
    if (hasHydrated) colorScheme.set(useThemeStore.getState().theme);
  }, [hasHydrated]);
  const applied = useAppliedTheme();
  const [syncGaveUp, setSyncGaveUp] = React.useState(false);
  React.useEffect(() => {
    const timer = setTimeout(() => setSyncGaveUp(true), 600);
    return () => clearTimeout(timer);
  }, []);
  const [schemeReady, setSchemeReady] = React.useState(false);
  if (!schemeReady && (applied === theme || syncGaveUp)) setSchemeReady(true);
  const languageHydrated = useLanguageStore((state) => state.hasHydrated);

  const [fontsLoaded] = useFonts({
    Montserrat_400Regular,
    Montserrat_500Medium,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
    PlayfairDisplay_600SemiBold,
    BrittanySignature: require('../assets/fonts/BrittanySignature.ttf'),
    NotoSansDevanagari_400Regular,
    NotoSansMalayalam_400Regular,
    NotoSansKannada_400Regular,
  });

  const ready = fontsLoaded && hasHydrated && languageHydrated && schemeReady;

  // Notifications are asked about the first time the app opens, over the first
  // real screen rather than the blank one before it.
  React.useEffect(() => {
    if (ready) void askOnFirstOpen();
  }, [ready]);

  return (
    <ApiProvider>
      {!ready ? (
        <View
          style={{
            flex: 1,
            backgroundColor: WASH[theme].backgroundColor,
            experimental_backgroundImage: WASH[theme].backgroundImage,
          }}
        />
      ) : (
        <SafeAreaProvider>
          <LucideProvider color={THEME[applied].foreground}>
            <StatusBar style={applied === 'dark' ? 'light' : 'dark'} />
            <DismissKeyboardOnTap
              style={{
                flex: 1,
                backgroundColor: WASH[applied].backgroundColor,
                experimental_backgroundImage: WASH[applied].backgroundImage,
              }}
            >
              <ThemeProvider value={NAV_THEME[applied]}>
                <Stack
                  // A screen that throws while drawing is replaced by the error
                  // screen alone: the tabs and Back still work, and Try again
                  // draws that screen again (TODO LO9). It reaches the screens
                  // of the nested navigators (the tabs) too.
                  unstable_screenErrorBoundary={ScreenError}
                  screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: 'transparent' },
                  }}
                >
                  {/* Screens are transparent over the shared wash, so a slide
                      shows both at once. Login and the tabs are only ever
                      entered by replace: fade them instead, and keep Login
                      from being swiped back out of. */}
                  <Stack.Screen
                    name="index"
                    options={{ animation: 'fade', gestureEnabled: false }}
                  />
                  <Stack.Screen
                    name="(tabs)"
                    options={{ animation: 'fade', gestureEnabled: false }}
                  />
                </Stack>
              </ThemeProvider>
            </DismissKeyboardOnTap>
            <TapListener />
            <ThemeTransition />
            <PortalHost />
            <ToastHost />
          </LucideProvider>
        </SafeAreaProvider>
      )}
    </ApiProvider>
  );
}
