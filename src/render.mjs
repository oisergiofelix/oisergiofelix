// Content + scoreboard -> README markdown. Pure: the caller passes `now`.
// Only allowlisted item ids and validated logins from issues reach the output;
// issue titles, bodies and comments never do.

import { escapeHtml, fill, shortDate, votes } from './text.mjs';
import { isClosed } from './vote.mjs';

/**
 * @param {string} repo
 * @param {string} lang
 * @param {string} itemId
 * @param {string} body
 */
export function voteUrl(repo, lang, itemId, body) {
  const prefix = lang === 'pt-BR' ? 'voto' : 'vote';
  const query = new URLSearchParams({ title: `${prefix}: ${itemId}`, body });
  return `https://github.com/${repo}/issues/new?${query}`;
}

/**
 * @param {{ profile: any, round: any, result: import('./tally.mjs').Result, repo: string, now: Date }} input
 */
export function renderBoard({ profile, round, result, repo, now }) {
  const s = profile.game;
  const lang = profile.lang;
  /** @param {any} item */
  const label = (item) => item[lang];

  if (isClosed(round, now)) {
    const lines = result.rows.map((row, i) => `${i + 1}. ${label(row.item)} · ${votes(row.count, s)}`);
    const winner = result.total > 0 ? result.rows[0] : null;
    const head = winner
      ? fill(s.closed, { id: round.id, item: label(winner.item), votes: votes(winner.count, s) })
      : fill(s.closed_empty, { id: round.id });
    return [head, '', ...lines].join('\n');
  }

  const header = fill(s.round, { id: round.id, date: shortDate(round.closes, lang) });
  /** The item name is the vote link: a bigger tap target on mobile. @param {any} item */
  const link = (item) => `[**${label(item)}**](${voteUrl(repo, lang, item.id, s.issue_body)})`;

  if (result.total === 0) {
    const lines = round.items.map((/** @type {any} */ item) => `- ${link(item)}`);
    return [header, '', ...lines, '', `_${s.empty}_`].join('\n');
  }

  const lines = result.rows.map((row, i) => `${i + 1}. ${link(row.item)} · ${votes(row.count, s)}`);
  const last = result.last
    ? fill(s.last_vote, { login: result.last.login, date: shortDate(result.last.at, lang) })
    : '';
  return [header, '', ...lines, '', `_${last}_`].join('\n');
}

/**
 * @param {string} template
 * @param {Record<string, string>} vars
 */
export function fillTemplate(template, vars) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in vars)) throw new Error(`Template uses {{${key}}} but no value was given`);
    return vars[key];
  });
}

/**
 * @param {{ template: string, profile: any, round: any, result: import('./tally.mjs').Result,
 *   repo: string, now: Date, hero: { light: string, dark: string } }} input
 */
export function renderReadme({ template, profile, round, result, repo, now, hero }) {
  const p = profile;
  const entries = p.changelog.entries;

  return fillTemplate(template, {
    other_lang_href: escapeHtml(p.other_lang.href),
    other_lang_label: escapeHtml(p.other_lang.label),
    hero_light: escapeHtml(hero.light),
    hero_dark: escapeHtml(hero.dark),
    hero_alt: escapeHtml(p.hero.alt),
    intro: p.intro,
    changelog_title: p.changelog.title,
    changelog: entries
      .map((/** @type {any} */ e) => `- \`${e.version}\` **${e.place}** <sub>${e.year}</sub> ${e.line}`)
      .join('\n'),
    changelog_more: p.changelog.more,
    changelog_notes: entries
      .map((/** @type {any} */ e) => `**${e.version} · ${e.place}**<br>\n${e.notes}`)
      .join('\n\n'),
    game_title: p.game.title,
    game_intro: fill(p.game.intro, { roadmap: round.roadmap }),
    board: renderBoard({ profile, round, result, repo, now }),
    game_rules: p.game.rules,
    known_issues_title: p.known_issues.title,
    known_issues: p.known_issues.items.map((/** @type {string} */ text) => `- [ ] ${text}`).join('\n'),
    links: p.links.map((/** @type {any} */ l) => `[${l.label}](${l.href})`).join(' · '),
  });
}
