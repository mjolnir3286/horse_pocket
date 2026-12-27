/** The tappable micro-apps shown inside a shipped app: two styles for each of the six genres. */
import { useRef, useState, type PointerEvent } from 'react';
import { tone } from '../lib/audio';
import type { Genre } from '../lib/config';

function Calculator() {
  const [text, setText] = useState('0');
  const [held, setHeld] = useState<{ value: number; op: string } | null>(null);
  const [fresh, setFresh] = useState(true);
  const solve = () => {
    if (!held) return Number(text);
    const b = Number(text);
    const r = held.op === '+' ? held.value + b : held.op === '−' ? held.value - b : held.op === '×' ? held.value * b : b === 0 ? 0 : held.value / b;
    return Math.round(r * 1e6) / 1e6;
  };
  const press = (k: string) => {
    if (/\d/.test(k)) {
      setText(fresh || text === '0' ? k : (text + k).slice(0, 10));
      setFresh(false);
    } else if (k === 'C') {
      setText('0');
      setHeld(null);
      setFresh(true);
    } else {
      const value = solve();
      setText(String(value).slice(0, 12));
      setHeld(k === '=' ? null : { value, op: k });
      setFresh(true);
    }
  };
  return (
    <>
      <output className="toy-screen">{text}</output>
      <div className="toy-keys">
        {['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', 'C', '0', '=', '+'].map((k) => (
          <button key={k} type="button" onClick={() => press(k)}>{k}</button>
        ))}
      </div>
    </>
  );
}

function Utility() {
  const [value, setValue] = useState(20);
  return (
    <>
      <output className="toy-screen">{value}°C = {Math.round(value * 1.8 + 32)}°F</output>
      <input type="range" min={-40} max={100} value={value} onChange={(e) => setValue(Number(e.target.value))} aria-label="Temperature" />
      <div className="toy-keys two">
        <button type="button" onClick={() => setValue(0)}>Freezing</button>
        <button type="button" onClick={() => setValue(100)}>Boiling</button>
      </div>
    </>
  );
}

function Tracker() {
  const [done, setDone] = useState<string[]>([]);
  return (
    <>
      <output className="toy-screen">{done.length}/4 today</output>
      {['Drink water', 'Stretch', 'Read a page', 'Touch grass'].map((h) => (
        <label key={h} className="toy-line">
          <input type="checkbox" checked={done.includes(h)} onChange={() => setDone((d) => (d.includes(h) ? d.filter((x) => x !== h) : [...d, h]))} />
          {h}
        </label>
      ))}
    </>
  );
}

function Log() {
  const [items, setItems] = useState<string[]>(['Shipped something']);
  return (
    <>
      <div className="toy-keys two">
        {['😀', '😐', '😴', '🔥'].map((m) => (
          <button key={m} type="button" onClick={() => setItems((l) => [`${m} Entry ${l.length + 1}`, ...l].slice(0, 6))}>{m}</button>
        ))}
      </div>
      {items.map((t) => <p key={t} className="toy-line">{t}</p>)}
    </>
  );
}

const PAGES = [
  ['Why bugs are called bugs', 'A moth was once taped into a computer logbook as the “first actual case of bug being found”.'],
  ['Binary in one breath', 'Each place is worth double the one before: 1, 2, 4, 8, 16.'],
  ['The duck method', 'Explain your code aloud to a rubber duck. The answer often shows up halfway.'],
];
function Reader() {
  const [page, setPage] = useState(0);
  return (
    <>
      <h3>{PAGES[page]![0]}</h3>
      <p>{PAGES[page]![1]}</p>
      <div className="toy-keys two">
        <button type="button" onClick={() => setPage((page + PAGES.length - 1) % PAGES.length)}>◀ Back</button>
        <button type="button" onClick={() => setPage((page + 1) % PAGES.length)}>Next ▶</button>
      </div>
    </>
  );
}

const TERMS = [
  ['Cache', 'A nearby copy kept so you don’t fetch it twice.'],
  ['Commit', 'A saved snapshot of your changes.'],
  ['Latency', 'The wait before something starts to arrive.'],
  ['Recursion', 'See: Recursion.'],
  ['Token', 'A small chunk of text a model reads or writes.'],
];
function Reference() {
  const [open, setOpen] = useState('');
  return (
    <>
      {TERMS.map(([term, meaning]) => (
        <button key={term} type="button" className="toy-line" aria-expanded={open === term} onClick={() => setOpen(open === term ? '' : term!)}>
          <strong>{term}</strong>
          {open === term && <span>{meaning}</span>}
        </button>
      ))}
    </>
  );
}

