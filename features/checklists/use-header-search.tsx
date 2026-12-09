import { SearchField } from '@/shared/components/search-field';
import { useT } from '@/shared/i18n';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import { Search } from 'lucide-react-native';
import * as React from 'react';
import { Pressable, View } from 'react-native';

/**
 * A search that lives in a screen's header: an icon that opens a field, and
 * closing it clears the term. `term` is the debounced, trimmed text to send.
 */
export function useHeaderSearch() {
  const t = useT();
  const [open, setOpen] = React.useState(false);
  const [text, setText] = React.useState('');
  const term = useDebouncedValue(text.trim());

  const button = open ? null : (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('chk-search.open')}
      onPress={() => setOpen(true)}
      className="active:bg-accent size-11 items-center justify-center rounded-full"
    >
      <Search className="text-foreground size-6" />
    </Pressable>
  );

  const field = open ? (
    <View className="mx-4 mt-3">
      <SearchField
        autoFocus
        value={text}
        onChange={setText}
        placeholder={t('chk-search.placeholder')}
        clearLabel={t('chk-search.close')}
        onClose={() => {
          setText('');
          setOpen(false);
        }}
      />
    </View>
  ) : null;

  return {
    button,
    field,
    /** What to send to the server; empty when not searching. */
    term,
    /** True from the first keystroke, before the debounce settles. */
    searching: text.trim().length > 0,
    text: text.trim(),
  };
}
