import { FileDown, Hand, Palette, Scissors, Trash2, Trophy } from 'lucide-react';
import help from 'virtual:hp-help';
import { resolveHelp } from '@hp/shared';
import { PumpIcon } from '../components/PumpIcon';

// Each icon name HELP.md uses goes here and in the `helpMd` icons list in vite.config.ts.
const HELP_ICONS = {
  Pump: <PumpIcon size={18} />,
  Scissors: <Scissors size={18} />,
  Hand: <Hand size={18} />,
  Palette: <Palette size={18} />,
  Trophy: <Trophy size={18} />,
  Trash2: <Trash2 size={18} />,
  FileDown: <FileDown size={18} />,
};

export const HELP = resolveHelp(help, HELP_ICONS);
