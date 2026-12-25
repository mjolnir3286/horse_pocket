import type { ToastOptions } from '@hp/shared';
import type { AchievementId } from '../lib/achievements';
import type { AppData } from '../lib/data';
import type { CustomViewId } from '../registry/types';

export type ShowToast = (message: string, options?: ToastOptions) => void;

/** What every custom calculator view gets. */
export interface CalculatorProps {
  data: AppData;
  update: (change: (current: AppData) => AppData) => void;
  award: (id: AchievementId) => void;
  showToast: ShowToast;
  openCalculator: (id: string) => void;
}

export interface ReferenceProps {
  award: (id: AchievementId) => void;
}

export type { CustomViewId };
