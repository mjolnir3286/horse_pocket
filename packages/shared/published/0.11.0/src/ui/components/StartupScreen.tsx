export interface StartupScreenProps {
  appName: string;
  /** Omit while loading. */
  failure?: { unavailable: boolean };
}

/** Shown in place of the app while its data loads, and if it can't. */
export function StartupScreen({ appName, failure }: StartupScreenProps) {
  if (!failure) {
    return (
      <main className="startup-screen" role="status" aria-live="polite">
        <p className="startup-text">Loading {appName}…</p>
      </main>
    );
  }
  return (
    <main className="startup-screen" role="alert">
      <h1 className="startup-title">{appName} can’t open your data</h1>
      <p className="startup-text">
        {failure.unavailable
          ? `${appName} saves your data in your browser’s database, and the browser isn’t allowing it. Private browsing and some privacy settings block it. Try a normal window or another browser.`
          : `Something went wrong while loading your data. Your data is still on this device and nothing was changed. Reload to try again.`}
      </p>
      <button type="button" className="primary-btn" onClick={() => window.location.reload()}>
        Reload
      </button>
    </main>
  );
}
