// Turns an issue title into a decision. Pure: no I/O, no clock.
// The title is untrusted input: it is matched against a strict pattern and an
// allowlist of item ids, and never reaches a shell or the README.

const PREFIX = /^\s*(vote|voto)\b/i;
const VOTE = /^\s*(vote|voto)\s*:\s*([a-z0-9-]{1,40})\s*$/i;

/**
 * @typedef {{ id: string }} Item
 * @typedef {{ id: number, closes: string, items: Item[] }} Round
 * @typedef {{ action: 'ignore' }
 *   | { action: 'reject', lang: string, reason: 'unknown' | 'closed' }
 *   | { action: 'accept', lang: string, itemId: string }} Decision
 */

/**
 * @param {{ title: string, isBot: boolean }} issue
 * @param {Round} round
 * @param {Date} now
 * @returns {Decision}
 */
export function decideVote(issue, round, now) {
  const prefix = PREFIX.exec(issue.title);
  if (!prefix || issue.isBot) return { action: 'ignore' };

  const lang = prefix[1].toLowerCase() === 'voto' ? 'pt-BR' : 'en';
  if (isClosed(round, now)) return { action: 'reject', lang, reason: 'closed' };

  const match = VOTE.exec(issue.title);
  const itemId = match?.[2].toLowerCase();
  if (!itemId || !round.items.some((item) => item.id === itemId)) {
    return { action: 'reject', lang, reason: 'unknown' };
  }
  return { action: 'accept', lang, itemId };
}

/**
 * @param {{ closes: string }} round
 * @param {Date} now
 */
export function isClosed(round, now) {
  return now.getTime() > new Date(round.closes).getTime();
}
