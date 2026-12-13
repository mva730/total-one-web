export type ToastPayload = {
  /** Line 1 — what (match / league). */
  title: string;
  /** Line 2 — action taken. */
  detail: string;
};

type Listener = (payload: ToastPayload) => void;

const listeners = new Set<Listener>();

/** Fire-and-forget toast — works even if MatchRow holds a stale callback. */
export const toastBus = {
  show(payload: ToastPayload) {
    listeners.forEach(listener => listener(payload));
  },
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
