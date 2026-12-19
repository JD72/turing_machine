import { BLANK } from '../data/examples.js';
import { getCurrentRule, getHeadSymbol, getOutput, isDone } from '../lib/machine.js';
import { quote, t } from '../lib/i18n.js';

function findState(config, id) {
  return config.states.find((state) => state.id === id) || { id, label: id, name: id, shortName: id, accept: false };
}

function followingSymbol(machine, action, preview) {
  if (!preview) return getHeadSymbol(machine);
  if (machine.config.kind === 'dfa') return machine.input[machine.index + 1] ?? null;
  const tape = [...machine.tape];
  tape[machine.head] = action.write;
  const offset = action.move === 'L' ? -1 : action.move === 'R' ? 1 : 0;
  return tape[machine.head + offset] ?? BLANK;
}

function resolveAction(machine) {
  if (machine.lastAction) {
    const action = machine.lastAction;
    const symbol = action.kind === 'tm' ? action.read : action.symbol;
    const rule = machine.config.transitions[action.from]?.[symbol];
    return { action, rule, preview: false };
  }

  const config = machine.config;
  const symbol = getHeadSymbol(machine);
  const base = { kind: config.kind, from: machine.state, to: machine.state };
  if (config.kind === 'dfa' && symbol === null) {
    return { action: { ...base, type: 'end', symbol: null, final: true }, rule: null, preview: true };
  }

  const rule = getCurrentRule(machine);
  if (!rule) {
    return {
      action: config.kind === 'dfa'
        ? { ...base, type: 'missing', symbol, final: true }
        : { ...base, type: 'missing', symbol, read: symbol, write: symbol, move: 'N', final: true },
      rule: null,
      preview: true,
    };
  }

  if (config.kind === 'dfa') {
    return {
      action: {
        ...base, type: 'read', symbol, to: rule.next,
        final: machine.index === machine.input.length - 1,
      },
      rule,
      preview: true,
    };
  }

  const next = findState(config, rule.next);
  return {
    action: {
      ...base, type: 'write', symbol, read: symbol, write: rule.write ?? symbol,
      move: rule.move ?? 'N', to: rule.next, final: Boolean(next.accept),
    },
    rule,
    preview: true,
  };
}

