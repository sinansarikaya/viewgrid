import React from 'react';
import type { DeviceProfile, Orientation } from '../../core/types';
import { useGeometryClass } from '../common/useGeometryClass';
import s from './DeviceFrame.module.css';

interface Props {
  profile: DeviceProfile;
  orientation: Orientation;
  zoom: number;
  enabled: boolean;
  finish?: string;
  children: React.ReactNode;
}

type FrameKind = 'classic' | 'island' | 'notch' | 'android' | 'tablet' | 'laptop' | 'desktop' | 'bare';

function frameKind(profile: DeviceProfile): FrameKind {
  const frameType = profile.deviceFrame?.type || profile.category;
  if (frameType === 'iphone-classic' || profile.id === 'iphone-se') return 'classic';
  if (frameType === 'iphone-15' || profile.id.includes('iphone-15')) return 'island';
  if (frameType === 'iphone-notch' || profile.id.includes('iphone')) return 'notch';
  if (frameType === 'android' || profile.category === 'phone') return 'android';
  if (frameType === 'ipad' || profile.category === 'tablet') return 'tablet';
  if (frameType === 'laptop' || profile.category === 'laptop') return 'laptop';
  if (frameType === 'desktop' || profile.category === 'desktop') return 'desktop';
  return 'bare';
}

/**
 * Bezel geometry in CSS pixels for the displayed zoom. The values reach the stylesheet as numeric custom
 * properties (see DeviceFrame.module.css), so the frame needs no inline style.
 */
export function frameGeometry(kind: FrameKind, zoom: number): Record<string, number> {
  const scale = (px: number) => Math.max(1, Math.round(px * zoom));
  const indicator = (bottom: number, width: number, minWidth: number, height: number) => ({
    '--vg-indicator-bottom': Math.max(3, scale(bottom)),
    '--vg-indicator-w': Math.max(minWidth, scale(width)),
    '--vg-indicator-h': Math.max(2, scale(height)),
    '--vg-indicator-r': scale(2),
  });
  switch (kind) {
    case 'classic': {
      const home = Math.max(14, scale(34));
      return {
        '--vg-pad': scale(10), '--vg-chassis-r': Math.max(6, scale(24)), '--vg-screen-r': Math.max(2, scale(4)),
        '--vg-top-h': scale(40), '--vg-bottom-h': scale(46), '--vg-cam': Math.max(3, scale(6)),
        '--vg-speaker-w': Math.max(18, scale(38)), '--vg-speaker-h': Math.max(2, scale(3)), '--vg-speaker-r': scale(2),
        '--vg-home': home, '--vg-home-square': Math.max(5, Math.round(home * 0.35)),
      };
    }
    case 'island':
      return {
        '--vg-pad': Math.max(3, scale(9)), '--vg-chassis-r': Math.max(8, scale(38)), '--vg-screen-r': Math.max(6, scale(30)),
        '--vg-island-top': Math.max(3, scale(8)), '--vg-island-w': Math.max(36, scale(88)), '--vg-island-h': Math.max(10, scale(22)),
        '--vg-island-r': Math.max(5, scale(11)), '--vg-island-pad': Math.max(3, scale(8)),
        '--vg-sensor': Math.max(3, scale(6)), '--vg-lens': Math.max(4, scale(8)),
        ...indicator(6, 96, 36, 4),
      };
    case 'notch':
      return {
        '--vg-pad': Math.max(3, scale(9)), '--vg-chassis-r': Math.max(8, scale(36)), '--vg-screen-r': Math.max(6, scale(28)),
        '--vg-notch-w': Math.max(42, scale(100)), '--vg-notch-h': Math.max(7, scale(16)), '--vg-notch-r': Math.max(3, scale(7)),
        '--vg-notch-speaker-w': Math.max(16, scale(36)), '--vg-notch-speaker-h': Math.max(2, scale(2.5)),
        ...indicator(6, 96, 36, 4),
      };
    case 'android':
      return {
        '--vg-pad': Math.max(3, scale(8)), '--vg-chassis-r': Math.max(8, scale(32)), '--vg-screen-r': Math.max(6, scale(26)),
        '--vg-punch-top': Math.max(3, scale(6)), '--vg-punch': Math.max(4, scale(8)),
        ...indicator(5, 64, 28, 3),
      };
    case 'tablet': {
      const pad = Math.max(4, scale(11));
      return {
        '--vg-pad': pad, '--vg-chassis-r': Math.max(5, scale(14)), '--vg-screen-r': Math.max(3, scale(7)),
        '--vg-cam': Math.max(3, scale(5)), '--vg-cam-offset': Math.max(2, Math.round(pad * 0.35)),
        ...indicator(5, 90, 36, 4),
      };
    }
    case 'laptop':
      return {
        '--vg-pad': Math.max(4, scale(8)), '--vg-top-h': Math.max(7, scale(14)), '--vg-bottom-h': Math.max(6, scale(12)),
        '--vg-lid-r': Math.max(4, scale(8)), '--vg-hinge-h': Math.max(2, scale(3)), '--vg-deck-h': Math.max(7, scale(13)),
        '--vg-overhang-half': Math.round(Math.max(12, scale(28)) / 2), '--vg-cam': Math.max(3, scale(5)),
        '--vg-led': Math.max(1.5, scale(2.5)), '--vg-scoop-w': Math.max(24, scale(50)), '--vg-scoop-h': Math.max(2.5, scale(4)),
        '--vg-scoop-r': Math.max(2, scale(3)), '--vg-screen-r': Math.max(2, scale(4)), '--vg-logo-font': Math.max(6, scale(8)),
      };
    case 'desktop': {
      const chin = Math.max(7, scale(15));
      return {
        '--vg-bezel': Math.max(4, scale(8)), '--vg-chin': chin, '--vg-monitor-r': Math.max(6, scale(12)),
        '--vg-logo-bottom': -Math.max(4, Math.round(chin * 0.68)), '--vg-logo': Math.max(3, scale(6)),
        '--vg-neck-w': Math.max(48, scale(128)), '--vg-neck-h': Math.max(26, scale(66)),
        '--vg-base-w': Math.max(96, scale(240)), '--vg-base-h': Math.max(7, scale(14)),
      };
    }
    default:
      return {};
  }
}

