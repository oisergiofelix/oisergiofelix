// Small text helpers shared by every renderer. All pure.

/**
 * Replaces `{key}` placeholders. Throws on a missing key so a typo in
 * content/ fails the build instead of shipping "{item}" to the profile.
 * @param {string} template
 * @param {Record<string, string | number>} vars
 */
export function fill(template, vars) {
  return template.replace(/\{(\w+)\}/g, (_, key) => {
    if (!(key in vars)) throw new Error(`Missing value for {${key}} in "${template}"`);
    return String(vars[key]);
  });
}

/**
 * @param {number} n
 * @param {{ votes_one: string, votes_other: string }} strings
 */
export function votes(n, strings) {
  return fill(n === 1 ? strings.votes_one : strings.votes_other, { n });
}

const MONTHS = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  'pt-BR': ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
};

/**
 * Short, locale-independent date from the YYYY-MM-DD prefix of an ISO string.
 * Avoids Intl so the output is identical on every machine.
 * @param {string} iso
 * @param {string} lang
 */
export function shortDate(iso, lang) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) throw new Error(`Not an ISO date: ${iso}`);
  const month = (lang === 'pt-BR' ? MONTHS['pt-BR'] : MONTHS.en)[Number(match[2]) - 1];
  const day = Number(match[3]);
  return lang === 'pt-BR' ? `${day} ${month}` : `${month} ${day}`;
}

/** @param {string} value */
export function escapeXml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

/** Same rules as XML; used for attribute values inside the README template. */
export const escapeHtml = escapeXml;

/**
 * GitHub logins are 1-39 chars of letters, digits and single hyphens.
 * Anything else is not a login we will print.
 * @param {string} login
 */
export function isLogin(login) {
  return /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/.test(login);
}
