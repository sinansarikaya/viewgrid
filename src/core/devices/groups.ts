export const DEVICE_GROUP_NAME_MAX = 60;
export const DEVICE_GROUP_LIMIT = 20;

export type DeviceGroups = Record<string, string[]>;

export function normalizeGroupName(name: string): string {
  return name.trim().slice(0, DEVICE_GROUP_NAME_MAX);
}

/**
 * Renames a saved device set, keeping its position in the list.
 * Returns the same object when nothing changes, so callers can skip persisting.
 * A missing source, an empty name, or a name already in use is refused.
 */
export function renameDeviceGroup(groups: DeviceGroups, from: string, to: string): DeviceGroups {
  const next = normalizeGroupName(to);
  if (!next || next === from || !(from in groups) || next in groups) return groups;
  return Object.fromEntries(Object.entries(groups).map(([key, ids]) => (key === from ? [next, ids] : [key, ids])));
}

/**
 * Copies a saved device set under a new name, placed last. The list stays within the storage limit,
 * so when it is full the oldest set is dropped to make room, matching saveDeviceGroup.
 */
export function duplicateDeviceGroup(groups: DeviceGroups, name: string, copyName: string): DeviceGroups {
  const next = normalizeGroupName(copyName);
  if (!next || !(name in groups) || next in groups) return groups;
  return Object.fromEntries([...Object.entries(groups), [next, [...groups[name]!]]].slice(-DEVICE_GROUP_LIMIT));
}

/** Suggests the first free "name (n)" for a copy, so duplicating never silently overwrites. */
export function nextCopyName(groups: DeviceGroups, name: string): string {
  const base = normalizeGroupName(name);
  for (let n = 2; ; n++) {
    const suffix = ` (${n})`;
    const candidate = `${base.slice(0, DEVICE_GROUP_NAME_MAX - suffix.length)}${suffix}`;
    if (!(candidate in groups)) return candidate;
  }
}
