import { quiz } from '../data/quiz.js';
import { readStorage, writeStorage } from '../lib/storage.js';
import { localizeQuizItem, normalizeLanguage, t } from '../lib/i18n.js';
import { icon } from './icons.js';

const $ = (id) => document.getElementById(id);
const pad = (number) => String(number).padStart(2, '0');

export function initQuiz(initialLanguage = 'ru') {
  const elements = {
    counter: $('quizCounter'), dots: $('quizDots'), content: $('quizContent'),
    topic: $('quizTopic'), question: $('quizQuestion'), answers: $('quizAnswers'),
    feedback: $('quizFeedback'), next: $('quizNext'), result: $('quizResult'), best: $('quizBest'),
  };

  let language = normalizeLanguage(initialLanguage);
  let session = quiz.map((_, index) => index);
  let answers = new Map();
  let position = 0;
  let complete = false;
  const savedBest = readStorage('turing-lab:quiz-best', null);
  let best = typeof savedBest === 'number' && savedBest >= 0 && savedBest <= quiz.length ? savedBest : null;
  const tr = (key, params = {}) => t(language, key, params);
  const itemAt = (index) => localizeQuizItem(quiz[index], index, language);

  function paintBest() {
    elements.best.hidden = best === null;
    elements.best.textContent = best === null ? '' : tr('quiz.best', { best, total: quiz.length });
  }

  function currentQuestionIndex() {
    return session[position];
  }

  function paintDots() {
    elements.dots.replaceChildren();
    session.forEach((questionIndex, index) => {
      const dot = document.createElement('i');
      const answer = answers.get(questionIndex);
      if (answer !== undefined) dot.classList.add(answer === quiz[questionIndex].correct ? 'correct' : 'wrong');
      if (!complete && index === position) dot.classList.add('current');
      elements.dots.appendChild(dot);
    });
  }

  function showAnswered() {
    const questionIndex = currentQuestionIndex();
    const item = itemAt(questionIndex);
    const choice = answers.get(questionIndex);
    const isCorrect = choice === item.correct;

    [...elements.answers.children].forEach((button, index) => {
      button.disabled = true;
      button.classList.toggle('correct', index === item.correct);
      button.classList.toggle('wrong', index === choice && !isCorrect);
      button.classList.toggle('dimmed', index !== choice && index !== item.correct);
      button.setAttribute('aria-pressed', String(index === choice));
    });

    elements.feedback.className = `quiz-feedback${isCorrect ? '' : ' wrong'}`;
    elements.feedback.textContent = isCorrect
      ? tr('quiz.correctFeedback', { explanation: item.explanation })
      : tr('quiz.wrongFeedback', { answer: item.answers[item.correct], explanation: item.explanation });
    elements.next.disabled = false;
    elements.next.innerHTML = `${tr(position === session.length - 1 ? 'quiz.showResult' : 'quiz.next')} ${icon('forward')}`;
    const hint = elements.content.querySelector('.quiz-actions > span');
    if (hint) hint.textContent = tr(isCorrect ? 'quiz.hintCorrect' : 'quiz.hintWrong');
    paintDots();
  }

  function selectAnswer(choice) {
    const questionIndex = currentQuestionIndex();
    if (answers.has(questionIndex)) return;
    answers.set(questionIndex, choice);
    showAnswered();
  }

  function paintQuestion() {
    complete = false;
    const questionIndex = currentQuestionIndex();
    const item = itemAt(questionIndex);
    elements.content.hidden = false;
    elements.result.hidden = true;
    elements.counter.textContent = tr('quiz.counter', { position: pad(position + 1), total: pad(session.length) });
    elements.topic.textContent = item.topic;
    elements.question.textContent = item.question;
    elements.feedback.textContent = '';
    elements.feedback.className = 'quiz-feedback';
    elements.next.disabled = true;
    elements.next.innerHTML = `${tr('quiz.continue')} ${icon('forward')}`;
    const hint = elements.content.querySelector('.quiz-actions > span');
    if (hint) hint.textContent = tr('quiz.choose');
    elements.answers.replaceChildren();

    item.answers.forEach((text, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'answer-option';
      button.setAttribute('aria-pressed', 'false');
      const letter = document.createElement('span');
      letter.className = 'answer-letter';
      letter.textContent = String.fromCharCode(65 + index);
      const copy = document.createElement('span');
      copy.textContent = text;
      button.append(letter, copy);
      button.addEventListener('click', () => selectAnswer(index));
      elements.answers.appendChild(button);
    });

    if (answers.has(questionIndex)) showAnswered();
    else paintDots();
  }

  function makeReviewItem(questionIndex, index) {
    const item = itemAt(questionIndex);
    const choice = answers.get(questionIndex);
    const good = choice === item.correct;
    const details = document.createElement('details');
    details.className = `review-item ${good ? 'good' : 'bad'}`;
    const summary = document.createElement('summary');
    const status = document.createElement('span');
    status.className = 'review-status';
    status.innerHTML = icon(good ? 'check' : 'cross');
    status.setAttribute('aria-hidden', 'true');
    const title = document.createElement('span');
    title.textContent = `${index + 1}. ${item.question}`;
    summary.append(status, title);
    const body = document.createElement('div');
    body.className = 'review-body';

    const yourAnswer = document.createElement('p');
    yourAnswer.textContent = tr('quiz.yourAnswer', { answer: item.answers[choice] });
    const explanation = document.createElement('p');
    explanation.textContent = item.explanation;
    body.append(yourAnswer);
    if (!good) {
      const correct = document.createElement('p');
      const strong = document.createElement('b');
      strong.textContent = tr('quiz.correctAnswer');
      correct.append(strong, document.createTextNode(item.answers[item.correct]));
      body.appendChild(correct);
    }
    body.appendChild(explanation);
    details.append(summary, body);
    return details;
  }

  function showResult() {
    complete = true;
    const score = session.reduce((total, questionIndex) => (
      total + (answers.get(questionIndex) === quiz[questionIndex].correct ? 1 : 0)
    ), 0);
    const total = session.length;
    const wrong = session.filter((questionIndex) => answers.get(questionIndex) !== quiz[questionIndex].correct);
    const isFullTest = total === quiz.length && session.every((questionIndex, index) => questionIndex === index);

    if (isFullTest && (best === null || score > best)) {
      best = score;
      writeStorage('turing-lab:quiz-best', best);
      paintBest();
    }

    elements.content.hidden = true;
    elements.result.hidden = false;
    elements.counter.textContent = tr(isFullTest ? 'quiz.complete' : 'quiz.retryComplete');
    paintDots();
    elements.result.replaceChildren();

    const summary = document.createElement('div');
    summary.className = 'result-summary';
    const ring = document.createElement('div');
    ring.className = 'score-ring';
    ring.style.setProperty('--score', `${(score / total) * 360}deg`);
    const ringScore = document.createElement('strong');
    ringScore.textContent = `${score}/${total}`;
    ring.appendChild(ringScore);
    const summaryCopy = document.createElement('div');
    const title = document.createElement('h3');
    const message = document.createElement('p');
    const resultKey = score === total ? 'perfect' : score >= total * 0.67 ? 'good' : 'low';
    title.textContent = tr(`quiz.${resultKey}Title`);
    message.textContent = tr(`quiz.${resultKey}Message`);
    summaryCopy.append(title, message);
    summary.append(ring, summaryCopy);

    const actions = document.createElement('div');
    actions.className = 'result-actions';
    const restart = document.createElement('button');
    restart.type = 'button';
    restart.className = 'primary';
    restart.innerHTML = `${tr('quiz.restart')} ${icon('reset')}`;
    restart.addEventListener('click', () => startQuiz());
    actions.appendChild(restart);
    if (wrong.length) {
      const retryWrong = document.createElement('button');
      retryWrong.type = 'button';
      retryWrong.textContent = tr('quiz.retryWrong', { count: wrong.length });
      retryWrong.addEventListener('click', () => startQuiz(wrong));
      actions.appendChild(retryWrong);
    }
    const labLink = document.createElement('a');
    labLink.className = 'result-lab-link';
    labLink.href = '#lab';
    labLink.innerHTML = `${tr('quiz.toExamples')} ${icon('forward')}`;
    actions.appendChild(labLink);

    const review = document.createElement('div');
    review.className = 'review-list';
    session.forEach((questionIndex, index) => review.appendChild(makeReviewItem(questionIndex, index)));
    elements.result.append(summary, actions, review);
  }

  function startQuiz(indices = quiz.map((_, index) => index)) {
    session = [...indices];
    answers = new Map();
    position = 0;
    complete = false;
    paintQuestion();
  }

  elements.next.addEventListener('click', () => {
    if (complete || !answers.has(currentQuestionIndex())) return;
    if (position < session.length - 1) {
      position += 1;
      paintQuestion();
    } else {
      showResult();
    }
  });

  paintBest();
  startQuiz();

  return {
    setLanguage(nextLanguage) {
      language = normalizeLanguage(nextLanguage);
      paintBest();
      if (complete) showResult();
      else paintQuestion();
    },
  };
}
