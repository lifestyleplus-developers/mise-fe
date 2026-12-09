/**
 * How long a fading `Modal` (`animationType="fade"`) takes to finish closing on
 * iOS. Starting a navigation before then can leave the dismissed modal's native
 * view in the way, so the screen shows but ignores touches.
 */
export const MODAL_CLOSE_MS = 350;

/** Runs `action` once a dialog that was just closed has finished closing. */
export function afterModalClose(action: () => void) {
  setTimeout(action, MODAL_CLOSE_MS);
}
