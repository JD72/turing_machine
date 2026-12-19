import { examples, exampleById } from './data/examples.js';
import {
  createMachine, getTotalSteps, isDone, isValidInput, stepMachine,
} from './lib/machine.js';
import { readStorage, writeStorage } from './lib/storage.js';
import { applyStaticTranslations, localizeExample, normalizeLanguage, t } from './lib/i18n.js';
import { GraphScene } from './scene/GraphScene.js';
import { initQuiz } from './ui/quiz.js';
import { icon, symbolIcon } from './ui/icons.js';
import { getStepStory } from './ui/story.js';
import './style.css';

const $ = (id) => document.getElementById(id);
const ui = {
  canvas: $('graphCanvas'), type: $('machineType'), id: $('simId'), title: $('exampleTitle'),
  desc: $('exampleDesc'), alphabet: $('alphabetBadge'), input: $('inputString'), help: $('inputHelp'),
  inputLabel: $('inputLabel'), inputError: $('inputError'), run: $('runButton'), step: $('stepButton'),
  back: $('backButton'), reset: $('resetButton'), auto: $('autoButton'), speed: $('speedSelect'),
  stepLabel: $('stepLabel'), count: $('stepCount'), progress: $('progressBar'), progressTrack: $('progressTrack'),
  result: $('resultBox'), resultText: $('resultText'), resultShort: $('resultShort'), resultMark: $('resultMark'),
  status: $('statusDot'), exampleList: $('exampleList'), labProgress: $('labProgress'), topProgress: $('topProgress'),
  presetList: $('presetList'), explain: $('exampleExplain'), analogy: $('exampleAnalogy'), goal: $('exampleGoal'),
  inspectorLabel: $('inspectorLabel'), inspectorName: $('inspectorName'), inspectorNote: $('inspectorNote'),
  inspectorCurrent: $('inspectorCurrent'), stateShortcuts: $('stateShortcuts'), stateDetails: $('stateDetails'),
  cameraReset: $('cameraReset'), rotationToggle: $('rotationToggle'), webglFallback: $('webglFallback'),
  trackAccessible: $('trackAccessible'),
  sceneExplanation: $('sceneExplanation'), sceneMeaningLabel: $('sceneMeaningLabel'),
  sceneMeaningText: $('sceneMeaningText'), sceneRuleText: $('sceneRuleText'),
  themeToggle: $('themeToggle'),
};

let currentKey = 'suffix';
let language = normalizeLanguage(document.documentElement.dataset.language);
let theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
let current = localizeExample(exampleById[currentKey], language);
let quizController = null;
let machine = null;
let history = [];
let historyIndex = 0;
let totalSteps = 0;
let selectedState = null;
let timer = null;
let playing = false;
let graph = null;
let rotationEnabled = false;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const savedCompleted = readStorage('turing-lab:completed', []);
const completed = new Set(Array.isArray(savedCompleted) ? savedCompleted.filter((id) => exampleById[id]) : []);
const pad = (number) => String(number).padStart(2, '0');
const tr = (key, params = {}) => t(language, key, params);
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;',
}[character]));

