/** Secrets. Nothing here is listed anywhere until it has been found. */
import { findEgg } from './actions.ts';
import { postChat } from './engine.ts';
import { replyQuip } from './names.ts';
import type { GameState } from './types.ts';

export const EGG_IDS = [
  'die', 'neigh', 'encrypted', 'sudo', 'hello', 'shipit', 'goodbot', 'studio-hp', 'app-hp',
  'footer-terms', 'footer-privacy', 'footer-faq', 'footer-bug',
  'force-push', 'nice-try', 'crt-degauss', 'refresh-anxiety', 'rubber-duck', 'phished',
] as const;

export const EGG_NAMES: Record<string, string> = {
  die: 'Roll a die',
  neigh: 'Stable manners',
  encrypted: 'Encrypted traffic',
  sudo: 'Superuser',
  hello: 'Hello, world',
  shipit: 'Ship it',
  goodbot: 'Good bot',
  'studio-hp': 'The real coin',
  'app-hp': 'Familiar face',
  'footer-terms': 'Fine print',
  'footer-privacy': 'Nothing to see',
  'footer-faq': 'Frequently asked',
  'footer-bug': 'Loose bug',
  'force-push': 'Force Push',
  'nice-try': 'Nice Try',
  'crt-degauss': 'CRT Degauss',
  'refresh-anxiety': 'Refresh Anxiety',
  'rubber-duck': 'Rubber Duck',
  phished: 'Phished!',
};

/** Real Horse Pocket apps, keyed by folder name, which is also their icon's subdomain. */
export const HP_APPS: Record<string, string> = {
  couch: 'Couch', wad: 'Wad', shed: 'Shed', loft: 'Loft', turn: 'Turn', stall: 'Stall', bleat: 'Bleat', leaf: 'Leaf',
  pffft: 'Pffft!', tencryption: 'Tencryption', sift: 'Sift', stable: 'Stable', founding: 'Founding', jockey: 'Jockey', handkerchief: 'Handkerchief',
};
const plain = (name: string) => name.toLowerCase().replace(/[^a-z]/g, '');

/** The Horse Pocket app a name copies, or null. */
export function realApp(name: string): string | null {
  const key = plain(name);
  return Object.prototype.hasOwnProperty.call(HP_APPS, key) ? key : null;
}
export const isHorsePocket = (name: string): boolean => plain(name) === 'horsepocket';

export function isGibberish(message: string): boolean {
  const text = message.trim().toLowerCase();
  if (text.length < 3) return false;
  if (/asdf|sdfg|dfgh|qwer|zxcv|hjkl|jkl;/.test(text)) return true;
  const words = text.match(/[a-z]+/g);
  if (!words) return !/\d/.test(text);
  const junk = words.filter((w) => w.length >= 4 && (!/[aeiouy]/.test(w) || /[^aeiouy]{5,}/.test(w) || /(.)\1{3,}/.test(w)));
  return junk.length > 0 && junk.length >= words.length / 2;
}

export type ChatEgg = 'die' | 'neigh' | 'encrypted' | 'sudo' | 'hello' | 'shipit' | 'goodbot' | 'force-push' | 'nice-try' | null;

export const normalizeChat = (message: string): string => message.trim().toLowerCase().replace(/[.!?,]+$/g, '').replace(/\s+/g, ' ');

export function chatEgg(message: string): ChatEgg {
  const t = normalizeChat(message);
  if (t === 'roll a die' || t === 'roll a dice') return 'die';
  if (isHorsePocket(t)) return 'neigh';
  if (t === 'sudo' || t.startsWith('sudo ')) return 'sudo';
  if (t === 'hello world' || t === 'hello, world') return 'hello';
  if (t === 'ship it' || t === 'shipit') return 'shipit';
  if (t === 'good bot') return 'goodbot';
  if (t === 'git push --force' || t === 'git push -f') return 'force-push';
  if (t === 'rm -rf *' || t === 'rm -rf /') return 'nice-try';
  return isGibberish(t) ? 'encrypted' : null;
}

export const RUBBER_DUCK_JOKES = [
  'Rubber duck: "Have you tried explaining the bug to me out loud?"',
  'Rubber duck debugging: the duck says nothing, but it knows.',
  'Rubber duck: "It works on my pond."',
];

/** Posts the player's message and the bots' answers. Returns the egg id when a new one was found. */
export function sendChat(s: GameState, message: string, now: number, rng: () => number = Math.random): string | null {
  void now;
  const text = message.trim().slice(0, 120);
  if (!text) return null;
  postChat(s, 'You', text);
  const hired = s.bots.map((b, i) => (b.licensed ? i : -1)).filter((i) => i >= 0);
  const names = ['Byte', 'Pip', 'Nova', 'Juno', 'Rex', 'Zed'];
  const pickIdx = hired.length > 0 ? hired[Math.floor(rng() * hired.length)]! : 0;
  const bot = names[pickIdx]!;
  const egg = chatEgg(text);
  if (egg === 'die') postChat(s, bot, `🎲 ${1 + Math.floor(rng() * 6)}`);
  else if (egg === 'neigh') {
    const sound = rng() < 0.5 ? 'Neigh!' : 'Pffft!';
    if (hired.length === 0) postChat(s, bot, sound);
    for (const i of hired) postChat(s, names[i]!, sound);
  } else if (egg === 'encrypted') postChat(s, bot, 'Encrypted traffic?');
  else if (egg === 'sudo') postChat(s, bot, 'This incident will be reported.');
  else if (egg === 'hello') postChat(s, bot, 'Hello, world. It never gets old.');
  else if (egg === 'shipit') postChat(s, bot, '🚀 Shipping without reading the diff.');
  else if (egg === 'goodbot') postChat(s, bot, 'beep ♥');
  else if (egg === 'force-push') postChat(s, bot, 'FORCE PUSH?! Everyone stop typing! Who rewrote main?!');
  else if (egg === 'nice-try') postChat(s, bot, 'Nice try. I moved the delete key somewhere safe. Nothing was deleted.');
  else {
    const reply = replyQuip(s.bots[pickIdx]?.lastReply, rng);
    if (s.bots[pickIdx]) s.bots[pickIdx]!.lastReply = reply;
    postChat(s, bot, reply);
  }
  return egg && findEgg(s, egg) ? egg : null;
}
