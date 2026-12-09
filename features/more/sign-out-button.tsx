import { useSignOut } from '@/features/auth/use-sign-out';
import { useLanguageSaveState } from '@/features/more/use-set-language';
import { signOutWarning } from '@/features/pending/sign-out-warning';
import { useUnsentWork } from '@/features/pending/use-unsent-work';
import { ConfirmDialog } from '@/shared/components/confirm-dialog';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { useT } from '@/shared/i18n';
import { LogOut, TriangleAlert } from 'lucide-react-native';
import * as React from 'react';
import { View } from 'react-native';

/** Sign out, after a confirm that warns about anything not yet sent. */
export function SignOutButton() {
  const t = useT();
  const { unsaved: languageUnsaved } = useLanguageSaveState();
  // Anything not yet sent is lost on sign-out (FE Spec §6): queued answers,
  // marks, stock entries and changes, and photographs only on this phone.
  const unsentWork = useUnsentWork();
  const unsaved = languageUnsaved || unsentWork.total > 0;
  const signOut = useSignOut();
  const [confirming, setConfirming] = React.useState(false);

  return (
    <View className="mx-4">
      <Button
        variant="outline"
        onPress={() => setConfirming(true)}
        className="border-destructive/50 bg-card min-h-12 w-full px-5"
      >
        <LogOut className="text-destructive-soft-foreground size-[18px]" />
        <Text className="text-destructive-soft-foreground font-sans-semibold text-[15px]">
          {t('settings.sign-out')}
        </Text>
      </Button>

      <ConfirmDialog
        visible={confirming}
        icon={unsaved ? TriangleAlert : LogOut}
        tone={unsaved ? 'warning' : 'neutral'}
        title={t('signout.title')}
        body={
          signOutWarning(unsentWork, t) ??
          (languageUnsaved ? t('signout.queued.language') : undefined)
        }
        safe={{
          label: unsaved ? t('signout.stay') : t('signout.cancel'),
          onPress: () => setConfirming(false),
        }}
        other={{
          label: unsaved ? t('signout.anyway') : t('signout.confirm'),
          onPress: () => {
            setConfirming(false);
            signOut();
          },
        }}
      />
    </View>
  );
}
