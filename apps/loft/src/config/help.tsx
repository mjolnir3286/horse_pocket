import { FileDown, ListMinus, ListMusic, ListPlus, MoreVertical, Bell, BookMarked, Bookmark, CalendarClock, Check, Compass, Copy, Download, EyeOff, Info, Lightbulb, Plus, RotateCcw, ScanBarcode, Search, SlidersHorizontal, Star, UserCheck, UserPlus, UserRound } from 'lucide-react';
import help from 'virtual:hp-help';
import { resolveHelp } from '@hp/shared';

// Each icon name HELP.md uses goes here and in the `helpMd` icons list in vite.config.ts.
const HELP_ICONS = {
  FileDown: <FileDown size={18} />,
  ListMinus: <ListMinus size={18} />,
  ListMusic: <ListMusic size={18} />,
  ListPlus: <ListPlus size={18} />,
  MoreVertical: <MoreVertical size={18} />,
  Bell: <Bell size={18} />,
  BookMarked: <BookMarked size={18} />,
  Bookmark: <Bookmark size={18} />,
  CalendarClock: <CalendarClock size={18} />,
  Check: <Check size={18} />,
  Download: <Download size={18} />,
  RotateCcw: <RotateCcw size={18} />,
  Compass: <Compass size={18} />,
  Copy: <Copy size={18} />,
  EyeOff: <EyeOff size={18} />,
  Info: <Info size={18} />,
  Lightbulb: <Lightbulb size={18} />,
  Plus: <Plus size={18} />,
  ScanBarcode: <ScanBarcode size={18} />,
  Search: <Search size={18} />,
  SlidersHorizontal: <SlidersHorizontal size={18} />,
  Star: <Star size={18} />,
  UserCheck: <UserCheck size={18} />,
  UserPlus: <UserPlus size={18} />,
  UserRound: <UserRound size={18} />,
};

export const HELP = resolveHelp(help, HELP_ICONS);
