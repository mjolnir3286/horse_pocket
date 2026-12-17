import React from 'react';
import { CameraScanner as SharedCameraScanner, type CameraProblem, type CameraScannerProps } from '@hp/shared';
import { CAMERA_BLOCKED_NOTE } from '../lib/cameraAccess';
import { CAPTURE_PAD, FRAME_ASPECT, SCAN_HINTS, SCAN_THRESHOLDS } from '../config/scanThresholds';

export type { CameraProblem };

/** The shared live camera with Shed's label frame, limits, hints, and wording. */
type Props = Omit<CameraScannerProps, 'thresholds' | 'hints' | 'frameAspect' | 'capturePad' | 'text'>;

const TEXT: NonNullable<CameraScannerProps['text']> = {
  title: 'Scan label',
  problems: {
    // Camera only (#260): no camera-app or photo fallbacks to offer.
    denied: CAMERA_BLOCKED_NOTE,
    none: 'No camera was found.',
    busy: 'The camera is in use by another app. Close it and try again.',
    other: 'The camera couldn’t start. Try again.',
  },
};

export const CameraScanner: React.FC<Props> = (props) => (
  <SharedCameraScanner
    {...props}
    thresholds={SCAN_THRESHOLDS}
    hints={SCAN_HINTS}
    frameAspect={FRAME_ASPECT}
    capturePad={CAPTURE_PAD}
    text={TEXT}
  />
);
