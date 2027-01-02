export interface HelpDataItem {
  label: string;
  text: string;
  /** An icon name from the app's icon list. */
  icon?: string;
}

export interface HelpDataSection {
  title: string;
  items: HelpDataItem[];
}

export interface HelpData {
  intro: string;
  sections: HelpDataSection[];
}

export interface HelpMdOptions {
  /** Path to the Help file, relative to the app root. Defaults to `HELP.md`. */
  file?: string;
  /** Icon names HELP.md may use, as a list or an object whose keys are the names. */
  icons?: string[] | Record<string, unknown>;
}

/** Parse HELP.md text. Throws an Error that names the line when the file is invalid. */
export function parseHelp(source: string, options?: Pick<HelpMdOptions, 'icons'>): HelpData;

export interface HelpMdPlugin {
  name: string;
  configResolved(config: { root: string }): void;
  resolveId(id: string): string | undefined;
  load(this: { addWatchFile(path: string): void; error(message: string): never }, id: string): string | undefined;
}

export function helpMd(options?: HelpMdOptions): HelpMdPlugin;
