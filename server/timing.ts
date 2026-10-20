import { AsyncLocalStorage } from "node:async_hooks";
export const requestTiming = new AsyncLocalStorage<{
  external: number;
  queue: number;
  calls: number;
}>();
export function recordExternal(duration: number, queued: number) {
  const timing = requestTiming.getStore();
  if (timing) {
    timing.external += duration;
    timing.queue += queued;
    timing.calls++;
  }
}
