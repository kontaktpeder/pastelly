const STORAGE_KEY = 'pastelly_pending_invite_code';

export function normalizeInviteCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

export function isPlausibleInviteCode(code: string): boolean {
  return /^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code);
}

export function extractInviteCodeFromText(raw: string): string | null {
  const text = raw.toUpperCase();
  const labeled = text.match(/(?:KODE|CODE)\s*[:：]?\s*([A-Z0-9]{4}-[A-Z0-9]{4})(?![A-Z0-9-])/);
  if (labeled?.[1] && isPlausibleInviteCode(labeled[1])) return labeled[1];
  const fromUrl = text.match(/[?&](?:CODE|INVITE)=([A-Z0-9]{4}-[A-Z0-9]{4})(?![A-Z0-9-])/);
  if (fromUrl?.[1] && isPlausibleInviteCode(fromUrl[1])) return fromUrl[1];
  const standalone = text.match(/(?:^|[^A-Z0-9-])([A-Z0-9]{4}-[A-Z0-9]{4})(?![A-Z0-9-])/);
  if (standalone?.[1] && isPlausibleInviteCode(standalone[1])) return standalone[1];
  const normalized = normalizeInviteCode(raw);
  return isPlausibleInviteCode(normalized) ? normalized : null;
}

export function setPendingInviteCode(code: string): void {
  const normalized = normalizeInviteCode(code);
  if (!isPlausibleInviteCode(normalized)) return;
  globalThis.localStorage?.setItem(STORAGE_KEY, normalized);
}

export function peekPendingInviteCode(): string | null {
  const value = globalThis.localStorage?.getItem(STORAGE_KEY);
  return value && isPlausibleInviteCode(value) ? value : null;
}

export function clearPendingInviteCode(): void {
  globalThis.localStorage?.removeItem(STORAGE_KEY);
}

export function inviteJoinError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('allerede') || lower.includes('already')) {
    return 'Du er allerede med i denne kalenderen.';
  }
  if (
    lower.includes('invalid') ||
    lower.includes('expired') ||
    lower.includes('ugyldig') ||
    lower.includes('utløpt')
  ) {
    return 'Koden er ugyldig eller utløpt.';
  }
  return 'Kunne ikke bli med i kalenderen. Prøv igjen.';
}
