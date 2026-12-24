import { DatabaseBackup, Music, RotateCcw, Volume2 } from 'lucide-react';
import { ModalSheet } from '@hp/shared';
import type { ReactNode } from 'react';

interface OptionsSheetProps {
  open: boolean;
  onClose: () => void;
  music: boolean;
  sound: boolean;
  onMusicChange: (on: boolean) => void;
  onSoundChange: (on: boolean) => void;
  onBackup: () => void;
  onReset: () => void;
}

function Switch({ label, checked, onChange, icon }: { label: string; checked: boolean; onChange: (on: boolean) => void; icon: ReactNode }) {
  return (
    <label className="option-row">
      {icon}
      <span className="option-label">{label}</span>
      <input type="checkbox" role="switch" className="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

/** Start screen Options: Music and Sound effects, and Backup / Reset app data in the side menu. */
export function OptionsSheet({ open, onClose, music, sound, onMusicChange, onSoundChange, onBackup, onReset }: OptionsSheetProps) {
  return (
    <ModalSheet open={open} onClose={onClose} kicker="Pffft!" title="Options" dismissStyle="x">
      <div className="option-list">
        <Switch label="Music" checked={music} onChange={onMusicChange} icon={<Music size={18} aria-hidden="true" />} />
        <Switch label="Sound effects" checked={sound} onChange={onSoundChange} icon={<Volume2 size={18} aria-hidden="true" />} />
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
