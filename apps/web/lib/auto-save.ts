/** How long after the last edit the canvas saves. */
export const PAUSE = 2000;
export type SaveResult = { revision?: number; error?: string };

/**
 * Saves what's edited once it's been left alone for a while, one save at a time. An edit made during a save goes into
 * the next one. One that's refused or fails waits for the next edit, or for `save`.
 */
export function autoSaver<D, R extends SaveResult>({ send, busy, done, blocked = () => false, wait = PAUSE, again = 300 }: {
  send: (doc: D) => Promise<R>;
  busy: (is: boolean) => void;
  /** `sent` is what was saved, which may no longer be the latest. */
  done: (sent: D, result: R | { error: string; revision?: undefined }) => void;
  /** They're in the middle of something, such as a drag. */
  blocked?: () => boolean;
  wait?: number;
  again?: number;
}) {
  let doc: D | undefined, pending = false, running: Promise<void> | undefined, soon = false, timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => clearTimeout(timer);
  const arm = (ms = wait) => {
    stop();
    if (pending && !running) timer = setTimeout(() => (blocked() ? arm(again) : void save()), ms);
  };
  /** Now, whatever it's waiting for. */
  function save(latest = doc): Promise<void> {
    stop();
    doc = latest;
    if (running) { pending = soon = true; return running; }
    if (doc === undefined) return Promise.resolve();
    const sent = doc;
    pending = soon = false;
    busy(true);
    running = send(sent).catch(() => ({ error: "Can’t reach the server." })).then((result) => {
      running = undefined;
      busy(false);
      done(sent, result as R);
      if (pending) { if (soon) void save(); else arm(); }
    });
    return running;
  }
  return {
    save, stop,
    /** The designer changed it. */
    edited(next: D) { if (next !== doc) { doc = next; pending = true; } arm(); },
    /** It's as it was saved, or as it was opened: nothing to save. */
    rest(as: D) { doc = as; pending = soon = false; stop(); },
    /** They're leaving: what waits is saved at once. */
    flush() { if (pending) void save(); },
  };
}
