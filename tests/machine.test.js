import test from 'node:test';
import assert from 'node:assert/strict';
import { examples, exampleById } from '../src/data/examples.js';
import {
  createMachine,
  getOutput,
  getTotalSteps,
  isValidInput,
  runMachine,
  stepMachine,
} from '../src/lib/machine.js';

const run = (id, input) => runMachine(exampleById[id], input);

test('автомат хвоста принимает только строки, оканчивающиеся на 01', () => {
  for (const input of ['01', '1101', '0001', '1']) {
    assert.equal(run('suffix', input).status, input.endsWith('01') ? 'accepted' : 'rejected', input);
  }
  assert.equal(run('suffix', '').status, 'rejected');
  assert.equal(run('suffix', '1101').steps, 4);
});

test('автомат чётности корректно обрабатывает нули и пустую строку', () => {
  assert.equal(run('parity', '').status, 'accepted');
  assert.equal(run('parity', '0000').status, 'accepted');
  assert.equal(run('parity', '10100').status, 'accepted');
  assert.equal(run('parity', '10110').status, 'rejected');
  assert.equal(run('parity', '111').status, 'rejected');
});

test('автомат остатков проверяет двоичные числа на делимость на три', () => {
  for (const [input, expected] of [['0', true], ['1', false], ['11', true], ['110', true], ['111', false], ['1001', true], ['1110', false]]) {
    assert.equal(run('modulo', input).status, expected ? 'accepted' : 'rejected', input);
  }
});

test('унарная машина Тьюринга дописывает ровно одну единицу', () => {
  for (const input of ['1', '11', '111', '1111111111111111']) {
    const result = run('increment', input);
    assert.equal(result.status, 'accepted');
    assert.equal(getOutput(result), input + '1');
    assert.equal(result.steps, input.length + 2);
  }
});

test('двоичная машина Тьюринга реализует прибавление единицы с переносом', () => {
  const cases = new Map([
    ['0', '1'],
    ['1', '10'],
    ['1011', '1100'],
    ['111', '1000'],
    ['1000', '1001'],
    ['1111111111111111', '10000000000000000'],
  ]);

  for (const [input, output] of cases) {
    const result = run('binary', input);
    assert.equal(result.status, 'accepted');
    assert.equal(getOutput(result), output, input);
    assert.equal(BigInt(`0b${output}`), BigInt(`0b${input}`) + 1n);
  }
});

test('шаг иммутабелен: предыдущий снимок остаётся доступным для истории', () => {
  const config = exampleById.binary;
  const initial = createMachine(config, '1011');
  const tapeBefore = [...initial.tape];
  const next = stepMachine(initial);

  assert.notEqual(next, initial);
  assert.deepEqual(initial.tape, tapeBefore);
  assert.equal(initial.steps, 0);
  assert.equal(next.steps, 1);
  assert.equal(getOutput(next), '1010');
  assert.equal(next.lastAction.move, 'L');
});

test('повторный шаг после завершения не меняет результат', () => {
  const result = run('suffix', '01');
  assert.equal(stepMachine(result), result);
});

test('валидация не пропускает лишние символы и пустой обязательный вход', () => {
  assert.equal(isValidInput(exampleById.suffix, '0102'), false);
  assert.equal(isValidInput(exampleById.increment, ''), false);
  assert.equal(isValidInput(exampleById.binary, '102'), false);
  assert.equal(isValidInput(exampleById.parity, ''), true);
  assert.throws(() => createMachine(exampleById.binary, ''), /двоичное число/);
});

test('у всех переходов есть состояния и соответствующая стрелка на схеме', () => {
  for (const config of examples) {
    const ids = new Set(config.states.map((state) => state.id));
    for (const [from, rules] of Object.entries(config.transitions)) {
      assert.ok(ids.has(from), `${config.id}: неизвестное состояние ${from}`);
      for (const [symbol, rule] of Object.entries(rules)) {
        assert.ok(ids.has(rule.next), `${config.id}: переход ${from} — ${symbol}`);
        assert.ok(
          config.edges.some((edge) => edge.from === from && edge.to === rule.next && edge.symbols.includes(symbol)),
          `${config.id}: нет стрелки для ${from} — ${symbol}`,
        );
      }
    }
  }
});

test('все примеры и быстрые входы завершаются и проходят валидацию', () => {
  for (const config of examples) {
    for (const input of [config.defaultInput, ...config.presets]) {
      assert.equal(isValidInput(config, input), true, `${config.id}: ${input}`);
      const result = runMachine(config, input);
      assert.ok(['accepted', 'rejected'].includes(result.status));
      assert.equal(getTotalSteps(config, input), result.steps);
    }
  }
});
