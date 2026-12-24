import { BookOpen, Calculator, FileDown, Menu, Save } from 'lucide-react';
import help from 'virtual:hp-help';
import { resolveHelp } from '@hp/shared';

// Each icon name HELP.md uses goes here and in the `helpMd` icons list in vite.config.ts.
const HELP_ICONS = {
  Calculator: <Calculator size={18} />,
  BookOpen: <BookOpen size={18} />,
  Menu: <Menu size={18} />,
  Save: <Save size={18} />,
  FileDown: <FileDown size={18} />,
};

export const HELP = resolveHelp(help, HELP_ICONS);
