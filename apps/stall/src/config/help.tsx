import { Bell, CalendarPlus, Copy, History, ListTodo, Trophy } from 'lucide-react';
import help from 'virtual:hp-help';
import { resolveHelp } from '@hp/shared';

// Each icon name HELP.md uses goes here and in the `helpMd` icons list in vite.config.ts.
const HELP_ICONS = {
  Bell: <Bell size={18} />,
  ListTodo: <ListTodo size={18} />,
  History: <History size={18} />,
  Copy: <Copy size={18} />,
  CalendarPlus: <CalendarPlus size={18} />,
  Trophy: <Trophy size={18} />,
};

export const HELP = resolveHelp(help, HELP_ICONS);