function buildExampleList() {
  const localizedExamples = examples.map((example) => localizeExample(example, language));
  const groups = [...new Set(localizedExamples.map((example) => example.group))];
  ui.exampleList.replaceChildren();
  groups.forEach((group) => {
    const groupExamples = localizedExamples.filter((example) => example.group === group);
    const section = document.createElement('section');
    section.className = 'example-group';
    const title = document.createElement('h3');
    title.className = 'example-group-title';
    title.textContent = tr(groupExamples[0].kind === 'dfa' ? 'group.dfa' : 'group.tm');
    const cards = document.createElement('div');
    cards.className = 'example-group-cards';

    groupExamples.forEach((example) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'example-card';
      button.dataset.example = example.id;
      button.dataset.kind = example.kind;
      button.setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-label', tr('example.aria', {
        title: example.sidebarTitle,
        input: example.defaultInput || tr('input.empty'),
      }));
      const numberIcon = document.createElement('span');
      numberIcon.className = 'ex-icon';
      numberIcon.textContent = example.number;
      const copy = document.createElement('span');
      copy.className = 'ex-copy';
      const name = document.createElement('b');
      name.textContent = example.sidebarTitle;
      const preview = document.createElement('span');
      preview.className = 'ex-preview';
      preview.textContent = example.defaultInput || 'ε';
      preview.title = example.sidebarText;
      copy.append(name, preview);
      const check = document.createElement('span');
      check.className = 'ex-complete';
      check.innerHTML = icon('check');
      check.setAttribute('aria-hidden', 'true');
      check.hidden = true;
      button.append(numberIcon, copy, check);
      button.addEventListener('click', () => setExample(example.id));
      cards.appendChild(button);
    });
    section.append(title, cards);
    ui.exampleList.appendChild(section);
  });
}

function updateExampleCards() {
  document.querySelectorAll('.example-card').forEach((button) => {
    const active = button.dataset.example === currentKey;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
    const check = button.querySelector('.ex-complete');
    if (check) check.hidden = !completed.has(button.dataset.example);
  });
}

function updateProgress() {
  ui.topProgress.textContent = `${completed.size} / ${examples.length}`;
  ui.labProgress.textContent = `${completed.size} / ${examples.length}`;
  updateExampleCards();
}

function markCompleted(id) {
  if (completed.has(id)) return;
  completed.add(id);
  writeStorage('turing-lab:completed', [...completed]);
  updateProgress();
}

function buildPresets() {
  ui.presetList.replaceChildren();
  current.presets.forEach((value) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = value || 'ε';
    button.title = value ? tr('input.load', { value }) : tr('input.loadEmpty');
    button.dataset.value = value;
    button.addEventListener('click', () => {
      ui.input.value = value;
      handleInput();
    });
    ui.presetList.appendChild(button);
  });
}

function buildStateShortcuts() {
  ui.stateShortcuts.replaceChildren();
  current.states.forEach((state) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.state = state.id;
    button.title = `${state.label}: ${state.name}`;
    button.setAttribute('aria-label', tr('state.hintAria', { label: state.label, name: state.name }));
    button.setAttribute('aria-pressed', 'false');
    const stateIcon = document.createElement('span');
    stateIcon.className = 'chip-icon';
    stateIcon.setAttribute('aria-hidden', 'true');
    stateIcon.innerHTML = [...(state.icon || state.label)].map((character) => symbolIcon(character) || escapeHtml(character)).join('');
    const label = document.createElement('span');
    label.className = 'chip-label';
    label.textContent = state.label;
    button.append(stateIcon, label);
    button.addEventListener('click', () => selectState(state.id));
    ui.stateShortcuts.appendChild(button);
  });
}

function paintCurrentExample() {
  ui.type.textContent = tr(current.kind === 'tm' ? 'type.tm' : 'type.dfa');
  ui.id.textContent = `${current.number} / ${pad(examples.length)}`;
  ui.title.textContent = current.title;
  ui.desc.textContent = current.description;
  ui.alphabet.innerHTML = escapeHtml(current.alphabet).replaceAll('□', symbolIcon('□'));
  const spokenAlphabet = current.alphabet.replaceAll('□', tr('input.blankWord'));
  ui.alphabet.setAttribute('aria-label', tr('input.alphabetAria', { alphabet: spokenAlphabet }));
  ui.help.textContent = current.alphabet.replaceAll('□', tr('input.blankShort'));
  ui.inputLabel.textContent = tr('input');
  ui.input.maxLength = current.maxLength;
  ui.input.placeholder = current.placeholder;
  ui.input.title = current.inputHint;
  ui.status.style.background = current.kind === 'tm' ? 'var(--gold)' : 'var(--mint)';
  ui.explain.textContent = current.explain;
  ui.analogy.textContent = current.analogy;
  ui.goal.textContent = current.goal;
  buildPresets();
  buildStateShortcuts();
}

