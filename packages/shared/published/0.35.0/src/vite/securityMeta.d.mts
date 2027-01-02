export interface SecurityMetaOptions {
  /** The policy, as one string or a list of directives. */
  csp: string | string[];
  /** Defaults to `same-origin`. */
  referrer?: string;
}

export interface SecurityMetaPlugin {
  name: string;
  apply: 'build';
  transformIndexHtml: () => Array<{
    tag: string;
    attrs: Record<string, string>;
    injectTo: 'head-prepend';
  }>;
}

export function securityMeta(options: SecurityMetaOptions): SecurityMetaPlugin;
