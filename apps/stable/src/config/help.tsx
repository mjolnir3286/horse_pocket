import { Bell, CalendarPlus, FileUp, ListPlus, Network, Pencil, Plus, Tags, Users } from 'lucide-react';
import help from 'virtual:hp-help';
import { resolveHelp } from '@hp/shared';

// Each icon name HELP.md uses goes here and in the `helpMd` icons list in vite.config.ts.
const HELP_ICONS = {
  Users: <Users size={18} />,
  Plus: <Plus size={18} />,
  Network: <Network size={18} />,
  Bell: <Bell size={18} />,
  FileUp: <FileUp size={18} />,
  Pencil: <Pencil size={18} />,
  Tags: <Tags size={18} />,
  ListPlus: <ListPlus size={18} />,
  CalendarPlus: <CalendarPlus size={18} />,
};

export const HELP = resolveHelp(help, HELP_ICONS);
