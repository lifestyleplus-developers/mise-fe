import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';

import { api } from '@/shared/api/client';
import type { Outlet, UpdateOutletRequest } from '@/shared/api/types';

const OUTLETS_KEY = ['outlets'] as const;

/**
 * The platform's order, name then id (`GET /outlets`). A new or renamed outlet
 * is put in its place at once rather than left where it was (TODO B38).
 */
function byName(list: Outlet[]): Outlet[] {
  return [...list].sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);
}

/** Every outlet, archived included; the screen filters. */
export function useOutlets() {
  return useQuery({ queryKey: OUTLETS_KEY, queryFn: () => api.outlets.list() });
}

/** One outlet, shown at once from the list cache when it has it. */
export function useOutlet(id: number) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: [...OUTLETS_KEY, id],
    queryFn: () => api.outlets.get(id),
    initialData: () =>
      queryClient.getQueryData<Outlet[]>(OUTLETS_KEY)?.find((o) => o.id === id),
    initialDataUpdatedAt: () =>
      queryClient.getQueryState(OUTLETS_KEY)?.dataUpdatedAt,
  });
}

/**
 * Asks the platform for the list again, so its own order (its collation can
 * differ from the phone's) is the one that stays. Only the list, not each
 * outlet's own entry.
 */
function refetchList(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: OUTLETS_KEY, exact: true });
}

/** Writes a changed outlet into both caches. */
function useStoreOutlet() {
  const queryClient = useQueryClient();
  return (outlet: Outlet) => {
    queryClient.setQueryData<Outlet[]>(
      OUTLETS_KEY,
      (list) =>
        list && byName(list.map((o) => (o.id === outlet.id ? outlet : o))),
    );
    queryClient.setQueryData([...OUTLETS_KEY, outlet.id], outlet);
    void refetchList(queryClient);
  };
}

/**
 * These fail now rather than pause offline: a save that hangs invisibly is
 * worse than one that says "Couldn't save" and can be tapped again.
 */
export function useCreateOutlet() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => api.outlets.create({ name }),
    networkMode: 'always',
    onSuccess: (outlet) => {
      queryClient.setQueryData<Outlet[]>(
        OUTLETS_KEY,
        (list) => list && byName([...list, outlet]),
      );
      queryClient.setQueryData([...OUTLETS_KEY, outlet.id], outlet);
      void refetchList(queryClient);
    },
  });
}

/** The identity carries which outlets have modules on, so it is refetched. */
function useRefreshIdentity() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
}

export function useUpdateOutlet(id: number) {
  const storeOutlet = useStoreOutlet();
  const refreshIdentity = useRefreshIdentity();
  return useMutation({
    mutationFn: (patch: UpdateOutletRequest) => api.outlets.update(id, patch),
    networkMode: 'always',
    onSuccess: (outlet, patch) => {
      storeOutlet(outlet);
      if (
        patch.attendance_enabled !== undefined ||
        patch.spot_checks_enabled !== undefined
      ) {
        void refreshIdentity();
      }
    },
  });
}

export function useArchiveOutlet(id: number) {
  const storeOutlet = useStoreOutlet();
  const refreshIdentity = useRefreshIdentity();
  return useMutation({
    mutationFn: () => api.outlets.archive(id),
    networkMode: 'always',
    onSuccess: (outlet) => {
      storeOutlet(outlet);
      void refreshIdentity();
    },
  });
}