/** Единый рассказ о шаге: видит → понимает → делает → дальше. */
export function getStepStory(machine) {
  if (!machine) return null;
  const { action, rule, preview } = resolveAction(machine);
  const config = machine.config;
  const language = config.language || 'ru';
  const tr = (key, params = {}) => t(language, key, params);
  const spoken = (symbol) => symbol === BLANK ? tr('symbol.blank') : quote(symbol, language);
  const formal = (symbol) => symbol === BLANK ? tr('symbol.blankFormal') : String(symbol);
  const future = (symbol) => symbol === null ? tr('symbol.end') : spoken(symbol);
  const moveName = (move) => tr({ L: 'move.left', R: 'move.right', N: 'move.none' }[move] || 'move.none');
  const isTm = config.kind === 'tm';
  const from = findState(config, action.from);
  const to = findState(config, action.to);
  const final = Boolean(action.final) || action.type === 'end';
  const accepted = preview ? Boolean(final && to.accept) : machine.status === 'accepted';
  const stages = [];
  const read = isTm ? action.read : action.symbol;

  if (action.type === 'end') {
    stages.push({ icon: 'flag', label: tr('label.sees'), text: tr('story.endSees'), tone: 'mint' });
  } else {
    const actor = tr(isTm ? 'actor.head' : 'actor.eye');
    stages.push({
      icon: 'eye', label: tr('label.sees'), tone: isTm ? 'gold' : 'mint',
      text: preview
        ? tr('story.readPreview', { actor, symbol: spoken(read) })
        : tr(isTm ? 'story.readTmPast' : 'story.readDfaPast', { symbol: spoken(read) }),
    });
  }

  let meaning = rule?.cue;
  if (action.type === 'end') meaning = tr(to.accept ? 'story.endFlagYes' : 'story.endFlagNo');
  else if (action.type === 'missing') meaning = tr('story.missingRule', { symbol: spoken(read) });
  if (!meaning) meaning = tr('story.defaultRule');
  stages.push({ icon: 'bulb', label: tr('label.understands'), text: meaning, tone: 'violet' });

  if (action.type === 'end') {
    stages.push({
      icon: 'flag', label: tr('label.check'), tone: to.accept ? 'mint' : 'coral',
      text: tr(to.accept ? 'story.checkPresent' : 'story.checkAbsent'),
    });
  } else if (action.type === 'missing') {
    stages.push({
      icon: isTm ? 'pencil' : 'robot', label: tr('label.action'), tone: 'coral',
      text: tr(isTm ? 'story.nothingWrite' : 'story.robotStuck'),
    });
  } else if (isTm) {
    let key;
    if (action.read === action.write) key = preview ? 'story.keepPreview' : 'story.keepPast';
    else if (action.read === BLANK) key = preview ? 'story.writeBlankPreview' : 'story.writeBlankPast';
    else key = preview ? 'story.replacePreview' : 'story.replacePast';
    const text = tr(key, { symbol: spoken(action.write), read: spoken(action.read), write: spoken(action.write) });
    const movement = action.move === 'N'
      ? tr('move.none')
      : tr('story.movement', { direction: moveName(action.move) });
    stages.push({ icon: 'pencil', label: tr('label.action'), text: `${text} · ${movement}`, tone: 'gold' });
  } else {
    const same = action.from === action.to;
    const key = same
      ? preview ? 'story.stayPreview' : 'story.stayPast'
      : preview ? 'story.movePreview' : 'story.movePast';
    stages.push({
      icon: 'robot', label: tr('label.action'), tone: 'lime',
      text: tr(key, { state: quote(to.name, language) }),
    });
  }

  if (action.type === 'missing') {
    stages.push({
      icon: 'cross', label: tr('label.stop'), tone: 'coral',
      text: tr(isTm ? 'story.stopTm' : 'story.stopDfa'),
    });
  } else if (!isTm && final) {
    stages.push(preview
      ? {
          icon: to.accept ? 'flag' : 'cross', label: tr('label.check'), tone: to.accept ? 'mint' : 'coral',
          text: tr(to.accept ? 'story.previewYes' : 'story.previewNo'),
        }
      : {
          icon: accepted ? 'check' : 'cross', label: tr('label.answer'), tone: accepted ? 'mint' : 'coral',
          text: tr(accepted ? 'story.accepted' : 'story.rejected'),
        });
  } else if (!isTm) {
    stages.push({
      icon: 'forward', label: tr('label.next'), tone: 'lime',
      text: tr('story.nextDfa', { symbol: future(followingSymbol(machine, action, preview)) }),
    });
  } else if (final) {
    stages.push(preview
      ? { icon: 'stop', label: tr('label.next'), text: tr('story.stopAfterWrite'), tone: 'gold' }
      : { icon: 'check', label: tr('label.result'), text: tr('story.output', { output: getOutput(machine) }), tone: 'mint' });
  } else {
    stages.push({
      icon: 'eye', label: tr('label.next'), tone: 'gold',
      text: tr('story.nextTm', {
        symbol: future(followingSymbol(machine, action, preview)),
        mode: quote(to.shortName || to.name, language),
      }),
    });
  }

  const memoryState = preview ? from : to;
  const memory = tr('story.memory', {
    when: tr(preview ? 'story.whenPreview' : 'story.whenPast'),
    kind: tr(isTm ? 'story.modeKind' : 'story.memoryKind'),
    state: quote(memoryState.name, language),
  });
  const eyebrow = preview
    ? tr(action.type === 'end' ? 'story.beforeCheck' : 'story.beforeStep')
    : action.type === 'end' ? tr('story.resultCheck') : tr('story.stepPast', { steps: machine.steps });

  let technical;
  if (action.type === 'end') {
    technical = tr('story.formalEnd', { state: to.label, accept: tr(to.accept ? 'story.yes' : 'story.no') });
  } else if (isTm) {
    technical = tr('story.formalTm', {
      from: from.label, to: to.label, read: formal(action.read), write: formal(action.write), move: moveName(action.move),
    });
  } else {
    technical = tr('story.formalDfa', {
      from: from.label, to: to.label, read: formal(read),
      fromName: quote(from.name, language), toName: quote(to.name, language),
    });
  }

  const narration = `${stages.map((stage) => stage.text).join('. ')}. ${memory}.`;
  const sceneTone = action.type === 'missing' ? 'stop' : action.type === 'end' ? 'check' : preview ? 'next' : 'done';
  const sceneNote = sceneTone === 'check'
    ? tr(preview ? 'story.sceneCheckPreview' : 'story.sceneCheckPast')
    : tr({ next: 'story.sceneNext', done: 'story.sceneDone', stop: 'story.sceneStop' }[sceneTone]);
  return {
    eyebrow, memory, stages, technical, narration, preview, sceneTone, sceneNote,
    done: !preview && isDone(machine),
  };
}
