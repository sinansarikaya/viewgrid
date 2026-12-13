import type { DeviceProfile, Orientation } from '../types';

export type MockupFrameKind =
  | 'iphone-classic'
  | 'iphone-15'
  | 'iphone-notch'
  | 'android'
  | 'ipad'
  | 'laptop'
  | 'desktop'
  | 'minimal';

export interface MockupRect {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
}

export interface MockupLayout {
  kind: MockupFrameKind;
  orientation: Orientation;
  canvasWidth: number;
  canvasHeight: number;
  scale: number;
  padding: number;
  chassis: MockupRect;
  screen: MockupRect;
  laptopDeck?: MockupRect;
  laptopHinge?: MockupRect;
  desktopNeck?: MockupRect;
  desktopBase?: MockupRect;
}

export const MAX_MOCKUP_PIXELS = 32_000_000;

export function resolveMockupFrameKind(profile: Pick<DeviceProfile, 'id' | 'category' | 'deviceFrame'>): MockupFrameKind {
  const frameType = profile.deviceFrame?.type || profile.category;
  if (frameType === 'iphone-classic' || profile.id === 'iphone-se') return 'iphone-classic';
  if (frameType === 'iphone-15' || profile.id.includes('iphone-15')) return 'iphone-15';
  if (frameType === 'iphone-notch' || profile.id.includes('iphone')) return 'iphone-notch';
  if (frameType === 'android' || profile.category === 'phone') return 'android';
  if (frameType === 'ipad' || profile.category === 'tablet') return 'ipad';
  if (frameType === 'laptop' || profile.category === 'laptop') return 'laptop';
  if (frameType === 'desktop' || profile.category === 'desktop') return 'desktop';
  return 'minimal';
}