function Synth() {
  const notes = [262, 294, 330, 349, 392, 440, 494, 523];
  const [wave, setWave] = useState<OscillatorType>('square');
  return (
    <>
      <div className="toy-pads">
        {notes.map((f, i) => (
          <button key={f} type="button" onPointerDown={() => tone(f, 0.3, wave, 0.08)} onKeyDown={(e) => e.key === 'Enter' && tone(f, 0.3, wave, 0.08)}>{'CDEFGABC'[i]}</button>
        ))}
      </div>
      <div className="toy-keys two">
        {(['square', 'triangle'] as const).map((w) => (
          <button key={w} type="button" aria-pressed={wave === w} onClick={() => setWave(w)}>{w}</button>
        ))}
      </div>
    </>
  );
}

function Sketch() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const draw = (e: PointerEvent<HTMLCanvasElement>) => {
    const el = canvas.current;
    const g = el?.getContext('2d');
    if (!el || !g || e.buttons === 0) return;
    const r = el.getBoundingClientRect();
    g.fillStyle = getComputedStyle(el).color;
    g.fillRect(Math.floor(((e.clientX - r.left) / r.width) * 40) * 6, Math.floor(((e.clientY - r.top) / r.height) * 30) * 6, 6, 6);
  };
  return (
    <>
      <canvas ref={canvas} width={240} height={180} className="toy-canvas" onPointerDown={draw} onPointerMove={draw} aria-label="Sketch pad" />
      <div className="toy-keys two">
        <button type="button" onClick={() => canvas.current?.getContext('2d')?.clearRect(0, 0, 240, 180)}>Clear</button>
      </div>
    </>
  );
}

const shift = (text: string, by: number) => text.replace(/[A-Z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 65 + by + 26) % 26) + 65));
function Cipher() {
  const [text, setText] = useState('HELLO BOSS');
  const [by, setBy] = useState(3);
  return (
    <>
      <input className="toy-input" value={text} maxLength={24} onChange={(e) => setText(e.target.value.toUpperCase())} aria-label="Message" />
      <output className="toy-screen">{shift(text, by)}</output>
      <input type="range" min={1} max={25} value={by} onChange={(e) => setBy(Number(e.target.value))} aria-label="Shift" />
    </>
  );
}

function Vault() {
  const [code, setCode] = useState('');
  const open = code === '0404';
  return (
    <>
      <output className="toy-screen">{open ? '🔓 One (1) sticky note' : code.replace(/./g, '●') || 'LOCKED'}</output>
      <p>Hint: the code every web page dreads, four digits.</p>
      <div className="toy-keys">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0'].map((k) => (
          <button key={k} type="button" onClick={() => setCode(k === 'C' ? '' : (code.length >= 4 ? k : code + k))}>{k}</button>
        ))}
      </div>
    </>
  );
}

function Reflex() {
  const [spot, setSpot] = useState(4);
  const [score, setScore] = useState(0);
  return (
    <>
      <output className="toy-screen">Hits {score}</output>
      <div className="toy-grid">
        {Array.from({ length: 9 }, (_, i) => (
          <button key={i} type="button" aria-label={i === spot ? 'Target' : 'Empty'} onClick={() => {
            if (i !== spot) return setScore(0);
            setScore(score + 1);
            setSpot((spot + 1 + Math.floor(Math.random() * 8)) % 9);
          }}>{i === spot ? '●' : ''}</button>
        ))}
      </div>
    </>
  );
}

const toggle = (cells: boolean[], i: number) => cells.map((on, j) => (j === i || (Math.abs(j - i) === 3) || (Math.abs(j - i) === 1 && Math.floor(i / 3) === Math.floor(j / 3)) ? !on : on));
function Puzzle() {
  const [cells, setCells] = useState(() => [0, 4, 8].reduce(toggle, Array<boolean>(9).fill(false)));
  const solved = cells.every((c) => !c);
  return (
    <>
      <output className="toy-screen">{solved ? 'Solved!' : 'Lights out'}</output>
      <div className="toy-grid">
        {cells.map((on, i) => (
          <button key={i} type="button" aria-pressed={on} aria-label={`Light ${i + 1}`} onClick={() => setCells(toggle(cells, i))}>{on ? '■' : '□'}</button>
        ))}
      </div>
    </>
  );
}

const TOYS: Record<Genre, readonly [() => React.JSX.Element, () => React.JSX.Element]> = {
  tool: [Utility, Calculator],
  personal: [Tracker, Log],
  educational: [Reader, Reference],
  creative: [Synth, Sketch],
  security: [Cipher, Vault],
  arcade: [Reflex, Puzzle],
};

export function Toy({ genre, style }: { genre: Genre; style: 0 | 1 }) {
  const View = TOYS[genre][style];
  return <View />;
}
