import test from 'node:test';
import assert from 'node:assert/strict';
import { examples } from '../src/data/examples.js';
import { quiz } from '../src/data/quiz.js';
import { enExamples } from '../src/data/enExamples.js';
import { enQuiz } from '../src/data/enQuiz.js';
import { messages } from '../src/data/messages.js';
import { localizeExample, localizeQuizItem, normalizeLanguage, t } from '../src/lib/i18n.js';
import { createMachine, getOutput, isDone, stepMachine } from '../src/lib/machine.js';
import { getStepStory } from '../src/ui/story.js';

const machineFields = ['kind', 'alphabet', 'defaultInput', 'presets', 'maxLength', 'edges'];

test('language normalization is safe for missing and unknown preferences', () => {
  assert.equal(normalizeLanguage('en'), 'en');
  assert.equal(normalizeLanguage('ru'), 'ru');
  assert.equal(normalizeLanguage('de'), 'ru');
  assert.equal(normalizeLanguage(undefined), 'ru');
});

test('Ru and En dictionaries cover the same interface and story keys', () => {
  assert.deepEqual(Object.keys(messages.en).sort(), Object.keys(messages.ru).sort());
  assert.equal(t('en', 'playback.step'), 'Step forward');
  assert.equal(t('en', 'message.step', { steps: 3 }), 'Step 3');
  assert.equal(t('ru', 'message.step', { steps: 3 }), 'Шаг 3');
});

test('all five examples have complete English text without changing machine data', () => {
  assert.deepEqual(Object.keys(enExamples).sort(), examples.map((example) => example.id).sort());
  examples.forEach((example) => {
    const english = localizeExample(example, 'en');
    machineFields.forEach((field) => assert.deepEqual(english[field], example[field], `${example.id}.${field}`));
    assert.deepEqual(english.transitions && Object.keys(english.transitions), Object.keys(example.transitions));
    english.states.forEach((state, index) => {
      assert.equal(state.id, example.states[index].id);
      assert.equal(state.next, example.states[index].next);
      assert.ok(state.name && state.shortName && state.note);
      assert.doesNotMatch(`${state.name} ${state.shortName} ${state.note}`, /[А-Яа-яЁё]/);
    });
    assert.ok(english.title && english.description && english.explain && english.analogy && english.goal);
    Object.entries(english.transitions).forEach(([from, rules]) => {
      Object.entries(rules).forEach(([symbol, rule]) => {
        const original = example.transitions[from][symbol];
        assert.equal(rule.next, original.next);
        assert.equal(rule.write, original.write);
        assert.equal(rule.move, original.move);
        assert.ok(rule.cue && !/[А-Яа-яЁё]/.test(rule.cue));
      });
    });
  });
});

test('language changes preserve every computation and output', () => {
  examples.forEach((example) => {
    const inputs = [...new Set([example.defaultInput, ...example.presets])];
    inputs.forEach((input) => {
      const russian = createMachine(example, input);
      const english = createMachine(localizeExample(example, 'en'), input);
      let ru = russian;
      let en = english;
      let guard = 0;
      while ((!isDone(ru) || !isDone(en)) && guard < 100) {
        ru = stepMachine(ru);
        en = stepMachine(en);
        assert.equal(en.state, ru.state, `${example.id}/${input} state`);
        assert.equal(en.index, ru.index, `${example.id}/${input} index`);
        assert.equal(en.head, ru.head, `${example.id}/${input} head`);
        assert.deepEqual(en.tape, ru.tape, `${example.id}/${input} tape`);
        assert.equal(en.status, ru.status, `${example.id}/${input} status`);
        guard += 1;
      }
      assert.ok(isDone(en), `${example.id}/${input} finishes`);
      assert.equal(getOutput(en), getOutput(ru));
    });
  });
});

test('English step stories retain four frames and contain no untranslated Russian', () => {
  examples.forEach((example) => {
    const config = localizeExample(example, 'en');
    let machine = createMachine(config, config.defaultInput);
    let guard = 0;
    while (guard < 100) {
      const story = getStepStory(machine);
      assert.equal(story.stages.length, 4, `${example.id} story frames`);
      story.stages.forEach((stage) => {
        assert.ok(stage.label && stage.text);
        assert.doesNotMatch(`${stage.label} ${stage.text}`, /[А-Яа-яЁё]/);
      });
      assert.doesNotMatch(`${story.technical} ${story.narration}`, /[А-Яа-яЁё]/);
      if (isDone(machine)) break;
      machine = stepMachine(machine);
      guard += 1;
    }
    assert.ok(isDone(machine));
  });
});

test('English quiz translations preserve answers and correct indices', () => {
  assert.equal(enQuiz.length, quiz.length);
  quiz.forEach((item, index) => {
    const english = localizeQuizItem(item, index, 'en');
    assert.equal(english.correct, item.correct);
    assert.equal(english.answers.length, item.answers.length);
    assert.ok(english.question && english.topic && english.explanation);
    assert.doesNotMatch(`${english.topic} ${english.question} ${english.answers.join(' ')} ${english.explanation}`, /[А-Яа-яЁё]/);
  });
});
