/**
 * Reports whether the person's own data was saved. The app connects this to the shared
 * save-failure message (`reportSaveResult`). Kept separate so the services and their tests
 * don't load the UI package.
 */
let listener: (ok: boolean) => void = () => {};

export function setSaveReporter(next: (ok: boolean) => void) {
  listener = next;
}

export function reportUserSave(ok: boolean) {
  listener(ok);
}
