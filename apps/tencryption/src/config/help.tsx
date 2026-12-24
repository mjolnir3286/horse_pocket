import { CalendarDays, FileDown, FolderOpen, KeyRound, Lightbulb, Music, NotebookPen, Settings, Wrench } from 'lucide-react';
import help from 'virtual:hp-help';
import { resolveHelp } from '@hp/shared';

// Each icon name HELP.md uses goes here and in the `helpMd` icons list in vite.config.ts.
const HELP_ICONS = {
  FolderOpen: <FolderOpen size={18} />,
  CalendarDays: <CalendarDays size={18} />,
  NotebookPen: <NotebookPen size={18} />,
  Lightbulb: <Lightbulb size={18} />,
  KeyRound: <KeyRound size={18} />,
  Settings: <Settings size={18} />,
  Music: <Music size={18} />,
  FileDown: <FileDown size={18} />,
  Wrench: <Wrench size={18} />,
};

export const HELP = resolveHelp(help, HELP_ICONS);
