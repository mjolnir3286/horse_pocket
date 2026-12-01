import { Landmark, Receipt, TrendingUp, Wallet } from 'lucide-react';
import help from 'virtual:hp-help';
import { resolveHelp } from '@hp/shared';

// Each icon name HELP.md uses goes here and in the `helpMd` icons list in vite.config.ts.
const HELP_ICONS = {
  Wallet: <Wallet size={18} />,
  Landmark: <Landmark size={18} />,
  Receipt: <Receipt size={18} />,
  TrendingUp: <TrendingUp size={18} />,
};

export const HELP = resolveHelp(help, HELP_ICONS);
