import type * as React from 'react';
import { create } from 'zustand';

type ToastTone = 'error' | 'notice' | 'warning';

type Toast = {
  id: string;
  tone: ToastTone;
  message: string;
  detail?: string;
  icon?: React.ComponentType<{ className?: string }>;
  /** Milliseconds before it goes away on its own; null stays until closed. */
  duration: number | null;
  /** Whether a close button is drawn. */
  closable: boolean;
  action?: { label: string; disabled?: boolean; onPress: () => void };
  /** Bumped when the countdown must restart (new text, same toast). */
  version: number;
  /** Makes the whole card tappable (it closes first). */
  onPress?: () => void;
  /** Called when the person closes it or it times out; not when its owner unmounts. */
  onClose?: () => void;
};

type ToastInput = Omit<Toast, 'version'>;

type ToastState = {
  toasts: Toast[];
  /** Host ids, last is the one on top (the root, or the open sheet). */
  hosts: string[];
  upsert: (toast: ToastInput, restart: boolean) => void;
  remove: (id: string) => void;
  /** Closes it as the person would: removes it and tells its owner. */
  close: (id: string) => void;
  addHost: (id: string) => void;
  removeHost: (id: string) => void;
};

const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  hosts: [],
  upsert: (toast, restart) =>
    set((state) => {
      const existing = state.toasts.find((item) => item.id === toast.id);
      if (!existing) {
        return { toasts: [...state.toasts, { ...toast, version: 0 }] };
      }
      const version = restart ? existing.version + 1 : existing.version;
      return {
        toasts: state.toasts.map((item) =>
          item.id === toast.id ? { ...toast, version } : item,
        ),
      };
    }),
  remove: (id) =>
    set((state) => ({ toasts: state.toasts.filter((item) => item.id !== id) })),
  close: (id) => {
    const toast = get().toasts.find((item) => item.id === id);
    if (!toast) return;
    get().remove(id);
    toast.onClose?.();
  },
  addHost: (id) => set((state) => ({ hosts: [...state.hosts, id] })),
  removeHost: (id) =>
    set((state) => ({ hosts: state.hosts.filter((item) => item !== id) })),
}));

let counter = 0;

/**
 * Shows a toast from anywhere (an event handler, a mutation callback).
 * Returns a function that takes it down again. Screens that keep the message
 * in state should use `<Banner>` instead, which raises and removes the toast
 * as it mounts and unmounts.
 */
function showToast(
  input: Partial<Omit<ToastInput, 'id' | 'onClose'>> & { message: string },
): () => void {
  counter += 1;
  const id = `toast-${counter}`;
  const tone = input.tone ?? 'notice';
  useToastStore.getState().upsert(
    {
      id,
      tone,
      duration: tone === 'error' ? 6000 : 4000,
      closable: true,
      ...input,
    },
    false,
  );
  return () => useToastStore.getState().remove(id);
}

export { showToast, useToastStore };
export type { Toast, ToastInput, ToastTone };
