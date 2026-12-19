import { Download, FileAudio, FileDown, Mic, MicOff, NotebookPen, Pencil, Plus, RotateCcw, Search, Tags, ListChecks, Trash2, TriangleAlert } from 'lucide-react';
import help from 'virtual:hp-help';
import { resolveHelp } from '@hp/shared';

// Each icon name HELP.md uses goes here and in HELP_ICON_NAMES (src/config/helpIcons.ts).
const HELP_ICONS = {
  NotebookPen: <NotebookPen size={18} />,
  Mic: <Mic size={18} />,
  Plus: <Plus size={18} />,
  Search: <Search size={18} />,
  Tags: <Tags size={18} />,
  Pencil: <Pencil size={18} />,
  FileAudio: <FileAudio size={18} />,
  Trash2: <Trash2 size={18} />,
  FileDown: <FileDown size={18} />,
  RotateCcw: <RotateCcw size={18} />,
  Download: <Download size={18} />,
  ListChecks: <ListChecks size={18} />,
  MicOff: <MicOff size={18} />,
  TriangleAlert: <TriangleAlert size={18} />,
};

export const HELP = resolveHelp(help, HELP_ICONS);
