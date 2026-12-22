// In-memory copy of all events, kept in step with IndexedDB. Views subscribe and redraw on change.
import * as db from './db.js';

let events = [];
const subscribers = new Set();
const byNewest = (a, b) => b.ts - a.ts || b.upd - a.upd;
const emit = () => subscribers.forEach((fn) => fn());

export const getEvents = () => events;
export const subscribe = (fn) => {
  subscribers.add(fn);
  return () => subscribers.delete(fn);
};

export async function load() {
  events = await db.allEvents();
  emit();
}

// Rejects when the write fails; memory is only updated after the write succeeded.
export async function save(e) {
  await db.putEvent(e);
  events = [e, ...events.filter((x) => x.id !== e.id)].sort(byNewest);
  emit();
}

export async function remove(id) {
  await db.deleteEvent(id);
  events = events.filter((x) => x.id !== id);
  emit();
}
