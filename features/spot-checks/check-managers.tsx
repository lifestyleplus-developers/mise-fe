import { failureReason } from '@/shared/api/failure-text';
import { useUsers } from '@/features/users/use-users';
import type { SpotCheckManager } from '@/shared/api/types';
import { Avatar } from '@/shared/components/avatar';
import { FormSheet } from '@/shared/components/form-sheet';
import { SearchField } from '@/shared/components/search-field';
import { Skeleton, SkeletonRows } from '@/shared/components/skeleton';
import { Banner } from '@/shared/components/ui/banner';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { format, useT } from '@/shared/i18n';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import { cn } from '@/shared/lib/utils';
import { Check, Plus } from 'lucide-react-native';
import * as React from 'react';
import { Pressable, View } from 'react-native';

import { classifyAreaError } from './area-errors';
import { FoldButtons } from './landing-parts';
import {
  useAppointSpotCheckManager,
  useRemoveSpotCheckManager,
  useSpotCheckManagers,
} from './use-spot-check-managers';

type CheckManagersProps = {
  outletId: number;
  /** Read-only: the role was lost. */
  disabled: boolean;
  /** The list is known, so the screen can warn when it is empty. */
  onKnown?: (managers: readonly SpotCheckManager[]) => void;
  /** A refusal that means the screen cannot go on. */
  onLocked: () => void;
  /** Show at most this many people, the rest behind "Show N more". */
  fold?: number;
  /** Where the card sits, so the screen can scroll back to it. */
  onLayout?: (y: number) => void;
  /** "See less" was pressed. */
  onCollapse?: () => void;
};

/**
 * Who takes spot checks at this outlet (not per check): the people told when any
 * check here is revealed. Add opens a sheet to tick and untick people; Save sends
 * the changes.
 */
export function CheckManagers({
  outletId,
  disabled,
  onKnown,
  onLocked,
  fold,
  onLayout,
  onCollapse,
}: CheckManagersProps) {
  const t = useT();
  const managers = useSpotCheckManagers(outletId);
  const [picking, setPicking] = React.useState(false);
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    if (managers.data) onKnown?.(managers.data);
  }, [managers.data, onKnown]);

  const people = managers.data ?? [];
  const folded = fold !== undefined && !open && people.length > fold;
  const shown = folded ? people.slice(0, fold) : people;

  return (
    <View
      className="mx-4 mb-5"
      onLayout={(event) => onLayout?.(event.nativeEvent.layout.y)}
    >
      <View className="flex-row items-center justify-between gap-2 px-1 pb-2">
        <Text
          accessibilityRole="header"
          className="font-sans-semibold text-[13px]"
        >
          {t('spot.managers')}
        </Text>
        {disabled || managers.isPending ? null : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('spot.add-manager')}
            onPress={() => setPicking(true)}
            className="border-input-edge bg-card active:bg-accent min-h-9 flex-row items-center gap-1 rounded-full border px-3"
          >
            <Plus className="text-foreground size-[15px]" />
            <Text className="font-sans-semibold text-[13px]">
              {t('spot.add')}
            </Text>
          </Pressable>
        )}
      </View>

      {managers.isPending ? (
        <Skeleton className="h-14 rounded-3xl" />
      ) : (
        <View className="shadow-card border-border bg-card overflow-hidden rounded-3xl border">
          {people.length > 0 ? (
            shown.map((person, index) => (
              <View
                key={person.id}
                className={cn(
                  'min-h-14 flex-row items-center gap-3 px-4 py-2',
                  index > 0 && 'border-border border-t',
                )}
              >
                <Avatar name={person.full_name} />
                <Text className="font-sans-medium min-w-0 flex-1 text-[15px] leading-snug">
                  {person.full_name}
                </Text>
                <Text className="text-muted-foreground text-[13px]">
                  {`@${person.username}`}
                </Text>
              </View>
            ))
          ) : (
            <Text className="text-muted-foreground p-4 text-[14px] leading-snug">
              {t('spot.no-managers-yet')}
            </Text>
          )}
        </View>
      )}
      {fold !== undefined && people.length > fold ? (
        <FoldButtons
          more={
            folded
              ? {
                  label: format(t('spot.show-more-n'), {
                    n: String(people.length - fold),
                  }),
                  onPress: () => setOpen(true),
                }
              : undefined
          }
          less={
            open
              ? {
                  label: t('spot.see-less'),
                  onPress: () => {
                    setOpen(false);
                    onCollapse?.();
                  },
                }
              : undefined
          }
        />
      ) : null}

      {picking ? (
        <ManagersSheet
          outletId={outletId}
          current={people}
          onClose={() => setPicking(false)}
          onLocked={() => {
            setPicking(false);
            onLocked();
          }}
        />
      ) : null}
    </View>
  );
}

type Person = { id: number; full_name: string; username: string };

/**
 * Tick the people who should be Spot-check Managers here. The current ones come
 * first, in their order when the sheet opened, so rows don't jump while ticking.
 * Save sends one add or remove per change, one after another. If any fail, the
 * sheet stays open with those people marked, and Save tries the rest again.
 */
