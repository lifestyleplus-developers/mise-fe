/**
 * A random version 4 UUID, for an id the app makes itself (a stock entry's
 * `client_key`, TODO B20). It only has to differ from this business's other
 * entries, so Math.random is enough; Hermes has no crypto.randomUUID.
 */
export function newUuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}
