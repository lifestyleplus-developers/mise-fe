import { useRouter } from 'expo-router';
import { TriangleAlert } from 'lucide-react-native';
import * as React from 'react';
import { Modal, Pressable, View } from 'react-native';

import { api } from '@/shared/api/client';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { format, useT } from '@/shared/i18n';
import { afterModalClose } from '@/shared/lib/after-modal-close';
import { ToastHost } from '@/shared/components/toast/toast-host';

export type PoolKind = 'STAFF' | 'AREA';

/**
 * Whether a check of this kind has nobody or nowhere to pick from at the outlet: no
 * one active on its roster, or no area that can be picked. A read that fails says
 * nothing, so it is never taken as empty and never blocks anyone.
 */
export async function poolIsEmpty(
  kind: PoolKind,
  outletId: number,
): Promise<boolean> {
  try {
    if (kind === 'STAFF') {
      const page = await api.staff.list({
        outletId,
        search: '',
        includeArchived: false,
        page: 1,
        pageSize: 1,
      });
      return page.count === 0;
    }
    const page = await api.spotChecks.areas({
      outletId,
      includeArchived: false,
      page: 1,
      pageSize: 100,
    });
    return (
      page.next === null &&
      !page.results.some((area) => area.is_eligible && !area.is_archived)
    );
  } catch {
    return false;
  }
}

/** The screen where the missing people or areas are added, on this outlet. */
export function useFixPool(outletId: number) {
  const router = useRouter();
  const target = React.useCallback(
    (kind: PoolKind) =>
      kind === 'STAFF'
        ? {
            pathname: '/attendance/roster' as const,
            params: { outlet: String(outletId) },
          }
        : {
            pathname: '/spot-checks/areas' as const,
            params: { outlet: String(outletId) },
          },
    [outletId],
  );
  return {
    /** Open it on top of the current screen, which stays underneath. */
    open: (kind: PoolKind) => router.push(target(kind)),
    /** Open it in place of the current screen, which is finished with. */
    replace: (kind: PoolKind) => router.replace(target(kind)),
  };
}

/**
 * "This check can't run yet": the roster or the areas are empty. One button goes to
 * the screen that fixes it, the other says OK and goes on. Tapping outside only
 * closes it.
 */
export function EmptyPoolDialog({
  kind,
  outletName,
  onFix,
  onOkay,
  onClose,
}: {
  /** `null` keeps it closed. */
  kind: PoolKind | null;
  outletName: string;
  onFix: () => void;
  onOkay: () => void;
  onClose: () => void;
}) {
  const t = useT();
  // Keep the words while it fades, so the text does not blank out as it closes.
  const [shown, setShown] = React.useState<PoolKind>('STAFF');
  if (kind && kind !== shown) setShown(kind);
  const staff = shown === 'STAFF';
  return (
    <Modal
      visible={kind !== null}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        className="bg-scrim flex-1 items-center justify-center px-5"
        onPress={onClose}
      >
        <Pressable
          accessibilityViewIsModal
          onPress={() => {}}
          className="border-border bg-card w-full max-w-sm items-center rounded-[1.75rem] border p-6"
        >
          <View className="bg-warning-soft mb-4 size-12 items-center justify-center rounded-full">
            <TriangleAlert className="text-warning-soft-foreground size-6" />
          </View>
          <Text
            variant="h3"
            className="text-center text-[22px] leading-tight"
            accessibilityRole="header"
          >
            {format(
              t(staff ? 'spot.pool-staff-title' : 'spot.pool-area-title'),
              {
                outlet: outletName,
              },
            )}
          </Text>
          <Text className="mt-2 text-center text-[14px] leading-snug">
            {t(staff ? 'spot.pool-staff-body' : 'spot.pool-area-body')}
          </Text>
          <View className="mt-6 w-full flex-row gap-2">
            <Button
              onPress={onFix}
              className="h-auto min-h-11 flex-1 px-3 py-2"
            >
              <Text className="font-sans-semibold text-center text-[14px]">
                {t(staff ? 'spot.pool-add-staff' : 'spot.pool-add-areas')}
              </Text>
            </Button>
            <Button
              variant="outline"
              onPress={onOkay}
              className="h-auto min-h-11 flex-1 px-3 py-2"
            >
              <Text className="font-sans-semibold text-center text-[14px]">
                {t('spot.pool-okay')}
              </Text>
            </Button>
          </View>
        </Pressable>
      </Pressable>
      <ToastHost />
    </Modal>
  );
}

/**
 * "New check" on a list screen. If the outlet has no one on its roster, the warning
 * comes first: one button goes to the roster, OK opens the form anyway.
 */
export function useNewCheckGate(
  outlet: { id: number; name: string } | undefined,
) {
  const router = useRouter();
  const fix = useFixPool(outlet?.id ?? 0);
  const [warn, setWarn] = React.useState(false);
  const [checking, setChecking] = React.useState(false);

  function openForm() {
    if (!outlet) return;
    router.push({
      pathname: '/spot-checks/checks/new',
      params: { outlet: String(outlet.id) },
    });
  }

  async function start() {
    if (!outlet || checking) return;
    setChecking(true);
    const empty = await poolIsEmpty('STAFF', outlet.id);
    setChecking(false);
    if (empty) setWarn(true);
    else openForm();
  }

  const dialog = (
    <EmptyPoolDialog
      kind={warn ? 'STAFF' : null}
      outletName={outlet?.name ?? ''}
      onFix={() => {
        setWarn(false);
        afterModalClose(() => fix.open('STAFF'));
      }}
      onOkay={() => {
        setWarn(false);
        afterModalClose(openForm);
      }}
      onClose={() => setWarn(false)}
    />
  );
  return { start, dialog };
}
