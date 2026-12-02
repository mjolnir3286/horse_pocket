import React from 'react';
import { CameraScanner as SharedCameraScanner, type CameraProblem, type CameraScannerProps } from '@hp/shared';
import { CAPTURE_PAD, FRAME_ASPECT, SCAN_HINTS, SCAN_THRESHOLDS } from '../config/scanThresholds';

export type { CameraProblem };

/** The shared live camera with Shed's label frame, limits, hints, and wording. */
type Props = Omit<CameraScannerProps, 'thresholds' | 'hints' | 'frameAspect' | 'capturePad' | 'text'>;

const TEXT: NonNullable<CameraScannerProps['text']> = {
  title: 'Scan label',
  problems: {
    denied: 'Camera access is off for this site. You can turn it on in your browser settings, or take the photo with your camera app instead.',
    none: 'No camera was found. You can choose a photo of the label instead.',
    busy: 'The camera is in use by another app. Close it and try again, or use your camera app instead.',
    other: 'The camera couldn’t start. You can take the photo with your camera app or choose one instead.',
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
