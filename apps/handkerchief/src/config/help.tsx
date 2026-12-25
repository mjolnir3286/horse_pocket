import { Armchair, BookmarkPlus, BringToFront, FileDown, FileUp, Grid2x2, Home, LayoutDashboard, LayoutGrid, PaintRoller, Play, Plus, RotateCw, Shapes, Share2 } from 'lucide-react';
import help from 'virtual:hp-help';
import { resolveHelp } from '@hp/shared';

// Each icon name HELP.md uses goes here and in the `helpMd` icons list in vite.config.ts.
const HELP_ICONS = {
  Play: <Play size={18} />,
  Home: <Home size={18} />,
  LayoutDashboard: <LayoutDashboard size={18} />,
  LayoutGrid: <LayoutGrid size={18} />,
  Plus: <Plus size={18} />,
  PaintRoller: <PaintRoller size={18} />,
  RotateCw: <RotateCw size={18} />,
  BringToFront: <BringToFront size={18} />,
  BookmarkPlus: <BookmarkPlus size={18} />,
  Grid2x2: <Grid2x2 size={18} />,
  Armchair: <Armchair size={18} />,
  Shapes: <Shapes size={18} />,
  Share2: <Share2 size={18} />,
  FileUp: <FileUp size={18} />,
  FileDown: <FileDown size={18} />,
};

export const HELP = resolveHelp(help, HELP_ICONS);
