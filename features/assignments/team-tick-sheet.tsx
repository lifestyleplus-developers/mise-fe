import { RoleBadge } from '@/features/assignments/role-badge';
import {
  LOCKING_FAILURES,
  classifyTeamError,
  type TeamFailure,
} from '@/features/assignments/team-errors';
import {
  useAddMember,
  useRemoveMember,
} from '@/features/assignments/use-members';
import { usePeople } from '@/features/assignments/use-people';
import type { AssignmentMember, AssignmentRole } from '@/shared/api/types';
import { Avatar } from '@/shared/components/avatar';
import { RetryBanner } from '@/shared/components/retry-banner';
import { SearchField } from '@/shared/components/search-field';
import { SkeletonRows } from '@/shared/components/skeleton';
import { Banner } from '@/shared/components/ui/banner';
import { BottomSheet } from '@/shared/components/ui/bottom-sheet';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import type { Role } from '@/shared/constants/roles';
import { format, useT } from '@/shared/i18n';
import { THEME } from '@/shared/lib/theme';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import { cn } from '@/shared/lib/utils';
import { useAppliedTheme } from '@/shared/stores/theme-store';
import { Check } from 'lucide-react-native';
import * as React from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';

type TeamTickSheetProps = {
  assignmentId: number;
  /** Which bucket is being edited. */
  role: AssignmentRole;
  title: string;
  /** The caller is an ADMIN or OWNER, which decides how a refusal reads. */
  viewerIsAdmin: boolean;
  /** Everyone on the team now, both buckets. */
  team: readonly AssignmentMember[];
  onClose: () => void;
  /** The changes were saved. */
  onSaved?: () => void;
  /** The change cannot go on: the sheet closes and the screen says why. */
  onLocked?: (failure: TeamFailure) => void;
};

type Row = {
  id: number;
  name: string;
  subline: string;
  tenantRole: Role | null;
  /** On the other bucket: shown greyed out, cannot be ticked. */
  disabled: boolean;
};

function matches(name: string, username: string, search: string) {
  const query = search.trim().toLowerCase();
  return (
    !query ||
    name.toLowerCase().includes(query) ||
    username.toLowerCase().includes(query)
  );
}

/**
 * One bucket of a team as a tick list: the people in it start ticked, everyone
 * else who could join starts unticked. Save adds the newly ticked and takes off
 * the unticked, one request each, and the ticked list is the final set.
 */
