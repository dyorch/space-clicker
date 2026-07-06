import { BACKUP_KEY, EXPORT_PREFIX, SAVE_KEY } from '../constants';
import type { StorageLike } from '../types';
import { runMigrations } from './migrations';
import { saveFileSchema, type SaveFile } from './schema';

export type LoadResult =
  | { kind: 'ok'; save: SaveFile }
  | { kind: 'none' }
  | { kind: 'corrupt' };

export type DecodeResult =
  | { ok: true; save: SaveFile }
  | { ok: false; reason: 'invalid' | 'corrupt' };

/** parse -> migrate -> validate. Returns null on any failure. */
export function parseSave(raw: string): SaveFile | null {
  try {
    const json: unknown = JSON.parse(raw);
    const migrated = runMigrations(json);
    const result = saveFileSchema.safeParse(migrated);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

/**
 * A corrupt save is never deleted: the raw string is copied to a backup key so
 * the player (or a future version with a fix) can still recover it.
 */
export function loadSave(storage: StorageLike): LoadResult {
  let raw: string | null;
  try {
    raw = storage.getItem(SAVE_KEY);
  } catch {
    return { kind: 'none' };
  }
  if (raw === null) return { kind: 'none' };
  const save = parseSave(raw);
  if (!save) {
    try {
      storage.setItem(BACKUP_KEY, raw);
    } catch {
      // Backup is best-effort.
    }
    return { kind: 'corrupt' };
  }
  return { kind: 'ok', save };
}

export function persistSave(storage: StorageLike, save: SaveFile): boolean {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

export function encodeSave(save: SaveFile): string {
  return EXPORT_PREFIX + toBase64(JSON.stringify(save));
}

/** Import path reuses the exact same validate+migrate pipeline as loading. */
export function decodeSave(text: string): DecodeResult {
  const trimmed = text.trim();
  if (!trimmed.startsWith(EXPORT_PREFIX)) return { ok: false, reason: 'invalid' };
  let raw: string;
  try {
    raw = fromBase64(trimmed.slice(EXPORT_PREFIX.length));
  } catch {
    return { ok: false, reason: 'invalid' };
  }
  const save = parseSave(raw);
  return save ? { ok: true, save } : { ok: false, reason: 'corrupt' };
}

export function safeLocalStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    // Some privacy modes throw on any localStorage access.
    return null;
  }
}

/* UTF-8-safe base64 (btoa alone breaks on non-Latin1 characters). */

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(base64: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}