function setExample(key) {
  if (!exampleById[key]) return;
  stopAuto();
  currentKey = key;
  current = localizeExample(exampleById[key], language);
  selectedState = null;
  document.querySelectorAll('.simulator details[open]').forEach((details) => { details.open = false; });
  ui.input.value = current.defaultInput;
  paintCurrentExample();
  ui.input.classList.remove('invalid');
  ui.input.setAttribute('aria-invalid', 'false');
  ui.inputError.hidden = true;
  machine = createMachine(current, ui.input.value);
  history = [machine];
  historyIndex = 0;
  totalSteps = getTotalSteps(current, ui.input.value);
  graph?.build(current);
  renderSimulation();
  setMessage(getMachineMessage(machine), '');
  updateExampleCards();
  updatePresetState();
}

function updatePresetState() {
  ui.presetList.querySelectorAll('button').forEach((button) => {
    button.classList.toggle('active', button.dataset.value === ui.input.value);
  });
}

function stateLabel(id) {
  const config = machine?.config || current;
  return config.states.find((state) => state.id === id)?.label || id;
}

function statusKind(value = machine) {
  if (!value) return 'reject';
  if (value.status === 'accepted') return 'accept';
  if (value.status === 'rejected') return 'reject';
  return '';
}

function getMachineMessage(value) {
  if (!value) return current.validationMessage;
  return getStepStory(value)?.narration || current.validationMessage;
}

function setMessage(text, kind = '') {
  ui.resultText.textContent = text;
  ui.result.className = `result-box ${kind}`.trim();
  const mark = kind === 'accept' ? 'check' : kind === 'reject' ? 'cross' : machine?.steps ? 'dot' : 'spark';
  ui.resultMark.innerHTML = icon(mark);
  ui.resultMark.setAttribute('aria-hidden', 'true');
  let short = machine?.steps ? tr('message.step', { steps: machine.steps }) : tr('message.ready');
  if (!machine) short = tr('message.checkInput');
  else if (kind === 'accept') short = tr(machine.config.kind === 'tm' ? 'message.done' : 'message.accepted');
  else if (kind === 'reject') short = tr(machine.config.kind === 'tm' ? 'message.rejectedTm' : 'message.rejectedDfa');
  ui.resultShort.textContent = short;
}

function storyCard(stage, index) {
  return `<span class="process-card story-card tone-${stage.tone}"><span class="story-icon">${icon(stage.icon)}</span><span class="story-copy"><small>${index + 1} · ${escapeHtml(stage.label)}</small><b>${escapeHtml(stage.text)}</b></span></span>`;
}

function processArrow() {
  return `<i aria-hidden="true">${icon('forward')}</i>`;
}

function renderStepExplanation(story) {
  const sequence = $('processSequence');
  const sentence = $('processSentence');
  if (!story) {
    sequence.replaceChildren();
    $('storyStep').textContent = tr('ui.invalidStory');
    $('storyMemory').textContent = tr('ui.invalidMemory');
    sentence.textContent = current.validationMessage;
    return;
  }
  $('storyStep').textContent = story.eyebrow;
  $('storyMemory').textContent = story.memory;
  sequence.innerHTML = story.stages.map((stage, index) => (
    `${storyCard(stage, index)}${index < story.stages.length - 1 ? processArrow() : ''}`
  )).join('');
  sentence.textContent = story.technical;
}

function renderAccessibleTrack(story) {
  ui.trackAccessible.textContent = story
    ? `${story.eyebrow}. ${story.narration}`
    : tr('ui.invalidTrack');
}

