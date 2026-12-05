/** Types for `virtual:hp-help`, which the `helpMd` plugin provides. */
declare module 'virtual:hp-help' {
  export const intro: import('./helpMd.mjs').HelpData['intro'];
  export const sections: import('./helpMd.mjs').HelpData['sections'];
  const help: import('./helpMd.mjs').HelpData;
  export default help;
}
