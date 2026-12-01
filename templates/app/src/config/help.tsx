import { House, Square } from 'lucide-react';
import help from 'virtual:hp-help';
import { resolveHelp } from '@hp/shared';

// Each icon name HELP.md uses goes here and in the `helpMd` icons list in vite.config.ts.
const HELP_ICONS = {
  House: <House size={18} />,
  Square: <Square size={18} />,
};

export const HELP = resolveHelp(help, HELP_ICONS);