function renderSceneExplanation(story) {
  const state = machine ? current.states.find((item) => item.id === machine.state) : null;
  ui.sceneMeaningLabel.textContent = state
    ? tr(current.kind === 'tm' ? 'ui.nowMode' : 'ui.nowMemory')
    : tr('ui.invalidScene');
  ui.sceneMeaningText.textContent = state?.shortName || state?.name || tr('ui.invalidSceneText');
  ui.sceneRuleText.dataset.tone = story?.sceneTone || 'stop';
  ui.sceneRuleText.innerHTML = `<i></i>${escapeHtml(story?.sceneNote || tr('ui.invalidRule'))}`;
}

function renderStateInspector() {
  const visibleId = selectedState || machine?.state || current.states.find((state) => state.start).id;
  const state = current.states.find((item) => item.id === visibleId) || current.states[0];
  ui.inspectorLabel.textContent = state.label;
  ui.inspectorName.textContent = state.name;
  ui.inspectorNote.textContent = state.note;
  ui.inspectorCurrent.hidden = !selectedState || selectedState === machine?.state;
  ui.stateShortcuts.querySelectorAll('button').forEach((button) => {
    const active = button.dataset.state === visibleId;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

function selectState(id) {
  if (!current.states.some((state) => state.id === id)) return;
  selectedState = id;
  graph?.setSelected(id);
  renderStateInspector();
  ui.stateDetails.open = true;
}

function setControlLabel(button, label) {
  button.setAttribute('aria-label', label);
  button.title = label;
}

function updateGraphControls() {
  setControlLabel(ui.cameraReset, tr('scene.reset'));
  const rotationLabel = rotationEnabled ? tr('scene.rotateOff') : tr('scene.rotateOn');
  setControlLabel(ui.rotationToggle, reducedMotion ? tr('scene.reduced') : rotationLabel);
  ui.rotationToggle.setAttribute('aria-pressed', String(rotationEnabled));
}

function updatePlaybackButtons() {
  const done = machine ? isDone(machine) : false;
  setControlLabel(ui.reset, tr('playback.reset'));
  setControlLabel(ui.back, tr('playback.back'));
  setControlLabel(ui.step, tr('playback.step'));
  ui.auto.innerHTML = icon(playing ? 'pause' : 'play');
  ui.auto.classList.toggle('playing', playing);
  setControlLabel(ui.auto, tr(playing ? 'playback.autoOff' : 'playback.autoOn'));
  const runLabel = playing
    ? tr('playback.pause')
    : done ? tr('message.again') : machine?.status === 'running' ? tr('message.next') : tr('message.run');
  ui.run.innerHTML = `<span aria-hidden="true">${icon(playing ? 'pause' : 'play')}</span><b>${escapeHtml(runLabel)}</b>`;
  updateGraphControls();
}

function updateUI() {
  const done = machine ? isDone(machine) : false;
  const invalid = !machine;
  ui.run.disabled = invalid;
  ui.step.disabled = invalid || done;
  ui.back.disabled = invalid || historyIndex === 0;
  ui.reset.disabled = invalid;
  ui.auto.disabled = invalid;
  ui.speed.disabled = invalid;
  if (!machine) ui.stepLabel.textContent = tr('ui.statusCheck');
  else if (machine.status === 'ready') ui.stepLabel.textContent = tr('ui.statusReady');
  else if (machine.status === 'accepted') ui.stepLabel.textContent = tr(current.kind === 'tm' ? 'ui.statusAcceptedTm' : 'ui.statusAcceptedDfa');
  else if (machine.status === 'rejected') ui.stepLabel.textContent = tr(current.kind === 'tm' ? 'ui.statusRejectedTm' : 'ui.statusRejectedDfa');
  else ui.stepLabel.textContent = tr('ui.statusRunning', { state: stateLabel(machine.state) }).toUpperCase();

  const steps = machine?.steps ?? 0;
  ui.count.textContent = `${steps} / ${totalSteps}`;
  const progress = done ? 100 : totalSteps > 0 ? Math.min(100, steps / totalSteps * 100) : 0;
  ui.progress.style.width = `${progress}%`;
  ui.progressTrack.setAttribute('aria-valuenow', String(Math.round(progress)));
  ui.progressTrack.setAttribute('aria-label', tr('progress.aria', { steps, total: totalSteps, label: ui.stepLabel.textContent }));
  updatePlaybackButtons();
}

function renderSimulation() {
  const story = getStepStory(machine);
  graph?.setMachine(machine);
  renderAccessibleTrack(story);
  renderStepExplanation(story);
  renderSceneExplanation(story);
  renderStateInspector();
  updateUI();
  updatePresetState();
}

function stopAuto() {
  if (timer !== null) window.clearTimeout(timer);
  timer = null;
  playing = false;
  updatePlaybackButtons();
}

function resetSimulation(message = '') {
  if (!isValidInput(current, ui.input.value)) return;
  stopAuto();
  selectedState = null;
  ui.stateDetails.open = false;
  graph?.setSelected(null);
  machine = createMachine(current, ui.input.value);
  history = [machine];
  historyIndex = 0;
  totalSteps = getTotalSteps(current, ui.input.value);
  renderSimulation();
  setMessage(message || getMachineMessage(machine), message ? '' : statusKind());
}

function handleInput() {
  stopAuto();
  const valid = isValidInput(current, ui.input.value);
  ui.input.classList.toggle('invalid', !valid);
  ui.input.setAttribute('aria-invalid', String(!valid));
  ui.inputError.hidden = valid;
  ui.inputError.textContent = valid ? '' : current.validationMessage;
  if (!valid) {
    machine = null;
    history = [];
    historyIndex = 0;
    totalSteps = 0;
    selectedState = null;
    graph?.setSelected(null);
    renderSimulation();
    setMessage(current.validationMessage, 'reject');
    updatePresetState();
    return;
  }
  resetSimulation(tr('input.changed'));
}

function performStep() {
  if (!machine || isDone(machine)) return;
  if (historyIndex < history.length - 1) {
    historyIndex += 1;
    machine = history[historyIndex];
  } else {
    const next = stepMachine(machine);
    if (next === machine) return;
    history.push(next);
    historyIndex = history.length - 1;
    machine = next;
  }
  if (isDone(machine)) markCompleted(current.id);
  renderSimulation();
  setMessage(getMachineMessage(machine), statusKind());
}

function autoTick() {
  timer = null;
  if (!playing || !machine) return;
  performStep();
  if (!playing) return;
  if (isDone(machine)) {
    stopAuto();
    return;
  }
  timer = window.setTimeout(autoTick, 1050 / (Number(ui.speed.value) || 1));
}

function toggleAuto() {
  if (playing) {
    stopAuto();
    return;
  }
  if (!machine) return;
  if (isDone(machine)) resetSimulation();
  playing = true;
  updatePlaybackButtons();
  timer = window.setTimeout(autoTick, 180);
}

function goBack() {
  stopAuto();
  if (!machine || historyIndex === 0) return;
  historyIndex -= 1;
  machine = history[historyIndex];
  renderSimulation();
  setMessage(getMachineMessage(machine), statusKind());
}

function setupGraph() {
  try {
    graph = new GraphScene(ui.canvas, {
      onStateSelect: selectState,
      translate: (key, params) => tr(key, params),
      theme,
    });
  } catch (error) {
    console.warn(tr('ui.webglError'), error);
    graph = null;
    ui.webglFallback.hidden = false;
  }
  ui.cameraReset.disabled = !graph;
  ui.rotationToggle.disabled = !graph || reducedMotion;
  updateGraphControls();
}

function setupDisclosures() {
  document.querySelectorAll('[data-accordion]').forEach((group) => {
    const items = [...group.querySelectorAll(':scope > details')];
    items.forEach((item) => item.addEventListener('toggle', () => {
      if (!item.open) return;
      items.forEach((other) => { if (other !== item) other.open = false; });
    }));
  });
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', () => {
      const target = document.querySelector(anchor.getAttribute('href'));
      if (target?.tagName === 'DETAILS') target.open = true;
    });
  });
  document.addEventListener('pointerdown', (event) => {
    document.querySelectorAll('.popover-details[open]').forEach((details) => {
      if (!details.contains(event.target)) details.open = false;
    });
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    document.querySelectorAll('.popover-details[open]').forEach((details) => { details.open = false; });
  });
}