function ManagersSheet({
  outletId,
  current,
  onClose,
  onLocked,
}: {
  outletId: number;
  current: readonly SpotCheckManager[];
  onClose: () => void;
  onLocked: () => void;
}) {
  const t = useT();
  const appoint = useAppointSpotCheckManager(outletId);
  const remove = useRemoveSpotCheckManager(outletId);
  // Who is a manager on the platform, as far as this sheet knows: the list it
  // opened with, then each change that saved.
  const [saved, setSaved] = React.useState(
    () => new Set(current.map((p) => p.id)),
  );
  const [ticked, setTicked] = React.useState(
    () => new Set(current.map((p) => p.id)),
  );
  const [failedReason, setFailedReason] = React.useState<string>();
  const [failedIds, setFailedIds] = React.useState<ReadonlySet<number>>(
    new Set(),
  );
  const [saving, setSaving] = React.useState(false);
  const [search, setSearch] = React.useState('');
  const query = search.trim();
  const users = useUsers({
    isActive: true,
    search: useDebouncedValue(query),
  });

  // Taken once: a save refetches the managers, and the rows must not move.
  const [first] = React.useState(() => [...current]);
  const firstIds = new Set(first.map((p) => p.id));
  const others: Person[] = (users.data?.pages ?? [])
    .flatMap((page) => page.results)
    .filter((person) => !firstIds.has(person.id));
  const matches = (person: Person) =>
    query === '' ||
    `${person.full_name} ${person.username}`
      .toLowerCase()
      .includes(query.toLowerCase());
  const rows: Person[] = [...first.filter(matches), ...others];

  const adds = [...ticked].filter((id) => !saved.has(id));
  const removes = [...saved].filter((id) => !ticked.has(id));
  const changes = adds.length + removes.length;

  function flip(id: number) {
    setTicked((before) => {
      const next = new Set(before);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function save() {
    if (changes === 0) {
      onClose();
      return;
    }
    setSaving(true);
    const nowSaved = new Set(saved);
    const failed = new Set<number>();
    let reason: string | undefined;
    const steps: [number, boolean][] = [
      ...adds.map((id): [number, boolean] => [id, true]),
      ...removes.map((id): [number, boolean] => [id, false]),
    ];
    for (const [id, add] of steps) {
      try {
        if (add) {
          await appoint.mutateAsync(id);
          nowSaved.add(id);
        } else {
          await remove.mutateAsync(id);
          nowSaved.delete(id);
        }
      } catch (cause) {
        if (classifyAreaError(cause) === 'forbidden') {
          setSaving(false);
          onLocked();
          return;
        }
        failed.add(id);
        reason ??= failureReason(cause, t);
      }
    }
    setSaved(nowSaved);
    setFailedIds(failed);
    setFailedReason(reason);
    setSaving(false);
    if (failed.size === 0) onClose();
  }

  return (
    <FormSheet
      visible
      title={t('spot.managers')}
      onClose={onClose}
      onSubmit={() => void save()}
      isSubmitting={saving}
      submitLabel={failedIds.size > 0 ? t('common.retry') : t('admin.save')}
    >
      <Text className="text-muted-foreground text-[13px]">
        {format(t('spot.n-selected'), { n: String(ticked.size) })}
      </Text>
      <SearchField
        value={search}
        onChange={setSearch}
        placeholder={t('people.search')}
        clearLabel={t('users.clear')}
      />
      {failedIds.size > 0 ? (
        <Banner
          tone="error"
          message={`${t('spot.managers-not-saved')} ${failedReason ?? t('common.offline')}`}
        />
      ) : null}
      {users.isPending && rows.length === 0 ? (
        <SkeletonRows count={4} />
      ) : (
        <View className="border-border overflow-hidden rounded-2xl border">
          {rows.map((person, index) => {
            const on = ticked.has(person.id);
            const failed = failedIds.has(person.id);
            return (
              <Pressable
                key={person.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on, disabled: saving }}
                accessibilityLabel={person.full_name}
                disabled={saving}
                onPress={() => flip(person.id)}
                className={cn(
                  'active:bg-accent min-h-14 flex-row items-center gap-3 px-4 py-2',
                  index > 0 && 'border-border border-t',
                )}
              >
                <Avatar name={person.full_name} />
                <View className="min-w-0 flex-1">
                  <Text className="font-sans-medium text-[15px]">
                    {person.full_name}
                  </Text>
                  <Text
                    className={cn(
                      'text-[12px]',
                      failed
                        ? 'text-destructive font-sans-semibold'
                        : 'text-muted-foreground',
                    )}
                  >
                    {failed ? t('spot.not-saved') : `@${person.username}`}
                  </Text>
                </View>
                <View
                  className={cn(
                    'size-6 shrink-0 items-center justify-center rounded-lg border-2',
                    on
                      ? 'border-primary bg-primary'
                      : 'border-input-edge bg-card',
                  )}
                >
                  {on ? (
                    <Check className="text-primary-foreground size-4" />
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
      {users.isError ? (
        <Banner tone="error" message={t('common.offline')} />
      ) : null}
      {users.hasNextPage ? (
        <Button
          variant="outline"
          className="w-full"
          disabled={users.isFetchingNextPage}
          onPress={() => void users.fetchNextPage()}
        >
          <Text>{t('spot.load-more')}</Text>
        </Button>
      ) : null}
    </FormSheet>
  );
}
