// "My saved items": a reusable list of lines Simon types often. Pure helpers, no storage here.
import { mapUnit } from "./format.js";

export const LIBRARY_FORMAT = "momo-saved-items-v1";

export function libraryKey(description, unit) {
  return `${String(description || "").trim().replace(/\s+/g, " ").toLowerCase()}|${mapUnit(unit)}`;
}

export function cleanItem(raw) {
  const description = String(raw?.description ?? "").trim();
  if (!description) return null;
  const rate = String(raw?.rate ?? "").trim();
  return {
    id: String(raw?.id || (globalThis.crypto?.randomUUID?.() ?? `item-${Date.now()}-${Math.random().toString(16).slice(2)}`)),
    description,
    descriptionZh: String(raw?.descriptionZh ?? "").trim(),
    unit: mapUnit(raw?.unit),
    rate,
    room: String(raw?.room ?? "").trim(),
    section: raw?.section && /^[A-F]$/.test(raw.section) ? raw.section : "F",
    updatedAt: Number(raw?.updatedAt) || Date.now()
  };
}

/** Add an item, or update the rate and details when the same description + unit is already saved. */
export function upsertItem(list, raw) {
  const item = cleanItem(raw);
  if (!item) return { list, item: null, updated: false };
  const key = libraryKey(item.description, item.unit);
  const next = list.slice();
  const index = next.findIndex((entry) => libraryKey(entry.description, entry.unit) === key);
  if (index >= 0) {
    const merged = { ...next[index], ...item, id: next[index].id, updatedAt: Date.now() };
    next[index] = merged;
    return { list: next, item: merged, updated: true };
  }
  next.unshift(item);
  return { list: next, item, updated: false };
}

export function removeItem(list, id) {
  return list.filter((entry) => entry.id !== id);
}

/** Edit one field. If the edit would clash with another saved item, the two are not merged until the next save. */
export function editItem(list, id, field, value) {
  return list.map((entry) => (entry.id === id ? { ...entry, [field]: field === "unit" ? mapUnit(value) : value, updatedAt: Date.now() } : entry));
}

export function findByDescription(list, description) {
  const wanted = String(description || "").trim().replace(/\s+/g, " ").toLowerCase();
  if (!wanted) return null;
  return list.find((entry) => entry.description.trim().replace(/\s+/g, " ").toLowerCase() === wanted) || null;
}

export function exportLibrary(list) {
  return JSON.stringify({ format: LIBRARY_FORMAT, exportedAt: new Date().toISOString(), items: list }, null, 2);
}

/** Merge an exported file into the current list. Same description + unit updates the saved item. */
export function importLibrary(list, text) {
  const data = typeof text === "string" ? JSON.parse(text) : text;
  const incoming = Array.isArray(data) ? data : data?.items;
  if (!Array.isArray(incoming)) throw new Error("This file is not a saved-items list.");
  let next = list.slice();
  let added = 0;
  let updated = 0;
  for (const raw of incoming) {
    const result = upsertItem(next, raw);
    if (!result.item) continue;
    next = result.list;
    if (result.updated) updated += 1;
    else added += 1;
  }
  return { list: next, added, updated };
}
