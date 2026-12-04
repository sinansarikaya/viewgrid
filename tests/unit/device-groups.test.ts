import { describe, expect, it } from 'vitest';
import {
  DEVICE_GROUP_LIMIT,
  DEVICE_GROUP_NAME_MAX,
  duplicateDeviceGroup,
  nextCopyName,
  renameDeviceGroup,
} from '../../src/core/devices/groups';

const groups = { Mobile: ['iphone-13'], Tablet: ['ipad-air'], Desktop: ['desktop-1080p'] };

describe('device groups', () => {
  it('renames a set in place and keeps its devices and order', () => {
    const next = renameDeviceGroup(groups, 'Tablet', '  Tablets  ');
    expect(Object.keys(next)).toEqual(['Mobile', 'Tablets', 'Desktop']);
    expect(next.Tablets).toEqual(['ipad-air']);
  });

  it('refuses a rename onto an existing name, an empty name, or an unknown set', () => {
    expect(renameDeviceGroup(groups, 'Tablet', 'Mobile')).toBe(groups);
    expect(renameDeviceGroup(groups, 'Tablet', '   ')).toBe(groups);
    expect(renameDeviceGroup(groups, 'Missing', 'New')).toBe(groups);
    expect(renameDeviceGroup(groups, 'Tablet', 'Tablet')).toBe(groups);
  });

  it('duplicates a set as a new last entry without changing the original', () => {
    const next = duplicateDeviceGroup(groups, 'Mobile', 'Mobile copy');
    expect(Object.keys(next)).toEqual(['Mobile', 'Tablet', 'Desktop', 'Mobile copy']);
    expect(next['Mobile copy']).toEqual(['iphone-13']);
    next['Mobile copy']!.push('x');
    expect(groups.Mobile).toEqual(['iphone-13']);
  });

  it('refuses to duplicate onto an existing name or from a missing set', () => {
    expect(duplicateDeviceGroup(groups, 'Mobile', 'Tablet')).toBe(groups);
    expect(duplicateDeviceGroup(groups, 'Missing', 'Copy')).toBe(groups);
  });

  it('drops the oldest set when a duplicate would exceed the storage limit', () => {
    const full = Object.fromEntries(Array.from({ length: DEVICE_GROUP_LIMIT }, (_, i) => [`set-${i}`, ['iphone-13']]));
    const next = duplicateDeviceGroup(full, 'set-0', 'copy');
    expect(Object.keys(next)).toHaveLength(DEVICE_GROUP_LIMIT);
    expect(next).not.toHaveProperty('set-0');
    expect(next.copy).toEqual(['iphone-13']);
  });

  it('suggests the first free copy name, even for a name at the length limit', () => {
    expect(nextCopyName(groups, 'Mobile')).toBe('Mobile (2)');
    expect(nextCopyName({ ...groups, 'Mobile (2)': [] }, 'Mobile')).toBe('Mobile (3)');
    const long = 'x'.repeat(DEVICE_GROUP_NAME_MAX);
    const suggestion = nextCopyName({ [`${long.slice(0, DEVICE_GROUP_NAME_MAX - 4)} (2)`]: [] }, long);
    expect(suggestion).toBe(`${long.slice(0, DEVICE_GROUP_NAME_MAX - 4)} (3)`);
    expect(suggestion.length).toBeLessThanOrEqual(DEVICE_GROUP_NAME_MAX);
  });
});
