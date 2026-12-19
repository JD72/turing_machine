import { messages } from '../data/messages.js';
import { enExamples } from '../data/enExamples.js';
import { enQuiz } from '../data/enQuiz.js';

export function normalizeLanguage(value) {
  return value === 'en' ? 'en' : 'ru';
}

export function t(language, key, params = {}) {
  const lang = normalizeLanguage(language);
  const template = messages[lang][key] ?? messages.ru[key] ?? key;
  return template.replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? `{${name}}`));
}

export function quote(value, language) {
  return normalizeLanguage(language) === 'en' ? `“${value}”` : `«${value}»`;
}

export function localizeExample(example, language) {
  const lang = normalizeLanguage(language);
  if (lang === 'ru') return example;
  const translation = enExamples[example.id];
  if (!translation) return example;
  const { states, cues, ...fields } = translation;
  return {
    ...example,
    ...fields,
    language: lang,
    states: example.states.map((state) => ({ ...state, ...states[state.id] })),
    transitions: Object.fromEntries(Object.entries(example.transitions).map(([from, rules]) => [
      from,
      Object.fromEntries(Object.entries(rules).map(([symbol, rule]) => [symbol, {
        ...rule,
        cue: cues[from]?.[symbol] || rule.cue,
      }])),
    ])),
  };
}

export function localizeQuizItem(item, index, language) {
  if (normalizeLanguage(language) === 'ru') return item;
  return { ...item, ...enQuiz[index], correct: item.correct, language: 'en' };
}

const textSelectors = {
  '.skip-link': 'skip',
  '.top-nav a[href="#lab"]': 'nav.lab',
  '.top-nav a[href="#compare"]': 'nav.compare',
  '.nav-quiz-label': 'nav.quiz',
  '.top-progress small': 'progress.examples',
  '.primary-link-label': 'hero.watch',
  '.hero-help > summary': 'hero.helpSummary',
  '.hero-help > p': 'hero.helpText',
  '.key-item:nth-child(1) > summary > span': 'key.executor',
  '.key-item:nth-child(1) > p': 'key.executorText',
  '.key-item:nth-child(2) > summary > span': 'key.symbol',
  '.key-item:nth-child(2) > p': 'key.symbolText',
  '.key-item:nth-child(3) > summary > span': 'key.path',
  '.key-item:nth-child(3) > p': 'key.pathText',
  '.key-item:nth-child(4) > summary > span': 'key.tape',
  '.key-item:nth-child(4) > p': 'key.tapeText',
  '#labTitle': 'lab.title',
  '.panel-kicker-label': 'examples.kicker',
  '.side-help > summary': 'examples.how',
  '.side-help > p': 'examples.howText',
  '.task-details > summary': 'task',
  '.graph-legend > span:nth-child(1) .legend-text': 'scene.now',
  '.graph-legend > span:nth-child(2) .legend-text': 'scene.finish',
  '#webglFallback': 'scene.fallback',
  '#stateDetails > summary > span': 'state.summary',
  '#inspectorCurrent': 'state.current',
  '.rule-details > summary': 'formal',
  '.speed-control .sr-only': 'playback.speed',
  '.result-details > summary': 'result.why',
  '.example-note > summary': 'note.summary',
  '.noscript-message': 'noscript',
  '.big-idea > summary': 'compare.idea',
  '.big-idea > p': 'compare.ideaText',
  '.compare-visual > svg:nth-child(1) .compare-label': 'compare.dfa',
  '.compare-visual > svg:nth-child(2) .compare-label': 'compare.tm',
  '.compare-visual > svg:nth-child(1) .compare-symbol': 'compare.forward',
  '.compare-visual > svg:nth-child(2) .compare-symbol': 'compare.both',
  '.compare-disclosures details:nth-child(1) > summary': 'compare.readOnly',
  '.compare-disclosures details:nth-child(1) li:nth-child(1)': 'compare.readOnly1',
  '.compare-disclosures details:nth-child(1) li:nth-child(2)': 'compare.readOnly2',
  '.compare-disclosures details:nth-child(1) li:nth-child(3)': 'compare.readOnly3',
  '.compare-disclosures details:nth-child(2) > summary': 'compare.write',
  '.compare-disclosures details:nth-child(2) li:nth-child(1)': 'compare.write1',
  '.compare-disclosures details:nth-child(2) li:nth-child(2)': 'compare.write2',
  '.compare-disclosures details:nth-child(2) li:nth-child(3)': 'compare.write3',
  '.quiz-summary h2': 'quiz.title',
  '.quiz-summary > span:not(.quiz-best)': 'quiz.questions',
  '.study-plan > summary': 'quiz.study',
  'footer > span': 'footer.tagline',
};

const htmlSelectors = {
  '.brand > span:last-child': 'brand.html',
  '.eyebrow': 'hero.eyebrow',
  '#heroTitle': 'hero.title',
  '#compareTitle': 'compare.title',
  '.study-plan li:nth-child(1) p': 'quiz.study1',
  '.study-plan li:nth-child(2) p': 'quiz.study2',
  '.study-plan li:nth-child(3) p': 'quiz.study3',
};

const attributeSelectors = [
  ['.topbar .brand', 'aria-label', 'brand.aria'],
  ['.top-nav', 'aria-label', 'nav.aria'],
  ['.top-progress', 'title', 'progress.title'],
  ['.visual-key', 'aria-label', 'key.aria'],
  ['.examples-panel', 'aria-label', 'examples.aria'],
  ['.graph-hint', 'title', 'scene.hintTitle'],
  ['#stateShortcuts', 'aria-label', 'state.shortcutsAria'],
  ['.preset-icon', 'title', 'presets.title'],
  ['.playback-controls', 'aria-label', 'playback.aria'],
  ['.speed-control', 'title', 'playback.speedTitle'],
  ['#speedSelect', 'aria-label', 'playback.speedAria'],
  ['#quizDots', 'aria-label', 'quiz.dotsAria'],
  ['.compare-visual > svg:nth-child(1)', 'aria-label', 'compare.dfaAria'],
  ['.compare-visual > svg:nth-child(2)', 'aria-label', 'compare.tmAria'],
  ['footer > a:last-child', 'aria-label', 'footer.top'],
  ['.preferences', 'aria-label', 'prefs.aria'],
  ['.language-switch', 'aria-label', 'prefs.language'],
];

export function applyStaticTranslations(language) {
  const lang = normalizeLanguage(language);
  document.documentElement.lang = lang;
  document.documentElement.dataset.language = lang;
  Object.entries(textSelectors).forEach(([selector, key]) => {
    document.querySelectorAll(selector).forEach((element) => { element.textContent = t(lang, key); });
  });
  Object.entries(htmlSelectors).forEach(([selector, key]) => {
    document.querySelectorAll(selector).forEach((element) => { element.innerHTML = t(lang, key); });
  });
  attributeSelectors.forEach(([selector, attribute, key]) => {
    document.querySelectorAll(selector).forEach((element) => element.setAttribute(attribute, t(lang, key)));
  });
  document.title = t(lang, 'meta.title');
  document.querySelector('meta[name="description"]')?.setAttribute('content', t(lang, 'meta.description'));
  const halfSpeed = document.querySelector('#speedSelect option[value="0.6"]');
  if (halfSpeed) halfSpeed.textContent = lang === 'en' ? '0.5×' : '0,5×';
}
