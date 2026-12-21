// Overlay primitive checks (#404). The test drives these from Chrome.
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ModalSheet } from '../../src/ui/components/ModalSheet.tsx';
import { FullScreenView } from '../../src/ui/components/FullScreenView.tsx';
import { HelpSheet } from '../../src/ui/components/HelpSheet.tsx';
import { AboutSheet } from '../../src/ui/components/AboutSheet.tsx';
import { useBodyScrollLock } from '../../src/ui/hooks/useBodyScrollLock.ts';
import { useBackToClose } from '../../src/ui/hooks/useBackToClose.ts';

const closed: string[] = [];
(window as any).closedLog = closed;

function Hooks({ a, b }: { a: boolean; b: boolean }) {
  useBodyScrollLock(a);
  useBodyScrollLock(b);
  useBackToClose(a, () => closed.push('a'));
  useBackToClose(b, () => closed.push('b'));
  return null;
}

function App() {
  const [h, setH] = useState({ a: false, b: false });
  const [sheet, setSheet] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [fs, setFs] = useState(false);
  const [help, setHelp] = useState(false);
  const [about, setAbout] = useState(false);
  const [tick, setTick] = useState(0);
  (window as any).setH = (a: boolean, b: boolean) => setH({ a, b });
  (window as any).setSheet = setSheet;
  (window as any).setConfirm = setConfirm;
  (window as any).setFs = setFs;
  (window as any).setHelp = setHelp;
  (window as any).setAbout = setAbout;
  (window as any).rerender = () => setTick((t) => t + 1);
  const lines = Array.from({ length: 60 }, (_, i) => <p key={i}>Line {i}</p>);
  return (
    <div>
      <div style={{ height: 3000 }} data-tick={tick}>tall page</div>
      <Hooks a={h.a} b={h.b} />
      <FullScreenView open={fs} onClose={() => { closed.push('fs'); setFs(false); }} title="Editor" kicker="Turn" footer={<div className="hp-form-actions"><button type="button">Cancel</button><button type="button">Save</button></div>}>
        {lines}
      </FullScreenView>
      <ModalSheet open={sheet} onClose={() => { closed.push('sheet'); setSheet(false); setConfirm(false); }} kicker="About" title="Card" dismissStyle="x" closeLabel="Close card">
        {lines}
      </ModalSheet>
      <ModalSheet open={confirm} onClose={() => { closed.push('confirm'); setConfirm(false); }} kicker="Confirm" title="Remove?" dismiss="cancel">
        Sure?
      </ModalSheet>
      <HelpSheet open={help} onClose={() => { closed.push('help'); setHelp(false); }} appName="Demo" sections={[{ title: 'One', items: [{ label: 'L', text: 'T' }] }]} />
      <AboutSheet open={about} onClose={() => { closed.push('about'); setAbout(false); }} appName="Demo" description="Desc" portalName="Horse Pocket" portalUrl="/" makerName="Kale" makerUrl="https://example.com" />
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
(window as any).hpReady = true;
