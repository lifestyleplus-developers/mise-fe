import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { useT } from '@/shared/i18n';
import { WASH } from '@/shared/lib/theme';
import { useAppliedTheme } from '@/shared/stores/theme-store';
import { router, type ErrorBoundaryProps } from 'expo-router';
import { View } from 'react-native';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

/**
 * What shows instead of a screen that failed to draw, in place of a blank screen
 * (TODO LO9). Try again draws the failed part again; Go to Home leaves it.
 *
 * It is used twice, so it brings its own safe area and background and reads the
 * language and theme from their stores: as a last resort it replaces the root
 * layout, where nothing the layout provides exists. React itself writes the
 * caught error to the device log.
 */

/** One screen failed (the root Stack's screen boundary); the rest still works. */
export function ScreenError({ retry }: ErrorBoundaryProps) {
  // Login opens Home when there is a session, and stays on Login when there is
  // not, so '/' is the safe way home either way. The failed screen is left, not
  // drawn again, so it does not fail a second time on the way out.
  return <ErrorView retry={retry} goHome={() => router.dismissTo('/')} />;
}

/** The root layout failed: the whole app is replaced. */
export function RootError({ retry }: ErrorBoundaryProps) {
  // Drawing the layout again starts it on its first route, '/', which opens
  // Home with a session and Login without one.
  return <ErrorView retry={retry} goHome={() => void retry()} />;
}

function ErrorView({
  retry,
  goHome,
}: Pick<ErrorBoundaryProps, 'retry'> & { goHome: () => void }) {
  return (
    <SafeAreaProvider>
      <ErrorContent retry={retry} goHome={goHome} />
    </SafeAreaProvider>
  );
}

function ErrorContent({
  retry,
  goHome,
}: Pick<ErrorBoundaryProps, 'retry'> & { goHome: () => void }) {
  const t = useT();
  const theme = useAppliedTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      className="flex-1 justify-center gap-6 px-6"
      style={{
        paddingTop: insets.top,
        paddingBottom: insets.bottom,
        backgroundColor: WASH[theme].backgroundColor,
        experimental_backgroundImage: WASH[theme].backgroundImage,
      }}
    >
      <View className="gap-2">
        <Text variant="h3" className="text-left">
          {t('error.title')}
        </Text>
        <Text className="text-muted-foreground text-base">
          {t('error.body')}
        </Text>
      </View>
      <View className="gap-3">
        <Button size="lg" onPress={() => void retry()}>
          <Text>{t('error.retry')}</Text>
        </Button>
        <Button size="lg" variant="outline" onPress={goHome}>
          <Text>{t('error.home')}</Text>
        </Button>
      </View>
    </View>
  );
}