export function TeamTickSheet({
  assignmentId,
  role,
  title,
  viewerIsAdmin,
  team,
  onClose,
  onSaved,
  onLocked,
}: TeamTickSheetProps) {
  const t = useT();
  const theme = useAppliedTheme();
  const [search, setSearch] = React.useState('');
  const people = usePeople(assignmentId, useDebouncedValue(search.trim()));
  const add = useAddMember(assignmentId);
  const remove = useRemoveMember(assignmentId);

  // Who is in the bucket as the platform has it; moves forward as steps save.
  const [saved, setSaved] = React.useState(
    () => new Set(team.filter((m) => m.role === role).map((m) => m.user_id)),
  );
  const [ticked, setTicked] = React.useState(() => new Set(saved));
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | undefined>();

  const rows: Row[] = [];
  for (const m of team) {
    if (!matches(m.full_name, m.username, search)) continue;
    // A person who was taken off during this edit leaves the list.
    if (m.role === role) {
      if (!saved.has(m.user_id)) continue;
      rows.push({
        id: m.user_id,
        name: m.full_name,
        subline: m.is_active ? `@${m.username}` : t('people.inactive'),
        tenantRole: m.tenant_role,
        disabled: false,
      });
    }
  }
  for (const m of team) {
    if (m.role === role || !matches(m.full_name, m.username, search)) continue;
    rows.push({
      id: m.user_id,
      name: m.full_name,
      subline: t(
        m.role === 'CL_ADMIN' ? 'addout.manager-here' : 'addout.member-here',
      ),
      tenantRole: m.tenant_role,
      disabled: true,
    });
  }
  const onTeam = new Set(team.map((m) => m.user_id));
  for (const page of people.data?.pages ?? []) {
    for (const person of page.results) {
      if (onTeam.has(person.id)) continue;
      rows.push({
        id: person.id,
        name: person.full_name,
        subline: `@${person.username}`,
        tenantRole: person.tenant_role,
        disabled: false,
      });
    }
  }

  const toAdd = [...ticked].filter((id) => !saved.has(id));
  const toRemove = [...saved].filter((id) => !ticked.has(id));
  const changed = toAdd.length + toRemove.length > 0;
  // A team is never left with nobody in a bucket from here.
  const canSave = changed && ticked.size > 0 && !busy;

  function toggle(id: number) {
    setError(undefined);
    setTicked((now) => {
      const next = new Set(now);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  function textFor(failure: TeamFailure, name: string): string {
    switch (failure) {
      case 'conflict':
        return format(t('team.conflict'), { name });
      case 'serverError':
        return t('team.server-error');
      case 'forbiddenManager':
        return t('team.forbidden-manager');
      default:
        return t('out.save-failed');
    }
  }

  async function save() {
    setError(undefined);
    setBusy(true);
    let current: number | null = null;
    try {
      for (const id of toAdd) {
        current = id;
        await add.mutateAsync({ userId: id, role });
        setSaved((now) => new Set(now).add(id));
      }
      for (const id of toRemove) {
        current = id;
        await remove.mutateAsync(id);
        setSaved((now) => {
          const next = new Set(now);
          next.delete(id);
          return next;
        });
      }
      onSaved?.();
      onClose();
    } catch (cause) {
      setBusy(false);
      const failure = classifyTeamError(cause, { role, viewerIsAdmin });
      if (LOCKING_FAILURES.includes(failure)) {
        onClose();
        onLocked?.(failure);
      } else {
        setError(
          textFor(failure, rows.find((row) => row.id === current)?.name ?? ''),
        );
      }
    }
  }

  return (
    <BottomSheet
      visible
      title={title}
      onDismiss={busy ? () => {} : onClose}
      footer={
        <View className="flex-row gap-2">
          <Button className="h-auto flex-1" disabled={!canSave} onPress={save}>
            {busy ? (
              <ActivityIndicator
                size="small"
                color={THEME[theme].primaryForeground}
              />
            ) : null}
            <Text className="shrink text-center">{t('admin.save')}</Text>
          </Button>
          <Button
            variant="outline"
            className="h-auto flex-1"
            disabled={busy}
            onPress={onClose}
          >
            <Text className="shrink text-center">{t('admin.cancel')}</Text>
          </Button>
        </View>
      }
    >
      <View className="mb-3">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder={t('people.search')}
          clearLabel={t('people.clear')}
        />
      </View>
      {error ? (
        <View className="mb-3" accessibilityLiveRegion="polite">
          <Banner tone="error" message={error} />
        </View>
      ) : null}
      {people.isError ? (
        <View className="-mx-4">
          <RetryBanner
            message={t('common.offline')}
            retryLabel={t('common.retry')}
            onRetry={() => void people.refetch()}
          />
        </View>
      ) : null}
      {people.isPending && rows.length === 0 ? (
        <SkeletonRows count={4} />
      ) : rows.length === 0 ? (
        <Text className="text-muted-foreground px-1 py-4 text-center text-[14px] leading-snug">
          {search.trim()
            ? format(t('team.no-result'), { name: search.trim() })
            : t('people.none')}
        </Text>
      ) : (
        <ScrollView
          className="max-h-[340px]"
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={100}
          onScroll={({ nativeEvent: e }) => {
            if (!people.hasNextPage || people.isFetchingNextPage) return;
            if (
              e.layoutMeasurement.height + e.contentOffset.y >=
              e.contentSize.height - 80
            ) {
              void people.fetchNextPage();
            }
          }}
        >
          <View className="border-border bg-card overflow-hidden rounded-3xl border">
            {rows.map((row, index) => {
              const checked = ticked.has(row.id);
              const off = busy || row.disabled;
              return (
                <Pressable
                  key={row.id}
                  accessibilityRole="checkbox"
                  accessibilityLabel={`${row.name}, ${row.subline}`}
                  accessibilityState={{ checked, disabled: off }}
                  disabled={off}
                  onPress={() => toggle(row.id)}
                  className={cn(
                    'min-h-14 flex-row items-center gap-3 px-4 py-2',
                    index > 0 && 'border-border border-t',
                    row.disabled && 'opacity-50',
                    !off && 'active:bg-accent',
                  )}
                >
                  <View
                    className={cn(
                      'size-6 shrink-0 items-center justify-center rounded-lg border-2',
                      checked
                        ? 'border-primary bg-primary'
                        : 'border-input-edge bg-card',
                    )}
                  >
                    {checked ? (
                      <Check className="text-primary-foreground size-4" />
                    ) : null}
                  </View>
                  <Avatar name={row.name} />
                  <View className="min-w-0 flex-1">
                    <View className="flex-row flex-wrap items-center gap-x-2 gap-y-0.5">
                      <Text className="font-sans-medium shrink text-[15px] break-words">
                        {row.name}
                      </Text>
                      {role === 'CL_ADMIN' ? (
                        <RoleBadge role={row.tenantRole} />
                      ) : null}
                    </View>
                    <Text className="text-muted-foreground text-[13px]">
                      {row.subline}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
          {people.isFetchingNextPage ? (
            <View className="items-center py-3">
              <ActivityIndicator size="small" color={THEME[theme].foreground} />
            </View>
          ) : null}
        </ScrollView>
      )}
    </BottomSheet>
  );
}
