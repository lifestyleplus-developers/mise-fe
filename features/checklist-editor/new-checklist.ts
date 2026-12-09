import {
  EMPTY_FORM,
  normalizeForm,
  toRequest,
  type ScheduleForm,
} from '@/features/checklist-editor/schedule-form';
import {
  toCreateRequest,
  type TaskForm,
} from '@/features/checklist-editor/task-form';
import type { CreateChecklistWithSetupRequest } from '@/shared/api/types';
import { create } from 'zustand';

/** An outlet picked for the new checklist, with the managers ticked for it. */
export type PickedOutlet = { outletId: number; managerIds: number[] };

/** A task written for the new checklist. `key` stays the same while it is moved or edited. */
export type DraftTask = { key: number; form: TaskForm };

type NewChecklistState = {
  form: ScheduleForm;
  outlets: PickedOutlet[];
  tasks: DraftTask[];
  /** The next task's key. */
  nextKey: number;
  /** "Create checklist" was refused: the window runs into the next run. Cleared by any schedule edit. */
  conflict: boolean;
  setForm: (form: ScheduleForm) => void;
  setConflict: () => void;
  /** Adds the outlet, or replaces its managers when it is already picked. */
  pickOutlet: (outlet: PickedOutlet) => void;
  removeOutlet: (outletId: number) => void;
  addTask: (form: TaskForm) => void;
  updateTask: (key: number, form: TaskForm) => void;
  removeTask: (key: number) => void;
  /** Every task's key, once, in the new order. */
  reorderTasks: (keys: number[]) => void;
  /** Empties it: after the checklist is created, or thrown away. */
  clear: () => void;
};

const EMPTY = {
  form: EMPTY_FORM,
  outlets: [] as PickedOutlet[],
  tasks: [] as DraftTask[],
  nextKey: 1,
  conflict: false,
};

/**
 * The new checklist while it is being written: its name and schedule, its
 * outlets with their managers, and its tasks. Nothing reaches the platform
 * until "Create checklist" sends it all at once. Kept in memory only: closing
 * the app loses it, without a warning.
 */
export const useNewChecklist = create<NewChecklistState>((set) => ({
  ...EMPTY,
  setForm: (form) => set({ form, conflict: false }),
  setConflict: () => set({ conflict: true }),
  pickOutlet: (outlet) =>
    set((state) => ({
      outlets: state.outlets.some((o) => o.outletId === outlet.outletId)
        ? state.outlets.map((o) =>
            o.outletId === outlet.outletId ? outlet : o,
          )
        : [...state.outlets, outlet],
    })),
  removeOutlet: (outletId) =>
    set((state) => ({
      outlets: state.outlets.filter((o) => o.outletId !== outletId),
    })),
  addTask: (form) =>
    set((state) => ({
      tasks: [...state.tasks, { key: state.nextKey, form }],
      nextKey: state.nextKey + 1,
    })),
  updateTask: (key, form) =>
    set((state) => ({
      tasks: state.tasks.map((task) =>
        task.key === key ? { key, form } : task,
      ),
    })),
  removeTask: (key) =>
    set((state) => ({ tasks: state.tasks.filter((task) => task.key !== key) })),
  reorderTasks: (keys) =>
    set((state) => {
      const byKey = new Map(state.tasks.map((task) => [task.key, task]));
      const tasks = keys.flatMap((key) => {
        const task = byKey.get(key);
        return task ? [task] : [];
      });
      // Only a full reordering of the same tasks is taken.
      return tasks.length === state.tasks.length ? { tasks } : {};
    }),
  clear: () => set(EMPTY),
}));

/** True when anything was filled in: leaving then asks "Discard this checklist?". */
export function hasDraft(
  state: Pick<NewChecklistState, 'form' | 'outlets' | 'tasks'>,
): boolean {
  return (
    // The opening time starts at the current time, so it alone is not a draft.
    JSON.stringify(normalizeForm({ ...state.form, start: null })) !==
      JSON.stringify(normalizeForm(EMPTY_FORM)) ||
    state.outlets.length > 0 ||
    state.tasks.length > 0
  );
}

/** What "Create checklist" sends. Only call on a sound form with at least one task. */
export function toSetupRequest(
  state: Pick<NewChecklistState, 'form' | 'outlets' | 'tasks'>,
): CreateChecklistWithSetupRequest {
  return {
    ...toRequest(state.form),
    tasks: state.tasks.map((task) => toCreateRequest(task.form)),
    outlets: state.outlets.map((outlet) => ({
      outlet_id: outlet.outletId,
      cl_admin_ids: outlet.managerIds,
    })),
  };
}
