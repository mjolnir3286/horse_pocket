import React from 'react';
import { CameraScanner, type CameraScannerProps } from './CameraScanner.tsx';
import { barcodeCameraProps, type BarcodePresetOverrides } from '../barcodePreset.ts';

export type BarcodeCameraScannerProps = Omit<CameraScannerProps, keyof BarcodePresetOverrides> & BarcodePresetOverrides;

/**
 * `CameraScanner` set up for barcodes: a wide frame, barcode wording, and a roomy saved photo. The app
 * still gives `thresholds` (tune them on real phones) and the handlers; `frameAspect`, `capturePad`,
 * `hints`, and `text` are optional and replace only what they name. Read the photo with `readBarcode`.
 * The default glare hint says "Tilt the package a little.", which is product wording: apps that scan something else, such as
 * Loft for books, should override `hints.glare`.
 */
export const BarcodeCameraScanner: React.FC<BarcodeCameraScannerProps> = ({ frameAspect, capturePad, hints, text, ...rest }) => (
  <CameraScanner {...rest} {...barcodeCameraProps({ frameAspect, capturePad, hints, text })} />
);
