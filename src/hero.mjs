// The hero card: name, bio and a tiny board where an idea gets tested and
// moves from Later to Now. One animation, played once. Pure SVG + CSS: no JS,
// no external fonts, no metadata. Palette borrowed from fuzoo.

import { escapeXml } from './text.mjs';

const THEMES = {
  light: { bg: '#fbf9f4', line: '#e6dfd3', column: '#f3eee4', fg: '#1a1a1a', mute: '#6b6560', faint: '#a39b92', glow: '#ffe6dc' },
  dark: { bg: '#1b1917', line: '#2a2724', column: '#141312', fg: '#f5f1e8', mute: '#9a938b', faint: '#6b6560', glow: '#3a2116' },
};
const ACCENT = '#ff5a1f';
const FONT = "ui-rounded, 'SF Pro Rounded', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

const W = 800;
const H = 470;
const COL = { x: 56, y: 300, w: 216, h: 126, gap: 20 };
const STEP = COL.w + COL.gap;
const CARD = { x: COL.x + 16, y: COL.y + 50, w: 184, h: 56 };

/**
 * @param {{ theme: 'light' | 'dark', hero: { name: string, bio: string[], alt: string,
 *   columns: string[], card: string, stamp: string } }} input
 */
export function heroSvg({ theme, hero }) {
  const c = THEMES[theme];
  const e = escapeXml;

  const columns = hero.columns
    .map((label, i) => {
      const x = COL.x + i * STEP;
      const now = i === hero.columns.length - 1 ? ' now' : '';
      return [
        `<rect class="col${now}" x="${x}" y="${COL.y}" width="${COL.w}" height="${COL.h}" rx="18"/>`,
        `<text class="label${now}" x="${x + 20}" y="${COL.y + 32}">${e(label.toUpperCase())}</text>`,
      ].join('');
    })
    .join('');

  const bio = hero.bio
    .map((line, i) => `<text class="bio" x="56" y="${164 + i * 44}">${e(line)}</text>`)
    .join('');

  const travel = STEP * (hero.columns.length - 1);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t">
<title id="t">${e(hero.alt)}</title>
<style>
text{font-family:${FONT}}
.name{font-size:68px;font-weight:800;letter-spacing:-1.5px;fill:${c.fg}}
.bio{font-size:34px;font-weight:500;fill:${c.mute}}
.col{fill:${c.column}}
.label{font-size:17px;font-weight:700;letter-spacing:2px;fill:${c.faint}}
.card-text{font-size:24px;font-weight:650;fill:${c.fg}}
.stamp-text{font-size:14px;font-weight:800;fill:#fff}
.card{animation:move 5s cubic-bezier(.2,.7,.2,1) .8s both}
.stamp{transform-box:fill-box;transform-origin:center;animation:pop 5s ease-out .8s both}
.col.now{animation:glow 5s ease .8s both}
.label.now{animation:accent 5s ease .8s both}
@keyframes move{0%,20%{transform:translateX(0)}40%,55%{transform:translateX(${STEP}px)}75%,100%{transform:translateX(${travel}px)}}
@keyframes pop{0%,42%{opacity:0;transform:scale(.4) rotate(-6deg)}48%{opacity:1;transform:scale(1.15) rotate(-6deg)}52%,100%{opacity:1;transform:scale(1) rotate(-6deg)}}
@keyframes glow{0%,74%{fill:${c.column}}82%,100%{fill:${c.glow}}}
@keyframes accent{0%,74%{fill:${c.faint}}82%,100%{fill:${ACCENT}}}
@media (prefers-reduced-motion:reduce){
.card{animation:none;transform:translateX(${travel}px)}
.stamp{animation:none;opacity:1;transform:rotate(-6deg)}
.col.now{animation:none;fill:${c.glow}}
.label.now{animation:none;fill:${ACCENT}}
}
</style>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="28" fill="${c.bg}" stroke="${c.line}"/>
<text class="name" x="53" y="108">${e(hero.name)}</text>
${bio}
${columns}
<g class="card">
<rect x="${CARD.x}" y="${CARD.y}" width="${CARD.w}" height="${CARD.h}" rx="14" fill="${c.bg}" stroke="${ACCENT}" stroke-width="2"/>
<text class="card-text" x="${CARD.x + 20}" y="${CARD.y + 36}">${e(hero.card)}</text>
<g class="stamp">
<rect x="${CARD.x + 104}" y="${CARD.y - 16}" width="100" height="28" rx="14" fill="${ACCENT}"/>
<text class="stamp-text" x="${CARD.x + 154}" y="${CARD.y + 3}" text-anchor="middle">✓ ${e(hero.stamp)}</text>
</g>
</g>
</svg>
`;
}
