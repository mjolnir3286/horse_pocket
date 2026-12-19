import { BookOpenCheck, ClipboardList, FileUp, Flag, Library } from 'lucide-react';
import help from 'virtual:hp-help';
import { resolveHelp } from '@hp/shared';

const HELP_ICONS = {
  BookOpenCheck: <BookOpenCheck size={18} />,
  Library: <Library size={18} />,
  ClipboardList: <ClipboardList size={18} />,
  FileUp: <FileUp size={18} />,
  Flag: <Flag size={18} />,
};

export const HELP = resolveHelp(help, HELP_ICONS);
