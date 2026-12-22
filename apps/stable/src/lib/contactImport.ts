import { parseVcf, pickedToCards, previewImport, type ImportPreview, type PickedContact, type RawCard } from './vcard';
import type { FieldDef, Person } from './people';

/** Largest .vcf file read (a phone's whole address book with photos stays well under this). */
export const MAX_FILE_BYTES = 20 * 1024 * 1024;

interface ContactsManager {
  select: (properties: string[], options?: { multiple?: boolean }) => Promise<PickedContact[]>;
  getProperties?: () => Promise<string[]>;
}

/** The browser contact picker (Chrome and Edge on Android), when there is one. */
export function contactPicker(): ContactsManager | null {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return null;
  if (!('contacts' in navigator) || !('ContactsManager' in window)) return null;
  return (navigator as unknown as { contacts: ContactsManager }).contacts;
}

export type ImportDefsArg = { fields: readonly FieldDef[]; dateFields: readonly FieldDef[] };

/** What reading a .vcf file or the phone's picker gave: a preview to review, nothing chosen, or a short error. */
export type ImportLoad = { kind: 'preview'; preview: ImportPreview } | { kind: 'cancelled' } | { kind: 'error'; message: string };

function loadCards(cards: RawCard[], people: readonly Person[], tagNames: readonly string[], defs: ImportDefsArg): ImportLoad {
  if (cards.length === 0) return { kind: 'error', message: 'No contacts found.' };
  return { kind: 'preview', preview: previewImport(cards, people, tagNames, defs) };
}

/** Reads a chosen .vcf file into an import preview. */
export async function loadVcfFile(file: File | undefined, people: readonly Person[], tagNames: readonly string[], defs: ImportDefsArg): Promise<ImportLoad> {
  if (!file) return { kind: 'cancelled' };
  if (file.size > MAX_FILE_BYTES) return { kind: 'error', message: 'File is too large.' };
  try {
    return loadCards(parseVcf(await file.text()), people, tagNames, defs);
  } catch {
    return { kind: 'error', message: "File couldn't be read." };
  }
}

/** Opens the phone's contact picker and turns the chosen contacts into an import preview. Closing it without choosing resolves with no contacts, which counts as a cancel. */
export async function loadFromPhone(picker: ContactsManager, people: readonly Person[], tagNames: readonly string[], defs: ImportDefsArg): Promise<ImportLoad> {
  try {
    const supported = (await picker.getProperties?.()) ?? ['name', 'email', 'tel'];
    const wanted = ['name', 'email', 'tel', 'address'].filter((p) => supported.includes(p));
    const picked = await picker.select(wanted, { multiple: true });
    if (picked.length === 0) return { kind: 'cancelled' };
    return loadCards(pickedToCards(picked), people, tagNames, defs);
  } catch {
    return { kind: 'error', message: "Couldn't open your contacts." };
  }
}
