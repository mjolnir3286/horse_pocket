import { BookOpenCheck, ClipboardList, FileUp, Flag, Library, MoreVertical, Share2 } from 'lucide-react';
import help from 'virtual:hp-help';
import { resolveHelp } from '@hp/shared';

const HELP_ICONS = {
  BookOpenCheck: <BookOpenCheck size={18} />,
  Library: <Library size={18} />,
  ClipboardList: <ClipboardList size={18} />,
  FileUp: <FileUp size={18} />,
  Share2: <Share2 size={18} />,
  MoreVertical: <MoreVertical size={18} />,
  Flag: <Flag size={18} />,
};

export const HELP = resolveHelp(help, HELP_ICONS);