function updateLanguageButtons() {
  document.querySelectorAll('[data-lang]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.lang === language));
  });
}

function updateThemeControl() {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.backgroundColor = theme === 'light' ? '#f4f7f5' : '#0b1116';
  document.documentElement.style.color = theme === 'light' ? '#172a25' : '#eaf2ee';
  const nextTheme = theme === 'dark' ? 'light' : 'dark';
  const label = tr(nextTheme === 'light' ? 'theme.toLight' : 'theme.toDark');
  ui.themeToggle.innerHTML = icon(theme === 'dark' ? 'sun' : 'moon');
  setControlLabel(ui.themeToggle, label);
  ui.themeToggle.setAttribute('aria-pressed', String(theme === 'light'));
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f4f7f5' : '#0b1116');
}

function refreshLanguage() {
  applyStaticTranslations(language);
  current = localizeExample(exampleById[currentKey], language);
  const previousMachine = machine;
  history = history.map((snapshot) => ({ ...snapshot, config: current }));
  machine = previousMachine ? history[historyIndex] || { ...previousMachine, config: current } : null;
  paintCurrentExample();
  buildExampleList();
  updateProgress();
  if (!machine) ui.inputError.textContent = current.validationMessage;
  if (graph) {
    graph.build(current);
    graph.setSelected(selectedState);
  }
  renderSimulation();
  setMessage(machine ? getMachineMessage(machine) : current.validationMessage, statusKind());
  quizController?.setLanguage(language);
  updateLanguageButtons();
  updateThemeControl();
}

