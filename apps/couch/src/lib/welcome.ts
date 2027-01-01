export const WELCOME_DISMISSED_KEY = 'horse_pocket_welcome_dismissed_v1';

export function readWelcomeDismissed(): boolean {
  try {
    return localStorage.getItem(WELCOME_DISMISSED_KEY) === 'true';
  } catch {
    return false;
  }
}