export function computeMockupLayout(input: {
  screenWidth: number;
  screenHeight: number;
  profile: Pick<DeviceProfile, 'id' | 'category' | 'deviceFrame'>;
  orientation: Orientation;
  padding?: number;
}): MockupLayout {
  const { screenWidth, screenHeight, profile, orientation } = input;
  if (!Number.isFinite(screenWidth) || !Number.isFinite(screenHeight) || screenWidth <= 0 || screenHeight <= 0) {
    throw new Error('Invalid screenshot dimensions');
  }

  const kind = resolveMockupFrameKind(profile);
  const isPortrait = orientation === 'portrait';
  // Reference scale relative to a typical 390px phone or 1280px desktop width so HiDPI captures get crisp bezels.
  const baseLogicalW = kind === 'laptop' || kind === 'desktop' ? 1280 : kind === 'ipad' ? 768 : 390;
  const pxScale = Math.max(0.75, Math.min(3, screenWidth / baseLogicalW));
  const s = (n: number) => Math.max(2, Math.round(n * pxScale));
  const padding = input.padding ?? s(36);

  let topBezel = s(12);
  let bottomBezel = s(12);
  let sideBezel = s(12);
  let chassisRadius = s(24);
  let screenRadius = s(14);
  let extraBottom = 0;
  let extraSides = 0;

  if (kind === 'iphone-classic') {
    topBezel = isPortrait ? s(48) : s(14);
    bottomBezel = isPortrait ? s(54) : s(14);
    sideBezel = s(12);
    chassisRadius = s(28);
    screenRadius = s(5);
  } else if (kind === 'iphone-15') {
    topBezel = s(11);
    bottomBezel = s(11);
    sideBezel = s(11);
    chassisRadius = s(44);
    screenRadius = s(34);
  } else if (kind === 'iphone-notch') {
    topBezel = s(11);
    bottomBezel = s(11);
    sideBezel = s(11);
    chassisRadius = s(40);
    screenRadius = s(30);
  } else if (kind === 'android') {
    topBezel = s(10);
    bottomBezel = s(10);
    sideBezel = s(10);
    chassisRadius = s(36);
    screenRadius = s(28);
  } else if (kind === 'ipad') {
    topBezel = s(18);
    bottomBezel = s(18);
    sideBezel = s(18);
    chassisRadius = s(22);
    screenRadius = s(10);
  } else if (kind === 'laptop') {
    topBezel = s(24);
    bottomBezel = s(22);
    sideBezel = s(16);
    chassisRadius = s(14);
    screenRadius = s(6);
    extraSides = s(44);
    extraBottom = s(26);
  } else if (kind === 'desktop') {
    topBezel = s(18);
    bottomBezel = s(34);
    sideBezel = s(18);
    chassisRadius = s(16);
    screenRadius = s(6);
    extraBottom = s(108);
  } else {
    topBezel = s(10);
    bottomBezel = s(10);
    sideBezel = s(10);
    chassisRadius = s(14);
    screenRadius = s(8);
  }

  const chassisWidth = screenWidth + sideBezel * 2;
  const chassisHeight = screenHeight + topBezel + bottomBezel;
  const rawCanvasW = chassisWidth + extraSides * 2 + padding * 2;
  const rawCanvasH = chassisHeight + extraBottom + padding * 2;

  let scale = 1;
  if (rawCanvasW * rawCanvasH > MAX_MOCKUP_PIXELS) {
    scale = Math.sqrt(MAX_MOCKUP_PIXELS / (rawCanvasW * rawCanvasH));
  }

  const sc = (n: number) => Math.round(n * scale);
  const canvasWidth = Math.max(1, sc(rawCanvasW));
  const canvasHeight = Math.max(1, sc(rawCanvasH));
  const chassisX = sc(padding + extraSides);
  const chassisY = sc(padding);
  const chassis: MockupRect = {
    x: chassisX,
    y: chassisY,
    width: sc(chassisWidth),
    height: sc(chassisHeight),
    radius: sc(chassisRadius),
  };
  const screen: MockupRect = {
    x: sc(padding + extraSides + sideBezel),
    y: sc(padding + topBezel),
    width: sc(screenWidth),
    height: sc(screenHeight),
    radius: sc(screenRadius),
  };

  let laptopHinge: MockupRect | undefined;
  let laptopDeck: MockupRect | undefined;
  if (kind === 'laptop') {
    const hingeW = Math.round(chassis.width * 0.75);
    const hingeH = Math.max(2, sc(s(4)));
    laptopHinge = {
      x: chassis.x + Math.round((chassis.width - hingeW) / 2),
      y: chassis.y + chassis.height,
      width: hingeW,
      height: hingeH,
      radius: 0,
    };
    const deckW = chassis.width + sc(extraSides * 2);
    const deckH = Math.max(6, sc(s(20)));
    laptopDeck = {
      x: sc(padding),
      y: laptopHinge.y + laptopHinge.height,
      width: deckW,
      height: deckH,
      radius: Math.max(3, sc(s(8))),
    };
  }

  let desktopNeck: MockupRect | undefined;
  let desktopBase: MockupRect | undefined;
  if (kind === 'desktop') {
    const neckW = Math.round(chassis.width * 0.14);
    const neckH = sc(s(86));
    desktopNeck = {
      x: chassis.x + Math.round((chassis.width - neckW) / 2),
      y: chassis.y + chassis.height,
      width: neckW,
      height: neckH,
      radius: 0,
    };
    const baseW = Math.round(chassis.width * 0.28);
    const baseH = Math.max(6, sc(s(16)));
    desktopBase = {
      x: chassis.x + Math.round((chassis.width - baseW) / 2),
      y: desktopNeck.y + desktopNeck.height,
      width: baseW,
      height: baseH,
      radius: Math.max(3, sc(s(6))),
    };
  }

  return {
    kind,
    orientation,
    canvasWidth,
    canvasHeight,
    scale,
    padding: sc(padding),
    chassis,
    screen,
    laptopHinge,
    laptopDeck,
    desktopNeck,
    desktopBase,
  };
}

function roundedRectPath(ctx: CanvasRenderingContext2D, rect: MockupRect, bottomSquare = false): void {
  const { x, y, width: w, height: h } = rect;
  const r = Math.max(0, Math.min(rect.radius, w / 2, h / 2));
  const br = bottomSquare ? 0 : r;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - br);
  ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  ctx.lineTo(x + br, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - br);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function chassisGradient(ctx: CanvasRenderingContext2D, chassis: MockupRect, kind: MockupFrameKind, finish?: string): CanvasGradient {
  const g = ctx.createLinearGradient(chassis.x, chassis.y, chassis.x + chassis.width, chassis.y + chassis.height);
  if (kind === 'iphone-15' && finish === 'white') {
    g.addColorStop(0, '#d8dade');
    g.addColorStop(0.45, '#c2c5cd');
    g.addColorStop(1, '#a8acb6');
    return g;
  }
  if (kind === 'iphone-15' && finish === 'black') {
    g.addColorStop(0, '#2b2c30');
    g.addColorStop(0.45, '#17181a');
    g.addColorStop(1, '#0f1011');
    return g;
  }
  if (kind === 'laptop' && finish === 'midnight') {
    g.addColorStop(0, '#1e2634');
    g.addColorStop(1, '#10151f');
    return g;
  }
  g.addColorStop(0, '#3a3d45');
  g.addColorStop(0.45, '#202227');
  g.addColorStop(1, '#121316');
  return g;
}

