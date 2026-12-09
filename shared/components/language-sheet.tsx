import { OptionList } from '@/shared/components/option-list';
import { BottomSheet } from '@/shared/components/ui/bottom-sheet';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import {
  INTERFACE_LANGUAGES,
  type InterfaceLanguage,
} from '@/shared/constants/languages';
import { useT } from '@/shared/i18n';

type LanguageSheetProps = {
  visible: boolean;
  value: InterfaceLanguage;
  onChange: (language: InterfaceLanguage) => void;
  onClose: () => void;
};

/** The four interface languages; picking one applies it and closes the sheet. */
function LanguageSheet({
  visible,
  value,
  onChange,
  onClose,
}: LanguageSheetProps) {
  const t = useT();
  return (
    <BottomSheet
      visible={visible}
      title={t('language.title')}
      onDismiss={onClose}
      footer={
        <Button variant="outline" className="w-full" onPress={onClose}>
          <Text>{t('admin.cancel')}</Text>
        </Button>
      }
    >
      <OptionList
        value={value}
        options={INTERFACE_LANGUAGES.map(({ code, label }) => ({
          value: code,
          label,
        }))}
        onChange={(language) => {
          onChange(language);
          onClose();
        }}
      />
    </BottomSheet>
  );
}

export { LanguageSheet };
