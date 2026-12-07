// Guards the published files: AI-slop vocabulary, word budget and privacy.
// Pure functions; main.mjs reads the files and sets the exit code.

// Portuguese needs about 10% more words than English for the same content.
export const WORD_BUDGET = { en: 200, 'pt-BR': 220 };

const BANNED = [
  // English
  'passionate', 'journey', 'leverage', 'leveraging', 'empower', 'empowering', 'elevate', 'elevating',
  'seamless', 'seamlessly', 'robust', 'unlock', 'unlocking', 'crafting', 'delve', 'driven by',
  'at the intersection of', 'turning ideas into', 'fueled by', 'currently learning', "let's connect",
  // Português
  'jornada', 'potencializar', 'alavancar', 'elevar', 'apaixonado por', 'fazer a diferença',
  'nativo em ia', 'nativos em ia', 'no fim do dia', 'transformar ideias em', 'bora',
];

/** @param {string} term */
function wordPattern(term) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'iu');
}

/**
 * @param {string} text
 * @returns {string[]}
 */
export function findSlop(text) {
  const found = BANNED.filter((term) => wordPattern(term).test(text));
  if (text.includes('🚀')) found.push('🚀');
  const dashes = (text.match(/—/g) ?? []).length;
  if (dashes > 2) found.push(`${dashes} em dashes (max 2)`);
  return found;
}

/**
 * Words a visitor reads without opening anything: drops comments, <details>,
 * the hero <picture>, HTML tags, link targets and markdown symbols.
 * @param {string} markdown
 */
export function visibleWords(markdown) {
  const text = markdown
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<details>[\s\S]*?<\/details>/g, ' ')
    .replace(/<picture>[\s\S]*?<\/picture>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ');
  return text.split(/\s+/).filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
}

const PRIVACY = [
  { name: 'local path', pattern: /\/Users\/[A-Za-z]/ },
  { name: 'editor metadata', pattern: /<metadata|inkscape:|sodipodi:|data-figma|xmlns:serif/i },
  { name: 'e-mail', pattern: /[A-Za-z0-9._%+-]+@(?!users\.noreply\.github\.com)[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/ },
  { name: 'phone', pattern: /(?:\+?55[\s-]?)?\(?\d{2}\)?[\s-]?9[\s-]?\d{4}[\s-]?\d{4}/ },
];

/**
 * @param {string} text
 * @returns {string[]}
 */
export function findPrivacyLeaks(text) {
  return PRIVACY.filter(({ pattern }) => pattern.test(text)).map(({ name }) => name);
}