export function DeviceFrame({ profile, orientation, zoom, enabled, finish, children }: Props) {
  const kind = enabled ? frameKind(profile) : 'bare';
  const geometry = useGeometryClass(frameGeometry(kind, zoom));
  const isPortrait = orientation === 'portrait';
  const screenInner = <div className={s.screenInner}>{children}</div>;

  if (kind === 'bare') return <div className={s.screenClip}>{children}</div>;

  if (kind === 'classic') {
    return (
      <div className={`${s.frameContainer} ${geometry}`}>
        <div className={`${s.iphoneClassicChassis} ${s.gClassicChassis}`}>
          {isPortrait && (
            <div className={`${s.classicTopBezel} ${s.gTopBezel}`}>
              <div className={`${s.classicFrontCamera} ${s.gCam}`} />
              <div className={`${s.classicSpeaker} ${s.gSpeaker}`} />
            </div>
          )}
          <div className={`${s.classicScreen} ${s.gScreen}`}>{screenInner}</div>
          {isPortrait && (
            <div className={`${s.classicBottomBezel} ${s.gBottomBezel}`}>
              <div className={`${s.homeTouchIdBtn} ${s.gHome}`}>
                <div className={`${s.homeTouchIdSquare} ${s.gHomeSquare}`} />
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (kind === 'island' || kind === 'notch') {
    return (
      <div className={`${s.frameContainer} ${geometry}`}>
        <div className={`${s.iphone15Chassis} ${s.gChassis}`} data-finish={kind === 'island' ? finish || 'natural' : undefined}>
          <div className={`${s.iphone15Screen} ${s.gScreen}`}>
            {isPortrait && (
              <>
                {kind === 'island' ? (
                  <div className={`${s.dynamicIsland} ${s.gIsland}`}>
                    <div className={`${s.faceIdSensor} ${s.gSensor}`} />
                    <div className={`${s.cameraLens} ${s.gLens}`} />
                  </div>
                ) : (
                  <div className={`${s.iphoneNotch} ${s.gNotch}`}>
                    <div className={`${s.notchSpeaker} ${s.gNotchSpeaker}`} />
                  </div>
                )}
                <div className={`${s.homeIndicator} ${s.gIndicator}`} />
              </>
            )}
            {screenInner}
          </div>
        </div>
      </div>
    );
  }

  if (kind === 'android') {
    return (
      <div className={`${s.frameContainer} ${geometry}`}>
        <div className={`${s.androidChassis} ${s.gChassis}`}>
          <div className={`${s.androidScreen} ${s.gScreen}`}>
            {isPortrait && (
              <>
                <div className={`${s.androidPunchHole} ${s.gPunch}`} />
                <div className={`${s.homeIndicator} ${s.gIndicator}`} />
              </>
            )}
            {screenInner}
          </div>
        </div>
      </div>
    );
  }

  if (kind === 'tablet') {
    return (
      <div className={`${s.frameContainer} ${geometry}`}>
        <div className={`${s.tabletChassis} ${s.gChassis}`}>
          <div className={`${s.tabletCameraDot} ${s.gCam} ${isPortrait ? s.gTabletCamTop : s.gTabletCamSide}`} />
          <div className={`${s.tabletScreen} ${s.gScreen}`}>
            {isPortrait && <div className={`${s.homeIndicator} ${s.gIndicator}`} />}
            {screenInner}
          </div>
        </div>
      </div>
    );
  }

  if (kind === 'laptop') {
    return (
      <div className={`${s.frameContainer} ${geometry}`}>
        <div className={s.laptopChassis} data-finish={finish || 'silver'}>
          <div className={`${s.laptopLid} ${s.gLid}`}>
            <div className={`${s.laptopTopBezel} ${s.gTopBezel}`}>
              <div className={s.laptopCameraGroup}>
                <div className={`${s.macWebcam} ${s.gCam}`} />
                <div className={`${s.macLed} ${s.gLed}`} />
              </div>
            </div>
            <div className={`${s.laptopScreen} ${s.gLaptopScreen}`}>{children}</div>
            <div className={`${s.laptopBottomBezel} ${s.gBottomBezel}`}>
              <span className={`${s.laptopLogoText} ${s.gLogoText}`}>MacBook Pro</span>
            </div>
          </div>
          <div className={`${s.laptopHinge} ${s.gHinge}`} />
          <div className={`${s.laptopDeck} ${s.gDeck}`}>
            <div className={`${s.deckNotchScoop} ${s.gScoop}`} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`${s.frameContainer} ${geometry}`}>
      <div className={s.desktopChassis}>
        <div className={`${s.desktopMonitor} ${s.gMonitor}`}>
          <div className={s.desktopScreen}>{children}</div>
          <div className={`${s.desktopAppleLogo} ${s.gAppleLogo}`} />
        </div>
        <div className={`${s.desktopStandNeck} ${s.gNeck}`} />
        <div className={`${s.desktopStandBase} ${s.gBase}`} />
      </div>
    </div>
  );
}
