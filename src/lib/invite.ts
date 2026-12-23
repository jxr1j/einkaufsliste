import { isValidCode, normalizeCode } from '../domain/family-code';

/** Der Code steht hinter dem #, damit er nie an einen Webserver geschickt wird. */
export const inviteLink = (code: string) => `${location.origin}${import.meta.env.BASE_URL}#code=${code}`;

/** Liest den Code aus einem Einladungslink und räumt die Adresszeile auf. */
export function takeInviteCode(): string {
  const code = normalizeCode(new URLSearchParams(location.hash.slice(1)).get('code') ?? '');
  if (location.hash) history.replaceState(null, '', location.pathname);
  return isValidCode(code) ? code : '';
}