/** Renders the device chassis and cropped screenshot onto a 2D canvas context. */
export function renderMockupToCanvas(
  ctx: CanvasRenderingContext2D,
  screenSource: CanvasImageSource,
  layout: MockupLayout,
  finish?: string,
): void {
  const { kind, orientation, chassis, screen } = layout;
  const isPortrait = orientation === 'portrait';
  const unit = Math.max(1, screen.width / (kind === 'laptop' || kind === 'desktop' ? 1280 : kind === 'ipad' ? 768 : 390));

  ctx.clearRect(0, 0, layout.canvasWidth, layout.canvasHeight);

  // Desktop stand behind monitor
  if (kind === 'desktop' && layout.desktopNeck && layout.desktopBase) {
    const neck = layout.desktopNeck;
    const base = layout.desktopBase;
    const standGrad = ctx.createLinearGradient(neck.x, neck.y, neck.x + neck.width, neck.y);
    standGrad.addColorStop(0, '#9ba1ad');
    standGrad.addColorStop(0.5, '#d7dbe4');
    standGrad.addColorStop(1, '#8c929e');
    ctx.fillStyle = standGrad;
    ctx.fillRect(neck.x, neck.y, neck.width, neck.height);

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = Math.round(14 * unit);
    ctx.shadowOffsetY = Math.round(6 * unit);
    roundedRectPath(ctx, base);
    ctx.fillStyle = standGrad;
    ctx.fill();
    ctx.restore();
  }

  // Main chassis with soft drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = Math.round(28 * unit);
  ctx.shadowOffsetY = Math.round(12 * unit);
  roundedRectPath(ctx, chassis, kind === 'laptop');
  ctx.fillStyle = chassisGradient(ctx, chassis, kind, finish);
  ctx.fill();
  ctx.restore();

  // Subtle rim highlight
  ctx.save();
  roundedRectPath(ctx, chassis, kind === 'laptop');
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = Math.max(1, Math.round(1.5 * unit));
  ctx.stroke();
  ctx.restore();

  // Screen clip + image
  ctx.save();
  roundedRectPath(ctx, screen, kind === 'laptop');
  ctx.fillStyle = '#000000';
  ctx.fill();
  ctx.clip();
  ctx.drawImage(screenSource, screen.x, screen.y, screen.width, screen.height);
  ctx.restore();

  // Hardware details
  if (kind === 'iphone-15' && isPortrait) {
    const islandW = Math.round(88 * unit);
    const islandH = Math.round(22 * unit);
    const islandRect: MockupRect = {
      x: screen.x + Math.round((screen.width - islandW) / 2),
      y: screen.y + Math.round(8 * unit),
      width: islandW,
      height: islandH,
      radius: Math.round(islandH / 2),
    };
    roundedRectPath(ctx, islandRect);
    ctx.fillStyle = '#07080a';
    ctx.fill();
    drawHomeIndicator(ctx, screen, unit);
  } else if (kind === 'iphone-notch' && isPortrait) {
    const notchW = Math.round(104 * unit);
    const notchH = Math.round(18 * unit);
    const notchRect: MockupRect = {
      x: screen.x + Math.round((screen.width - notchW) / 2),
      y: screen.y,
      width: notchW,
      height: notchH,
      radius: Math.round(8 * unit),
    };
    roundedRectPath(ctx, notchRect);
    ctx.fillStyle = '#07080a';
    ctx.fill();
    drawHomeIndicator(ctx, screen, unit);
  } else if (kind === 'android' && isPortrait) {
    const r = Math.max(3, Math.round(4.5 * unit));
    ctx.beginPath();
    ctx.arc(screen.x + screen.width / 2, screen.y + Math.round(11 * unit), r, 0, Math.PI * 2);
    ctx.fillStyle = '#0b0d10';
    ctx.fill();
    drawHomeIndicator(ctx, screen, unit * 0.75);
  } else if (kind === 'iphone-classic' && isPortrait) {
    // Top speaker + camera
    const topCenterY = chassis.y + (screen.y - chassis.y) / 2;
    const spW = Math.round(38 * unit);
    const spH = Math.max(2, Math.round(3.5 * unit));
    roundedRectPath(ctx, {
      x: chassis.x + Math.round((chassis.width - spW) / 2),
      y: Math.round(topCenterY - spH / 2),
      width: spW,
      height: spH,
      radius: spH / 2,
    });
    ctx.fillStyle = '#0e1013';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(chassis.x + chassis.width * 0.32, topCenterY, Math.max(2.5, 3 * unit), 0, Math.PI * 2);
    ctx.fillStyle = '#142338';
    ctx.fill();

    // Bottom Touch ID ring
    const bottomCenterY = screen.y + screen.height + (chassis.y + chassis.height - (screen.y + screen.height)) / 2;
    const btnR = Math.max(10, Math.round(17 * unit));
    ctx.beginPath();
    ctx.arc(chassis.x + chassis.width / 2, bottomCenterY, btnR, 0, Math.PI * 2);
    ctx.fillStyle = '#151619';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = Math.max(1, Math.round(1.5 * unit));
    ctx.stroke();
  } else if (kind === 'ipad') {
    const camR = Math.max(2.5, Math.round(3 * unit));
    ctx.beginPath();
    if (isPortrait) {
      ctx.arc(chassis.x + chassis.width / 2, chassis.y + (screen.y - chassis.y) / 2, camR, 0, Math.PI * 2);
    } else {
      ctx.arc(chassis.x + (screen.x - chassis.x) / 2, chassis.y + chassis.height / 2, camR, 0, Math.PI * 2);
    }
    ctx.fillStyle = '#111827';
    ctx.fill();
    if (isPortrait) drawHomeIndicator(ctx, screen, unit);
  } else if (kind === 'laptop' && layout.laptopHinge && layout.laptopDeck) {
    // Webcam + green LED
    const camY = chassis.y + (screen.y - chassis.y) / 2;
    ctx.beginPath();
    ctx.arc(chassis.x + chassis.width / 2, camY, Math.max(2.5, 3 * unit), 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(chassis.x + chassis.width / 2 + Math.round(8 * unit), camY, Math.max(1.5, 1.8 * unit), 0, Math.PI * 2);
    ctx.fillStyle = '#22c55e';
    ctx.fill();

    // Hinge
    ctx.fillStyle = '#0f1115';
    ctx.fillRect(layout.laptopHinge.x, layout.laptopHinge.y, layout.laptopHinge.width, layout.laptopHinge.height);

    // Base deck
    const deck = layout.laptopDeck;
    const deckGrad = ctx.createLinearGradient(deck.x, deck.y, deck.x, deck.y + deck.height);
    if (finish === 'dark') {
      deckGrad.addColorStop(0, '#4f5159');
      deckGrad.addColorStop(1, '#1c1d21');
    } else if (finish === 'midnight') {
      deckGrad.addColorStop(0, '#242f40');
      deckGrad.addColorStop(1, '#0e121a');
    } else {
      deckGrad.addColorStop(0, '#e5e8ef');
      deckGrad.addColorStop(0.5, '#c1c6d1');
      deckGrad.addColorStop(1, '#969ba8');
    }
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = Math.round(14 * unit);
    ctx.shadowOffsetY = Math.round(6 * unit);
    roundedRectPath(ctx, deck);
    ctx.fillStyle = deckGrad;
    ctx.fill();
    ctx.restore();

    // Opening scoop
    const scoopW = Math.round(84 * unit);
    const scoopH = Math.max(3, Math.round(5 * unit));
    roundedRectPath(ctx, {
      x: deck.x + Math.round((deck.width - scoopW) / 2),
      y: deck.y,
      width: scoopW,
      height: scoopH,
      radius: Math.round(3 * unit),
    });
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.fill();
  }
}

function drawHomeIndicator(ctx: CanvasRenderingContext2D, screen: MockupRect, unit: number): void {
  const barW = Math.round(96 * unit);
  const barH = Math.max(3, Math.round(4 * unit));
  roundedRectPath(ctx, {
    x: screen.x + Math.round((screen.width - barW) / 2),
    y: screen.y + screen.height - Math.round(10 * unit),
    width: barW,
    height: barH,
    radius: barH / 2,
  });
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.fill();
}
