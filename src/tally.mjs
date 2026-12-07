// Derives the scoreboard from issues. There is no stored state: every run
// recounts from scratch, so running twice gives the same result and a
// cancelled run loses nothing.

import { isLogin } from './text.mjs';

/**
 * @typedef {{ login: string, itemId: string, at: string }} Vote
 * @typedef {{ id: string }} Item
 * @typedef {{ item: Item, count: number }} Row
 * @typedef {{ rows: Row[], total: number, last: Vote | null }} Result
 */

/**
 * Votes come from labels the bot set after validating, never from the title,
 * so editing a closed issue's title cannot change a vote.
 * @param {any[]} issues GitHub REST issue objects
 * @param {{ id: number, items: Item[] }} round
 * @returns {Vote[]}
 */
export function votesFromIssues(issues, round) {
  const roundLabel = `round-${round.id}`;
  const ids = new Set(round.items.map((item) => item.id));
  /** @type {Vote[]} */
  const result = [];
  for (const issue of issues) {
    const labels = (issue.labels ?? []).map((/** @type {any} */ l) => (typeof l === 'string' ? l : l.name));
    if (!labels.includes(roundLabel) || labels.includes('invalid')) continue;
    if (issue.user?.type === 'Bot' || !isLogin(issue.user?.login ?? '')) continue;
    const itemLabel = labels.find((/** @type {string} */ l) => l.startsWith('item-'));
    const itemId = itemLabel?.slice('item-'.length);
    if (!itemId || !ids.has(itemId)) continue;
    result.push({ login: issue.user.login, itemId, at: issue.created_at });
  }
  return result;
}

/**
 * One vote per person per round; the latest one counts.
 * Ties keep the order of content/rounds.yml.
 * @param {Vote[]} votes
 * @param {Item[]} items
 * @returns {Result}
 */
export function tally(votes, items) {
  /** @type {Map<string, Vote>} */
  const latest = new Map();
  for (const vote of votes) {
    const key = vote.login.toLowerCase();
    const seen = latest.get(key);
    if (!seen || vote.at > seen.at) latest.set(key, vote);
  }

  const counted = [...latest.values()];
  const rows = items
    .map((item, order) => ({ item, order, count: counted.filter((v) => v.itemId === item.id).length }))
    .sort((a, b) => b.count - a.count || a.order - b.order)
    .map(({ item, count }) => ({ item, count }));

  const last = counted.reduce((/** @type {Vote | null} */ acc, v) => (!acc || v.at > acc.at ? v : acc), null);
  return { rows, total: counted.length, last };
}

/**
 * @param {Result} result
 * @param {string} itemId
 */
export function rankOf(result, itemId) {
  return result.rows.findIndex((row) => row.item.id === itemId) + 1;
}
