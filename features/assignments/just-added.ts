import { create } from 'zustand';

type JustAdded = {
  /** Checklist id → outlets added to it in this session, so their row can say when the first run is. */
  byChecklist: Record<number, number[]>;
  mark: (checklistId: number, outletId: number) => void;
};

/**
 * Outlets just added from the managers list, for the outlets screen behind it.
 * Kept in memory only: after a restart a row says who runs it, as any other.
 */
export const useJustAdded = create<JustAdded>((set) => ({
  byChecklist: {},
  mark: (checklistId, outletId) =>
    set((state) => ({
      byChecklist: {
        ...state.byChecklist,
        [checklistId]: [
          ...(state.byChecklist[checklistId] ?? []).filter(
            (id) => id !== outletId,
          ),
          outletId,
        ],
      },
    })),
}));
