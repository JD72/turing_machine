import { BLANK } from '../data/examples.js';

export const DONE_STATUSES = new Set(['accepted', 'rejected']);

export function isDone(machine) {
  return DONE_STATUSES.has(machine.status);
}

export function isValidInput(config, input) {
  return typeof input === 'string' && input.length <= config.maxLength && config.pattern.test(input);
}

export function createMachine(config, input) {
  if (!isValidInput(config, input)) {
    throw new Error(config.validationMessage);
  }

  const start = config.states.find((state) => state.start);
  if (!start) throw new Error(`В примере «${config.id}» не указано начальное состояние.`);

  const machine = {
    config,
    input,
    state: start.id,
    index: 0,
    head: 0,
    tape: null,
    steps: 0,
    status: 'ready',
    lastAction: null,
  };

  if (config.kind === 'tm') {
    // Две пустые ячейки с каждой стороны позволяют наглядно показать границы ленты.
    machine.tape = [BLANK, BLANK, ...input.split(''), BLANK, BLANK];
    machine.head = config.initialHead === 'right' ? input.length + 1 : 2;
  }

  return machine;
}

function stateById(config, id) {
  return config.states.find((state) => state.id === id);
}

function normalizedTape(machine) {
  const tape = [...machine.tape];
  let head = machine.head;

  while (head < 0) {
    tape.unshift(BLANK);
    head += 1;
  }
  while (head >= tape.length) tape.push(BLANK);

  return { tape, head };
}

function finishDfa(machine, lastAction = machine.lastAction) {
  const current = stateById(machine.config, machine.state);
  return {
    ...machine,
    status: current?.accept ? 'accepted' : 'rejected',
    lastAction: lastAction ? { ...lastAction, final: true } : null,
  };
}

function stepDfa(machine) {
  const { config, input } = machine;

  if (machine.index >= input.length) {
    return finishDfa(
      { ...machine, status: 'running' },
      { kind: 'dfa', type: 'end', from: machine.state, to: machine.state, symbol: null },
    );
  }

  const symbol = input[machine.index];
  const from = machine.state;
  const rule = config.transitions[from]?.[symbol];

  if (!rule) {
    return {
      ...machine,
      status: 'rejected',
      steps: machine.steps + 1,
      lastAction: { kind: 'dfa', type: 'missing', from, to: from, symbol, final: true },
    };
  }

  const next = {
    ...machine,
    state: rule.next,
    index: machine.index + 1,
    steps: machine.steps + 1,
    status: 'running',
    lastAction: { kind: 'dfa', type: 'read', from, to: rule.next, symbol },
  };

  return next.index >= input.length ? finishDfa(next) : next;
}

function stepTm(machine) {
  const { config } = machine;
  const { tape, head } = normalizedTape(machine);
  const symbol = tape[head] ?? BLANK;
  const from = machine.state;
  const rule = config.transitions[from]?.[symbol];

  if (!rule) {
    return {
      ...machine,
      tape,
      head,
      status: 'rejected',
      steps: machine.steps + 1,
      lastAction: {
        kind: 'tm', type: 'missing', from, to: from, symbol, read: symbol,
        write: symbol, move: 'N', headBefore: head, headAfter: head, final: true,
      },
    };
  }

  const write = rule.write ?? symbol;
  const move = rule.move ?? 'N';
  const nextState = rule.next ?? from;
  tape[head] = write;

  const headAfter = move === 'L' ? head - 1 : move === 'R' ? head + 1 : head;
  const normalized = normalizedTape({ ...machine, tape, head: headAfter });
  const accepts = Boolean(stateById(config, nextState)?.accept);

  return {
    ...machine,
    tape: normalized.tape,
    head: normalized.head,
    state: nextState,
    steps: machine.steps + 1,
    status: accepts ? 'accepted' : 'running',
    lastAction: {
      kind: 'tm',
      type: 'write',
      from,
      to: nextState,
      symbol,
      read: symbol,
      write,
      move,
      headBefore: head,
      headAfter: normalized.head,
      final: accepts,
    },
  };
}

/** Возвращает новый снимок и не изменяет предыдущий — так работает история шагов. */
export function stepMachine(machine) {
  if (isDone(machine)) return machine;
  const next = machine.config.kind === 'tm' ? stepTm(machine) : stepDfa(machine);
  return next;
}

export function runMachine(config, input, maxSteps = 1000) {
  let machine = createMachine(config, input);
  let guard = 0;

  while (!isDone(machine)) {
    machine = stepMachine(machine);
    guard += 1;
    if (guard > maxSteps) throw new Error(`Пример «${config.id}» не завершился за ${maxSteps} шагов.`);
  }

  return machine;
}

export function getTotalSteps(config, input) {
  return runMachine(config, input).steps;
}

export function getHeadSymbol(machine) {
  if (machine.config.kind !== 'tm') {
    return machine.input[machine.index] ?? null;
  }
  return machine.tape[machine.head] ?? BLANK;
}

export function getOutput(machine) {
  if (machine.config.kind !== 'tm') return machine.input;

  let start = 0;
  let end = machine.tape.length;
  while (start < end && machine.tape[start] === BLANK) start += 1;
  while (end > start && machine.tape[end - 1] === BLANK) end -= 1;
  return machine.tape.slice(start, end).join('') || BLANK;
}

export function getCurrentRule(machine) {
  const symbol = getHeadSymbol(machine);
  if (symbol === null) return null;
  return machine.config.transitions[machine.state]?.[symbol] ?? null;
}

export function formatMove(move) {
  if (move === 'L') return '←';
  if (move === 'R') return '→';
  return '■';
}
