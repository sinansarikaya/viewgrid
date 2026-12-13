import { describe, it, expect } from 'vitest';
import {
  MAX_MOCKUP_PIXELS,
  computeMockupLayout,
  resolveMockupFrameKind,
} from '../../src/core/capture/mockup';
import { BUILTIN_DEVICES } from '../../src/core/devices/builtin';

describe('mockup capture layout', () => {
  it('resolves frame kinds across built-in device categories', () => {
    const se = BUILTIN_DEVICES.find((d) => d.id === 'iphone-se')!;
    const iphone15 = BUILTIN_DEVICES.find((d) => d.id.includes('iphone-15'))!;
    const android = BUILTIN_DEVICES.find((d) => d.deviceFrame.type === 'android')!;
    const ipad = BUILTIN_DEVICES.find((d) => d.category === 'tablet')!;
    const laptop = BUILTIN_DEVICES.find((d) => d.category === 'laptop')!;
    const desktop = BUILTIN_DEVICES.find((d) => d.category === 'desktop')!;

    expect(resolveMockupFrameKind(se)).toBe('iphone-classic');
    expect(resolveMockupFrameKind(iphone15)).toBe('iphone-15');
    expect(resolveMockupFrameKind(android)).toBe('android');
    expect(resolveMockupFrameKind(ipad)).toBe('ipad');
    expect(resolveMockupFrameKind(laptop)).toBe('laptop');
    expect(resolveMockupFrameKind(desktop)).toBe('desktop');
    expect(
      resolveMockupFrameKind({
        id: 'custom-tv',
        category: 'tv',
        deviceFrame: { type: 'tv', notch: 'none', statusBar: 'none' },
      }),
    ).toBe('minimal');
  });

  it('keeps screen inside chassis and chassis inside canvas for phone, laptop and desktop', () => {
    const iphone15 = BUILTIN_DEVICES.find((d) => d.id.includes('iphone-15'))!;
    const phoneLayout = computeMockupLayout({
      screenWidth: 780,
      screenHeight: 1688,
      profile: iphone15,
      orientation: 'portrait',
    });
    expect(phoneLayout.screen.x).toBeGreaterThan(phoneLayout.chassis.x);
    expect(phoneLayout.screen.y).toBeGreaterThan(phoneLayout.chassis.y);
    expect(phoneLayout.screen.x + phoneLayout.screen.width).toBeLessThan(
      phoneLayout.chassis.x + phoneLayout.chassis.width,
    );
    expect(phoneLayout.chassis.x + phoneLayout.chassis.width).toBeLessThan(phoneLayout.canvasWidth);
    expect(phoneLayout.chassis.y + phoneLayout.chassis.height).toBeLessThan(phoneLayout.canvasHeight);

    const laptop = BUILTIN_DEVICES.find((d) => d.category === 'laptop')!;
    const laptopLayout = computeMockupLayout({
      screenWidth: 1440,
      screenHeight: 900,
      profile: laptop,
      orientation: 'landscape',
    });
    expect(laptopLayout.laptopHinge).toBeDefined();
    expect(laptopLayout.laptopDeck).toBeDefined();
    expect(laptopLayout.laptopDeck!.y + laptopLayout.laptopDeck!.height).toBeLessThanOrEqual(
      laptopLayout.canvasHeight,
    );

    const desktop = BUILTIN_DEVICES.find((d) => d.category === 'desktop')!;
    const desktopLayout = computeMockupLayout({
      screenWidth: 1920,
      screenHeight: 1080,
      profile: desktop,
      orientation: 'landscape',
    });
    expect(desktopLayout.desktopNeck).toBeDefined();
    expect(desktopLayout.desktopBase).toBeDefined();
    expect(desktopLayout.desktopBase!.y + desktopLayout.desktopBase!.height).toBeLessThanOrEqual(
      desktopLayout.canvasHeight,
    );
  });

  it('downscales oversized captures to stay within the 32 megapixel limit', () => {
    const desktop = BUILTIN_DEVICES.find((d) => d.category === 'desktop')!;
    const layout = computeMockupLayout({
      screenWidth: 8000,
      screenHeight: 6000,
      profile: desktop,
      orientation: 'landscape',
    });
    expect(layout.scale).toBeLessThan(1);
    expect(layout.canvasWidth * layout.canvasHeight).toBeLessThanOrEqual(MAX_MOCKUP_PIXELS + 50_000);
  });

  it('rejects non-positive screenshot dimensions', () => {
    const phone = BUILTIN_DEVICES[0]!;
    expect(() =>
      computeMockupLayout({ screenWidth: 0, screenHeight: 800, profile: phone, orientation: 'portrait' }),
    ).toThrow(/Invalid screenshot dimensions/);
  });
});
