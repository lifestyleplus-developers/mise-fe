import { saveFailedText } from '@/shared/api/failure-text';
import { classifySaveError } from '@/features/outlets/outlet-errors';
import { useOutletNotice } from '@/features/outlets/outlet-notice';
import { useCreateOutlet } from '@/features/outlets/use-outlets';
import { FormSheet } from '@/shared/components/form-sheet';
import { Banner } from '@/shared/components/ui/banner';
import { TextField } from '@/shared/components/ui/text-field';
import { useT } from '@/shared/i18n';
import * as React from 'react';
import { View } from 'react-native';

type AddOutletSheetProps = { visible: boolean; onClose: () => void };

/** The "New outlet" sheet: a name, Save and Cancel. */
export function AddOutletSheet({ visible, onClose }: AddOutletSheetProps) {
  const t = useT();
  const create = useCreateOutlet();
  const setNotice = useOutletNotice((state) => state.setNotice);
  const [name, setName] = React.useState('');

  const failure = create.isError ? classifySaveError(create.error) : null;
  const trimmed = name.trim();

  function close() {
    setName('');
    create.reset();
    onClose();
  }

  function save() {
    if (!trimmed || create.isPending) return;
    create.mutate(trimmed, {
      onSuccess: () => {
        setNotice({ kind: 'added', name: trimmed });
        close();
      },
    });
  }

  return (
    <FormSheet
      visible={visible}
      title={t('outlets.new')}
      onClose={close}
      onSubmit={save}
      isSubmitting={create.isPending}
      submitDisabled={!trimmed}
    >
      {failure && failure !== 'name-taken' ? (
        <Banner tone="error" message={saveFailedText(create.error, t)} />
      ) : null}
      <View>
        <TextField
          label={t('outlets.name')}
          value={name}
          onChangeText={(value) => {
            setName(value);
            create.reset();
          }}
          onSubmitEditing={save}
          returnKeyType="done"
          autoFocus
          className={
            failure === 'name-taken' ? 'border-destructive' : undefined
          }
        />
        {failure === 'name-taken' ? (
          <Banner tone="error" message={t('outlets.name-taken')} />
        ) : null}
      </View>
    </FormSheet>
  );
}
