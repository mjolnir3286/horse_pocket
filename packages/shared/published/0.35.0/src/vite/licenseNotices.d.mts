export interface LicenseNoticesOptions {
  /** The app's name, for the file's heading. */
  appName: string;
  /** Defaults to `licenses.txt`, at the root of the build. */
  fileName?: string;
  /** Packages whose files the app copies into its build without bundling them (for example Tesseract's worker). */
  extra?: readonly string[];
}

export interface LicenseNoticesPlugin {
  name: string;
  apply: 'build';
  configResolved(config: { root: string }): void;
  generateBundle(this: unknown, options: unknown, bundle: Record<string, unknown>): void;
}

export interface PackageNotice {
  name: string;
  version: string;
  license: string;
  texts: string[];
}

export function licenseNotices(options: LicenseNoticesOptions): LicenseNoticesPlugin;
export function packageRootOf(id: string): string | null;
export function readPackage(dir: string): PackageNotice | null;
export function formatNotices(appName: string, packages: readonly PackageNotice[]): string;
