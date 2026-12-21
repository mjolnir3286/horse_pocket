import { BookOpen, Bookmark, Check, FileDown, Languages, Milestone, NotebookPen, Search, Wheat } from 'lucide-react';
import help from 'virtual:hp-help';
import { resolveHelp } from '@hp/shared';

// Each icon name HELP.md uses goes here and in HELP_ICON_NAMES (src/config/helpIcons.ts).
const HELP_ICONS = {
  Wheat: <Wheat size={18} />,
  BookOpen: <BookOpen size={18} />,
  Check: <Check size={18} />,
  Search: <Search size={18} />,
  Milestone: <Milestone size={18} />,
  NotebookPen: <NotebookPen size={18} />,
  Bookmark: <Bookmark size={18} />,
  Languages: <Languages size={18} />,
  FileDown: <FileDown size={18} />,
};

export const HELP = resolveHelp(help, HELP_ICONS);
