import type { CameraScannerProps, CameraText } from './components/CameraScanner.tsx';
import type { ScanHints } from '../core/frameAnalysis.ts';

/** Barcodes are wide and flat: the alignment frame is 1.8 times wider than tall. */
export const BARCODE_FRAME_ASPECT = 1.8;

/** The saved photo is the frame plus this share of its size on each side, so a barcode near the edge keeps its quiet zone. */
export const BARCODE_CAPTURE_PAD = 0.15;

/** Hints worded for a barcode. The glare hint ("Tilt the package a little.") is product wording; apps that scan something else, such as Loft for books, override `hints.glare`. */
export const BARCODE_SCAN_HINTS: ScanHints = {
  starting: 'Starting camera…',
  dark: 'Too dark. Find more light.',
  bright: 'Too bright. Move out of direct light.',
  glare: 'Glare on the barcode. Tilt the package a little.',
  moving: 'Hold steady.',
  'no-label': 'Line up the barcode in the frame.',
  blurry: 'Blurry. Hold still or move back a little.',
  ok: 'Looks good. Take the photo.',
};

/** Dialog words for a barcode. The camera problems only mention a photo; an app with a typing fallback overrides them. */
export const BARCODE_CAMERA_TEXT: CameraText = {
  title: 'Scan barcode',
  closeLabel: 'Close camera',
  torchLabel: 'Flashlight',
  choosePhotoLabel: 'Choose a photo of the barcode instead',
  useCameraAppLabel: 'Use camera app',
  choosePhotoButton: 'Choose photo',
  shutterReady: 'Take photo, looks good',
  shutterAnyway: 'Take photo anyway, it may not read well',
  note: 'You can still take it, but it may not read well.',
  problems: {
    denied:
      'Camera access is off for this site. You can turn it on in your browser settings, or take a photo of the barcode with your camera app instead.',
    none: 'No camera was found. You can choose a photo of the barcode instead.',
    busy: 'The camera is in use by another app. Close it and try again, or take a photo of the barcode with your camera app instead.',
    other: 'The camera couldn’t start. You can take a photo of the barcode with your camera app or choose one instead.',
  },
};

/** What an app can change on the preset. Anything left out keeps the barcode default. */
export interface BarcodePresetOverrides {
  frameAspect?: number;
  capturePad?: number;
  hints?: Partial<ScanHints>;
  text?: CameraScannerProps['text'];
}

/** The `frameAspect`, `capturePad`, `hints`, and `text` props of a barcode camera, with the app's changes applied. */
export function barcodeCameraProps(overrides: BarcodePresetOverrides = {}): Pick<CameraScannerProps, 'frameAspect' | 'capturePad' | 'hints'> & {
  text: CameraText;
} {
  return {
    frameAspect: overrides.frameAspect ?? BARCODE_FRAME_ASPECT,
    capturePad: overrides.capturePad ?? BARCODE_CAPTURE_PAD,
    hints: { ...BARCODE_SCAN_HINTS, ...overrides.hints },
    text: { ...BARCODE_CAMERA_TEXT, ...overrides.text, problems: { ...BARCODE_CAMERA_TEXT.problems, ...overrides.text?.problems } },
  };
}
