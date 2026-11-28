import type { Mutation } from '@tanstack/react-query';

import { format, type MessageKey } from '@/shared/i18n';
import { queryClient } from '@/shared/api/query-client';
import {
  useHeldWrites,
  type HeldWrite,
} from '@/shared/stores/held-writes-store';

// Their defaults (what sends them) are registered where each is defined; a held
// resolve is the one kind no other import here brings in.
import '@/features/issues/use-incident';
import '@/features/pending/late-writes';

/**
 * Writes safe to send twice, so they can stay held until the platform answers: an
 * answer and a mark (a PATCH of the same value), and a stock entry with its
 * `client_key` (the platform drops the repeat, TODO B20). A resolve, a photo, or a
 * stock entry queued before the key existed cannot.
 */
const REPEATABLE = new Set(['run-tasks/answer', 'attendance/mark']);

function repeatable(key: readonly unknown[], variables: unknown): boolean {
  const name = key.join('/');
  if (REPEATABLE.has(name)) return true;
  return (
    name === 'inventory/record' &&
    Boolean(
      (variables as { request?: { client_key?: string } } | undefined)?.request
        ?.client_key,
    )
  );
}

const keyOf = (key: readonly unknown[]) => key.join('/');

function sameWrite(
  item: HeldWrite,
  key: readonly unknown[] | undefined,
  variables: unknown,
): boolean {
  return (
    key !== undefined &&
    keyOf(item.mutationKey) === keyOf(key) &&
    JSON.stringify(item.variables) === JSON.stringify(variables)
  );
}

function unsettled(
  mutation: Mutation<unknown, Error, unknown, unknown>,
): boolean {
  return mutation.state.status === 'pending';
}

/**
 * A repeatable held write leaves the store only once the platform has answered
 * it, saved or refused, whichever mutation sent it: the one sent below, or one
 * restored from the phone after the app died while it was on its way (TODO B32).
 */
queryClient.getMutationCache().subscribe((event) => {
  if (event.type !== 'updated') return;
  const { mutation } = event;
  const { status, variables } = mutation.state;
  if (status !== 'success' && status !== 'error') return;
  const key = mutation.options.mutationKey;
  if (!key || !repeatable(key, variables)) return;
  useHeldWrites.getState().remove((item) => sameWrite(item, key, variables));
});

/**
 * This person is signed in again: send what they were holding.
 *
 * An answer or a mark stays in the store until the platform answers, so one the
 * app dies while sending goes again at the next sign-in, never lost (FE Spec §6:
 * "never loses what the user just tapped"); one already on its way is not sent a
 * second time. Every other kind is taken out before it is sent, so it is never
 * sent twice, at the cost of being lost if the app dies mid-send (TODO B20).
 * A write the window has since closed on is refused as any late write is, and
 * the person is told.
 */
export function sendHeldWrites(userId: number): void {
  const store = useHeldWrites.getState();
  const mine = store.items.filter((item) => item.ownerId === userId);
  const once = mine.filter(
    (item) => !repeatable(item.mutationKey, item.variables),
  );
  if (once.length > 0) store.remove((item) => once.includes(item));

  const going = queryClient.getMutationCache().getAll().filter(unsettled);
  for (const item of mine) {
    if (
      repeatable(item.mutationKey, item.variables) &&
      going.some((mutation) =>
        sameWrite(item, mutation.options.mutationKey, mutation.state.variables),
      )
    ) {
      continue;
    }
    const mutation = queryClient.getMutationCache().build(queryClient, {
      ...queryClient.defaultMutationOptions({
        mutationKey: [...item.mutationKey],
      }),
      networkMode: 'online',
      meta: { detail: item.detail },
    });
    void mutation.execute(item.variables).catch(() => undefined);
  }
}

/**
 * The message for Home when someone else signs in on a phone that holds this
 * person's answers (`otherUserSignedIn`): only for the same business, and only
 * when the held work is all answers, the one kind the design words.
 */
export function heldNotice(
  businessId: number,
  userId: number,
  t: (key: MessageKey) => string,
): string | null {
  const others = useHeldWrites
    .getState()
    .items.filter(
      (item) => item.businessId === businessId && item.ownerId !== userId,
    );
  if (others.length === 0) return null;
  const ownerId = others[0].ownerId;
  const theirs = others.filter((item) => item.ownerId === ownerId);
  const answers = theirs.filter(
    (item) => item.mutationKey.join('/') === 'run-tasks/answer',
  );
  if (answers.length !== theirs.length) return null;
  return format(
    t(answers.length === 1 ? 'queue.kept.one' : 'queue.kept.many'),
    { name: theirs[0].ownerName, n: String(answers.length) },
  );
}

const KIND_OF_KEY: Record<
  string,
  'answers' | 'marks' | 'stock' | 'photos' | 'changes'
> = {
  'run-tasks/answer': 'answers',
  'attendance/mark': 'marks',
  'inventory/record': 'stock',
  'spot-checks/photo': 'photos',
  'incidents/resolve': 'changes',
};

/**
 * What Login says it is holding for someone who comes back after their session
 * ended ("3 answers on this phone are waiting to be sent"). Null when nothing is
 * held. Answers have their own wording; every other kind uses the pending line's.
 */
export function heldLine(
  items: readonly { mutationKey: readonly unknown[] }[],
  t: (key: MessageKey) => string,
): string | null {
  if (items.length === 0) return null;
  const kinds = new Set(
    items.map((item) => KIND_OF_KEY[item.mutationKey.join('/')]),
  );
  const n = String(items.length);
  const many = items.length === 1 ? 'one' : 'many';
  if (kinds.size > 1) return format(t('queue.line.mixed'), { n });
  const [kind] = [...kinds];
  const key =
    kind === 'answers' ? `login.waiting.${many}` : `queue.line.${kind}.${many}`;
  return format(t(key as MessageKey), { n });
}
