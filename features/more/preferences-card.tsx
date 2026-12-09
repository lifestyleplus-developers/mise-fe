import {
  useLanguageSaveState,
  useSetLanguage,
} from '@/features/more/use-set-language';
import { LanguageSheet } from '@/shared/components/language-sheet';
import { PendingPill } from '@/shared/components/pending-pill';
import { SegmentedControl } from '@/shared/components/segmented-control';
import { Text } from '@/shared/components/ui/text';
import { INTERFACE_LANGUAGES } from '@/shared/constants/languages';
import { useT } from '@/shared/i18n';
import { useLanguageStore } from '@/shared/stores/language-store';
import { useThemeStore, type ThemeName } from '@/shared/stores/theme-store';
import { ChevronRight, Languages, Moon, Sun } from 'lucide-react-native';
import * as React from 'react';
import { Pressable, View } from 'react-native';

/**
 * Language and theme, in the More tab. Language opens a sheet and saves to the
 * account (queued while offline); theme switches in place.
 */
export function PreferencesCard() {
  const t = useT();
  const language = useLanguageStore((state) => state.language);
  const setLanguage = useSetLanguage();
  const { waiting } = useLanguageSaveState();
  const theme = useThemeStore((state) => state.theme);
  const setTheme = useThemeStore((state) => state.setTheme);
  const [sheetOpen, setSheetOpen] = React.useState(false);

  const current =
    INTERFACE_LANGUAGES.find((option) => option.code === language) ??
    INTERFACE_LANGUAGES[0];
  const themes: { value: ThemeName; label: string }[] = [
    { value: 'light', label: t('theme.light') },
    { value: 'dark', label: t('theme.dark') },
  ];
  const ThemeIcon = theme === 'dark' ? Moon : Sun;

  return (
    <View className="mx-4 mb-5">
      <Text
        accessibilityRole="header"
        className="font-sans-semibold mb-2 px-1 text-[13px] tracking-wide"
      >
        {t('more.preferences')}
      </Text>
      <View className="shadow-card border-border bg-card overflow-hidden rounded-3xl border">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t('language.title')}: ${current.label}`}
          onPress={() => setSheetOpen(true)}
          className="active:bg-accent min-h-14 flex-row items-center gap-3 px-4 py-2"
        >
          <View className="border-border size-9 shrink-0 items-center justify-center rounded-xl border">
            <Languages className="text-foreground size-[18px]" />
          </View>
          <Text className="font-sans-medium min-w-0 flex-1 text-[15px]">
            {t('language.title')}
          </Text>
          <Text className="text-muted-foreground font-sans-medium shrink-0 text-[14px]">
            {current.label}
          </Text>
          <ChevronRight className="text-muted-foreground size-5 shrink-0" />
        </Pressable>
        <View className="border-border min-h-14 flex-row items-center gap-3 border-t py-2 pr-2 pl-4">
          <View className="border-border size-9 shrink-0 items-center justify-center rounded-xl border">
            <ThemeIcon className="text-foreground size-[18px]" />
          </View>
          <Text className="font-sans-medium min-w-0 flex-1 text-[15px]">
            {t('theme.title')}
          </Text>
          <View className="shrink-0">
            <SegmentedControl
              label={t('theme.title')}
              value={theme}
              options={themes}
              onChange={setTheme}
            />
          </View>
        </View>
      </View>
      {waiting ? (
        <View className="mt-2">
          <PendingPill label={t('language.waiting')} />
        </View>
      ) : null}

      <LanguageSheet
        visible={sheetOpen}
        value={language}
        onChange={setLanguage}
        onClose={() => setSheetOpen(false)}
      />
    </View>
  );
}