ui.themeToggle.addEventListener('click', () => {
  theme = theme === 'dark' ? 'light' : 'dark';
  writeStorage('turing-lab:theme', theme);
  updateThemeControl();
  graph?.setTheme?.(theme);
});

document.querySelectorAll('[data-lang]').forEach((button) => {
  button.addEventListener('click', () => {
    const nextLanguage = normalizeLanguage(button.dataset.lang);
    if (nextLanguage === language) return;
    language = nextLanguage;
    writeStorage('turing-lab:language', language);
    refreshLanguage();
  });
});

ui.run.addEventListener('click', toggleAuto);
ui.auto.addEventListener('click', toggleAuto);
ui.step.addEventListener('click', () => { stopAuto(); performStep(); });
ui.back.addEventListener('click', goBack);
ui.reset.addEventListener('click', () => resetSimulation(tr('input.reset')));
ui.input.addEventListener('input', handleInput);
ui.input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') { event.preventDefault(); toggleAuto(); }
});
ui.speed.addEventListener('change', () => {
  if (!playing) return;
  if (timer !== null) window.clearTimeout(timer);
  timer = window.setTimeout(autoTick, 400 / (Number(ui.speed.value) || 1));
});
ui.inspectorCurrent.addEventListener('click', () => {
  selectedState = null;
  ui.stateDetails.open = false;
  graph?.setSelected(null);
  renderStateInspector();
});
ui.cameraReset.addEventListener('click', () => graph?.resetCamera());
ui.rotationToggle.addEventListener('click', () => {
  rotationEnabled = !rotationEnabled;
  graph?.setAutoRotate(rotationEnabled);
  updateGraphControls();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) stopAuto(); });

applyStaticTranslations(language);
updateThemeControl();
updateLanguageButtons();
buildExampleList();
setupGraph();
setExample(currentKey);
updateProgress();
setupDisclosures();
quizController = initQuiz(language);
