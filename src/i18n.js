/* Language / Dil: saved choice -> browser language (tr|en) -> English. */
const LANG_KEY = 'ke-lang';
function detectLang(saved, list) {
  if (saved === 'tr' || saved === 'en') return saved;
  for (const l of list || []) {
    const c = String(l).toLowerCase().split('-')[0];
    if (c === 'tr' || c === 'en') return c;
  }
  return 'en';
}
let LANG = detectLang(
  (() => { try { return typeof window === 'undefined' ? null : localStorage.getItem(LANG_KEY); } catch (e) { return null; } })(),
  typeof navigator === 'undefined' ? [] : (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language])
);
const T = (en, tr) => (LANG === 'tr' ? tr : en);
if (typeof module !== 'undefined' && module.exports) module.exports = { detectLang };
