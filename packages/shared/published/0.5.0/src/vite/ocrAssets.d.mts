export interface OcrCopyPair {
  from: string;
  to: string;
}
export interface PlanOcrAssetsOptions {
  tesseractDir: string;
  coreDir: string;
  langDir: string;
  outDir: string;
  lang?: string;
  cores?: string[];
  langVariant?: string;
}
export interface CopyOcrAssetsOptions {
  /** Folder with the app's `package.json` and `node_modules`. */
  appRoot: string | URL;
  /** Language model, default `eng`. Needs `@tesseract.js-data/<lang>` installed. */
  lang?: string;
  /** Default `<appRoot>/public/ocr`. */
  outDir?: string;
  quiet?: boolean;
}
export const OCR_CORE_FILES: string[];
export const OCR_LANG_VARIANT: string;
export function planOcrAssets(options: PlanOcrAssetsOptions): OcrCopyPair[];
export function copyOcrAssets(options: CopyOcrAssetsOptions): string;
