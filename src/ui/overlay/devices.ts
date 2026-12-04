import type { DeviceProfile } from '../../core/types';
import { mergeDeviceDb } from '../../core/devices/merge';
import type { OverlayCopy } from './copy';

export interface DeviceGroup {
  label: string;
  devices: DeviceProfile[];
}

/** Built-in and valid custom devices, grouped the way the overlay and the popup list them. */
export function overlayDeviceGroups(customDevices: DeviceProfile[], copy: OverlayCopy): { all: DeviceProfile[]; groups: DeviceGroup[] } {
  const { devices } = mergeDeviceDb(customDevices);
  const pick = (test: (d: DeviceProfile) => boolean) => devices.filter(test);
  const groups: DeviceGroup[] = [
    { label: copy.phones, devices: pick(d => !d.custom && d.category === 'phone') },
    { label: copy.tablets, devices: pick(d => !d.custom && d.category === 'tablet') },
    { label: copy.other, devices: pick(d => !d.custom && !['phone', 'tablet'].includes(d.category)) },
    { label: copy.custom, devices: pick(d => !!d.custom) },
  ].filter(group => group.devices.length > 0);
  return { all: devices, groups };
}

export function findDevice(all: DeviceProfile[], id: string): DeviceProfile {
  return all.find(d => d.id === id) ?? all.find(d => d.category === 'phone') ?? all[0]!;
}
