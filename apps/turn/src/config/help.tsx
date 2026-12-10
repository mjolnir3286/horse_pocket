import { Database, Dices, Disc3, Vibrate } from 'lucide-react';
import help from 'virtual:hp-help';
import { resolveHelp } from '@hp/shared';

// Each icon name HELP.md uses goes here and in the `helpMd` icons list in vite.config.ts.
const HELP_ICONS = {
  Dices: <Dices size={18} />,
  Disc3: <Disc3 size={18} />,
  Vibrate: <Vibrate size={18} />,
  Database: <Database size={18} />,
};

export const HELP = resolveHelp(help, HELP_ICONS);
