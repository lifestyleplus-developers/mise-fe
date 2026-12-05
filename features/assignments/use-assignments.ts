import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { checklistKeys } from '@/features/checklists/checklist-keys';
import { refreshRunsSoon } from '@/features/home/use-runs';
import { api } from '@/shared/api/client';
import type { OutletAssignment } from '@/shared/api/types';

import { currentMembers } from './team';

/**
 * Every outlet the checklist runs or ran at. Stopped ones come back flagged
 * `is_active: false`, so adding one back can find the people it had.
 */
export function useAssignments(
  checklistId: number,
  { enabled = true }: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: checklistKeys.assignments(checklistId),
    queryFn: () => api.checklists.assignments(checklistId),
    enabled,
  });
}

/**
 * Starting or stopping an outlet changes the cards on the Checklists tab and
 * Home's runs. Both are refetched; Home again once the server has made the
 * new outlet's runs.
 */
function useRefreshAfterAssignmentChange(checklistId: number) {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({
      queryKey: checklistKeys.assignments(checklistId),
    });
    void queryClient.invalidateQueries({ queryKey: checklistKeys.lists });
    refreshRunsSoon(queryClient);
    void queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
  };
}

/**
 * Adds one outlet, or switches a stopped one back on, with its Checklist
 * Managers, in one save. Fails now rather than pausing offline: a save that
 * hangs invisibly is worse than "Couldn't save", which can be tapped again.
 */
export function useAddOutletWithManagers(checklistId: number) {
  const queryClient = useQueryClient();
  const refresh = useRefreshAfterAssignmentChange(checklistId);
  return useMutation({
    mutationFn: (request: { outletId: number; managerIds: number[] }) =>
      api.checklists.addWithManagers(checklistId, {
        outlet_id: request.outletId,
        cl_admin_ids: request.managerIds,
      }),
    networkMode: 'always',
    onSuccess: ({ assignment, members }) => {
      // The platform answers with the team as it now stands.
      queryClient.setQueryData(
        checklistKeys.members(assignment.id),
        currentMembers(members),
      );
      void queryClient.invalidateQueries({
        queryKey: checklistKeys.pastMembers(assignment.id),
      });
      refresh();
    },
  });
}

/** Untick one outlet: history stays, no further runs. */
export function useStopAssignment(checklistId: number) {
  const queryClient = useQueryClient();
  const refresh = useRefreshAfterAssignmentChange(checklistId);
  return useMutation({
    mutationFn: (assignmentId: number) =>
      api.assignments.deactivate(assignmentId),
    networkMode: 'always',
    onSuccess: (_result, assignmentId) => {
      queryClient.setQueryData<OutletAssignment[]>(
        checklistKeys.assignments(checklistId),
        (rows) =>
          rows?.map((row) =>
            row.id === assignmentId ? { ...row, is_active: false } : row,
          ),
      );
      refresh();
    },
  });
}

/**
 * Stops one assignment when only its id is known, as on the team screen: the
 * checklist it belongs to is not in hand, so every checklist's cache is
 * refreshed rather than one.
 */
export function useStopRunning(assignmentId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.assignments.deactivate(assignmentId),
    networkMode: 'always',
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['checklist'] });
      void queryClient.invalidateQueries({ queryKey: checklistKeys.lists });
      void queryClient.invalidateQueries({ queryKey: ['runs'] });
      void queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
    },
  });
}
