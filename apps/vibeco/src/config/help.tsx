import { ArrowUp, FileDown, Mail, ShoppingBag, LayoutGrid, MessageSquare, Settings, SquareTerminal } from 'lucide-react';
import help from 'virtual:hp-help';
import { resolveHelp } from '@hp/shared';

// Each icon name HELP.md uses goes here and in the `helpMd` icons list in vite.config.ts.
const HELP_ICONS = {
  SquareTerminal: <SquareTerminal size={18} />,
  ArrowUp: <ArrowUp size={18} />,
  LayoutGrid: <LayoutGrid size={18} />,
  MessageSquare: <MessageSquare size={18} />,
  Settings: <Settings size={18} />,
  ShoppingBag: <ShoppingBag size={18} />,
  Mail: <Mail size={18} />,
  FileDown: <FileDown size={18} />,
};

export const HELP = resolveHelp(help, HELP_ICONS);
