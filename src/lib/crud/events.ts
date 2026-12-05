/**
 * Lists load their data in the browser, so after a create/update/delete we
 * tell them to reload with a window event (no full page refresh needed).
 */
export const DATA_CHANGED_EVENT = "aceschool:data-changed";

export function announceDataChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(DATA_CHANGED_EVENT));
  }
}
