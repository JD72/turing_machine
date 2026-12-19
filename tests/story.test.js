import test from 'node:test';
import assert from 'node:assert/strict';
import { examples, exampleById } from '../src/data/examples.js';
import { createMachine, isDone, stepMachine } from '../src/lib/machine.js';
import { getStepStory } from '../src/ui/story.js';

test('у каждого правила есть короткое объяснение его смысла', () => {
  for (const config of examples) {
    for (const [from, rules] of Object.entries(config.transitions)) {
      for (const [symbol, rule] of Object.entries(rules)) {
        assert.ok(rule.cue?.trim().length >= 8, `${config.id}: ${from} — ${symbol}`);
      }
    }
  }
});

test('у каждого шага всех примеров есть четыре заполненных кадра', () => {
  for (const config of examples) {
    for (const input of [config.defaultInput, ...config.presets]) {
      let machine = createMachine(config, input);
      let guard = 0;
      while (true) {
        const story = getStepStory(machine);
        assert.equal(story.stages.length, 4, `${config.id}: ${input}`);
        assert.ok(story.eyebrow.length > 0);
        assert.ok(story.memory.includes('«'));
        assert.ok(story.technical.startsWith('Формально:'));
        assert.ok(['next', 'done', 'stop', 'check'].includes(story.sceneTone));
        assert.ok(story.sceneNote.trim().length >= 8);
        for (const stage of story.stages) {
          assert.ok(stage.label.length > 0);
          assert.ok(stage.text.trim().length >= 8, `${config.id}: ${input}: ${stage.text}`);
          assert.ok(story.narration.includes(stage.text));
        }
        if (isDone(machine)) break;
        machine = stepMachine(machine);
        guard += 1;
        assert.ok(guard < 100, `${config.id}: ${input}: слишком много шагов`);
      }
    }
  }
});

test('хвост 01 объясняет не переход q0 → q1, а смысл памяти', () => {
  let machine = createMachine(exampleById.suffix, '1101');
  let story = getStepStory(machine);
  assert.equal(story.preview, true);
  assert.equal(story.sceneTone, 'next');
  assert.match(story.sceneNote, /Фиолетовая стрелка/);
  assert.equal(story.stages[0].text, 'Глаз видит «1»');
  assert.equal(story.stages[1].text, '1 не начинает хвост 01');
  assert.match(story.memory, /Хвост 01 ещё не начат/);

  machine = stepMachine(machine);
  story = getStepStory(machine);
  assert.equal(story.sceneTone, 'done');
  assert.match(story.sceneNote, /Мятная стрелка/);
  assert.equal(story.stages[0].text, 'Глаз увидел «1»');
  assert.equal(story.stages[2].text, 'Остался в состоянии «Хвост 01 ещё не начат»');
  assert.equal(story.stages[3].text, 'Глаз увидит «1»');

  machine = stepMachine(machine);
  story = getStepStory(machine);
  assert.equal(story.stages[3].text, 'Глаз увидит «0»');
  machine = stepMachine(machine);
  story = getStepStory(machine);
  assert.equal(story.stages[1].text, '0 может стать началом хвоста 01');
  assert.equal(story.stages[2].text, 'Перешёл в состояние «Последний символ — 0»');
  assert.match(story.memory, /Последний символ — 0/);

  machine = stepMachine(machine);
  story = getStepStory(machine);
  assert.equal(story.stages[3].text, 'Да: строка принята');
  assert.match(story.narration, /хвост 01 найден/);
});

test('пустой вход сразу объясняет проверку флажка', () => {
  let machine = createMachine(exampleById.parity, '');
  let story = getStepStory(machine);
  assert.equal(story.stages[0].text, 'Символы закончились');
  assert.match(story.stages[3].text, /результат «да»/);
  machine = stepMachine(machine);
  story = getStepStory(machine);
  assert.equal(machine.steps, 0);
  assert.equal(story.stages[3].text, 'Да: строка принята');
});

test('двоичный перенос показывает чтение, смысл, запись и движение', () => {
  let machine = createMachine(exampleById.binary, '1011');
  let story = getStepStory(machine);
  assert.equal(story.stages[2].text, 'Заменит «1» на «0» · сдвиг влево');
  assert.equal(story.stages[3].text, 'Головка увидит «1» · «Перенос влево»');

  machine = stepMachine(machine);
  story = getStepStory(machine);
  assert.equal(story.stages[0].text, 'Головка увидела «1»');
  assert.equal(story.stages[1].text, 'Единица в этом разряде требует переноса');
  assert.equal(story.stages[2].text, 'Заменила «1» на «0» · сдвиг влево');
  assert.equal(story.stages[3].text, 'Головка увидит «1» · «Перенос влево»');

  machine = stepMachine(machine);
  story = getStepStory(machine);
  assert.equal(story.stages[3].text, 'Головка увидит «0» · «Перенос влево»');

  while (!isDone(machine)) machine = stepMachine(machine);
  story = getStepStory(machine);
  assert.equal(story.stages[3].text, 'Готово: 1100');
  assert.match(story.narration, /1100/);
});

test('унарный пример заранее показывает пустую ячейку и режим возврата', () => {
  let machine = createMachine(exampleById.increment, '1');
  let story = getStepStory(machine);
  assert.equal(story.stages[3].text, 'Головка увидит пустую ячейку · «Ищем конец»');
  machine = stepMachine(machine);
  machine = stepMachine(machine);
  story = getStepStory(machine);
  assert.equal(story.stages[2].text, 'Записала «1» в пустой ячейке · сдвиг влево');
  assert.equal(story.stages[3].text, 'Головка увидит «1» · «Возврат на шаг»');
});

test('остатки объясняются через удвоение двоичного числа', () => {
  let machine = createMachine(exampleById.modulo, '110');
  let story = getStepStory(machine);
  assert.match(story.stages[1].text, /удваивается и прибавляется 1/);
  machine = stepMachine(machine);
  story = getStepStory(machine);
  assert.match(story.memory, /Остаток равен 1/);
  assert.match(story.stages[1].text, /остаток становится 1/);
  machine = stepMachine(machine);
  story = getStepStory(machine);
  assert.match(story.memory, /Остаток равен 0/);
  assert.equal(story.stages[1].text, 'Удвоение и +1 дают остаток 0');
});
