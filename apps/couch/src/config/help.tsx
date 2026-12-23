import {
  Bell,
  ArrowLeftRight,
  BellRing,
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Download,
  Eye,
  FileDown,
  FileUp,
  Film,
  Layers,
  ListMinus,
  ListMusic,
  ListPlus,
  MoreVertical,
  RotateCcw,
  Rss,
  Sparkles,
  SquareCheck,
  TrendingUp,
} from 'lucide-react';
import help from 'virtual:hp-help';
import { resolveHelp } from '@hp/shared';

// Each icon name HELP.md uses goes here and in the `helpMd` icons list in vite.config.ts.
// `Season` and `Backup` are Couch's own marks, not Lucide names.
const HELP_ICONS = {
  ArrowLeftRight: <ArrowLeftRight size={18} />,
  Backup: (
    <span className="help-backup-icons">
      <FileDown size={14} />
      <FileUp size={14} />
    </span>
  ),
  BellRing: <BellRing size={18} />,
  Bell: <Bell size={18} />,
  Bookmark: <Bookmark size={18} />,
  BookmarkCheck: <BookmarkCheck size={18} />,
  Check: <Check size={18} />,
  CheckCircle2: <CheckCircle2 size={18} />,
  Download: <Download size={18} />,
  Eye: <Eye size={18} />,
  FileDown: <FileDown size={18} />,
  Film: <Film size={18} />,
  Layers: <Layers size={18} />,
  ListMinus: <ListMinus size={18} />,
  ListMusic: <ListMusic size={18} />,
  ListPlus: <ListPlus size={18} />,
  MoreVertical: <MoreVertical size={18} />,
  RotateCcw: <RotateCcw size={18} />,
  Rss: <Rss size={18} />,
  Season: <span className="help-season-mark">S1</span>,
  Sparkles: <Sparkles size={18} />,
  SquareCheck: <SquareCheck size={18} />,
  TrendingUp: <TrendingUp size={18} />,
};

export const HELP = resolveHelp(help, HELP_ICONS);
