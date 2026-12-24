import { ArrowLeft, FileDown, Images, Music, Play, Settings, Sparkles, Hand, Palette, Scissors, Trash2, Trophy } from 'lucide-react';
import help from 'virtual:hp-help';
import { resolveHelp } from '@hp/shared';
import { PumpIcon } from '../components/PumpIcon';

// Each icon name HELP.md uses goes here and in the `helpMd` icons list in vite.config.ts.
const HELP_ICONS = {
  Play: <Play size={18} />,
  Sparkles: <Sparkles size={18} />,
  Images: <Images size={18} />,
  Settings: <Settings size={18} />,
  Music: <Music size={18} />,
  ArrowLeft: <ArrowLeft size={18} />,
  Pump: <PumpIcon size={18} />,
  Scissors: <Scissors size={18} />,
  Hand: <Hand size={18} />,
  Palette: <Palette size={18} />,
  Trophy: <Trophy size={18} />,
  Trash2: <Trash2 size={18} />,
  FileDown: <FileDown size={18} />,
};

export const HELP = resolveHelp(help, HELP_ICONS);
