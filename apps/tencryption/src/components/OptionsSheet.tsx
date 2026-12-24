import { Copy, DatabaseBackup, Music, Pencil, RotateCcw, Volume2 } from 'lucide-react';
import { ModalSheet } from '@hp/shared';

interface OptionsSheetProps {
  open: boolean;
  onClose: () => void;
  music: boolean;
  sound: boolean;
  seed: string;
  onMusicChange: (on: boolean) => void;
  onSoundChange: (on: boolean) => void;
  onCopySeed: () => void;
  onChangeSeed: () => void;
  onBackup: () => void;
  onReset: () => void;
}

function Switch({ label, checked, onChange, icon }: { label: string; checked: boolean; onChange: (on: boolean) => void; icon: import('react').ReactNode }) {
  return (
    <label className="option-row">
      {icon}
      <span className="option-label">{label}</span>
      <input type="checkbox" role="switch" className="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

/** Start screen Options: Music and Sound effects, the run seed, and Backup / Reset in the side menu. */
export function OptionsSheet({ open, onClose, music, sound, seed, onMusicChange, onSoundChange, onCopySeed, onChangeSeed, onBackup, onReset }: OptionsSheetProps) {
  return (
    <ModalSheet open={open} onClose={onClose} kicker="Tencryption" title="Options" dismissStyle="x">
      <div className="option-list">
        <Switch label="Music" checked={music} onChange={onMusicChange} icon={<Music size={18} aria-hidden="true" />} />
        <Switch label="Sound effects" checked={sound} onChange={onSoundChange} icon={<Volume2 size={18} aria-hidden="true" />} />
        <div className="option-row option-seed">
          <span className="seed-text">
            <span className="small muted">Run seed</span>
            <span className="seed-value">{seed}</span>
          </span>
          <button type="button" className="ghost-btn icon-btn copy-icon-btn" aria-label="Copy seed" onClick={onCopySeed}>
            <Copy size={18} aria-hidden="true" />
          </button>
          <button type="button" className="ghost-btn icon-btn" aria-label="Change seed" onClick={onChangeSeed}>
            <Pencil size={18} aria-hidden="true" />
          </button>
        </div>
        <button type="button" className="option-row option-action" onClick={onBackup}>
          <DatabaseBackup size={18} aria-hidden="true" />
          <span className="option-label">Backup</span>
        </button>
        <button type="button" className="option-row option-action" onClick={onReset}>
          <RotateCcw size={18} aria-hidden="true" />
          <span className="option-label">Reset app data</span>
        </button>
      </div>
    </ModalSheet>
  );
}
