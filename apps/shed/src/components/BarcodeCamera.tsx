import React from 'react';
import { CameraScanner as SharedCameraScanner, type CameraScannerProps } from '@hp/shared';
import { SCAN_HINTS, SCAN_THRESHOLDS } from '../config/scanThresholds';

/** The shared live camera with a wide barcode frame and barcode wording. The light and focus checks are the label scanner's. */
type Props = Omit<CameraScannerProps, 'thresholds' | 'hints' | 'frameAspect' | 'capturePad' | 'text'>;

const HINTS: CameraScannerProps['hints'] = {
  ...SCAN_HINTS,
  glare: 'Glare on the barcode. Tilt the package a little.',
  'no-label': 'Line up the barcode in the frame.',
};

const TEXT: NonNullable<CameraScannerProps['text']> = {
  title: 'Scan barcode',
  problems: {
    denied: 'Camera access is off for this site. You can turn it on in your browser settings, or type the barcode number.',
    none: 'No camera was found. You can choose a photo of the barcode or type the number.',
    busy: 'The camera is in use by another app. Close it and try again, or type the barcode number.',
    other: 'The camera couldn’t start. You can use your camera app or type the barcode number.',
  },
};

export const BarcodeCamera: React.FC<Props> = (props) => (
  <SharedCameraScanner {...props} thresholds={SCAN_THRESHOLDS} hints={HINTS} frameAspect={1.8} capturePad={0.15} text={TEXT} />
);
