import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './style.css';

const examples = {
  suffix: {
    id: '01 / 03', type: 'КОНЕЧНЫЙ АВТОМАТ', title: 'Поймать узор «01»', desc: 'Увидит ли машина его в самом конце?', alphabet: '{ 0, 1 }', help: '0 и 1 · можно поменять', defaultInput: '1101', kind: 'dfa',
    states: [
      { id: 'q0', label: 'q₀', x: -3.15, y: 0, start: true, note: 'пока нет подходящего суффикса' },
      { id: 'q1', label: 'q₁', x: 0, y: 1.25, note: 'последний символ — 0' },
      { id: 'q2', label: 'q₂', x: 3.15, y: 0, accept: true, note: 'строка оканчивается на 01' },
    ],
    transitions: { q0: { '0': 'q1', '1': 'q0' }, q1: { '0': 'q1', '1': 'q2' }, q2: { '0': 'q1', '1': 'q0' } },
    edges: [
      { from: 'q0', to: 'q1', label: '0', curve: .1 }, { from: 'q0', to: 'q0', label: '1', loop: 1 },
      { from: 'q1', to: 'q1', label: '0', loop: 1 }, { from: 'q1', to: 'q2', label: '1', curve: .1 },
      { from: 'q2', to: 'q1', label: '0', curve: 1 }, { from: 'q2', to: 'q0', label: '1', curve: -.26 },
    ],
    explain: 'Каждый кружок хранит только то, что важно о последних символах. Принимающее состояние q₂ значит, что нужный суффикс найден.'
  },
  even: {
    id: '02 / 03', type: 'КОНЕЧНЫЙ АВТОМАТ', title: 'Сосчитать чётность', desc: 'Каждая «1» переключает две комнаты.', alphabet: '{ 0, 1 }', help: '0 и 1 · можно поменять', defaultInput: '10110', kind: 'dfa',
    states: [
      { id: 'even', label: 'чёт', x: -2.1, y: 0, start: true, accept: true, note: 'чётное число единиц' },
      { id: 'odd', label: 'нечёт', x: 2.1, y: 0, note: 'нечётное число единиц' },
    ],
    transitions: { even: { '0': 'even', '1': 'odd' }, odd: { '0': 'odd', '1': 'even' } },
    edges: [
      { from: 'even', to: 'even', label: '0', loop: 1 }, { from: 'odd', to: 'odd', label: '0', loop: 1 },
      { from: 'even', to: 'odd', label: '1', curve: .22 }, { from: 'odd', to: 'even', label: '1', curve: .22 },
    ],
    explain: 'Двух состояний достаточно: автомату нужно помнить только чётность. Каждая «1» меняет её, а «0» оставляет всё как было.'
  },
  increment: {
    id: '03 / 03', type: 'МАШИНА ТЬЮРИНГА', title: 'Добавить одну палочку', desc: 'Найди конец ряда и допиши ещё одну.', alphabet: '{ 1, □ }', help: 'Только палочки · пример: 111', defaultInput: '111', kind: 'tm',
    states: [
      { id: 'scan', label: 'ищем', x: -2.45, y: 0, start: true, note: 'двигаемся вправо по единицам' },
      { id: 'return', label: 'назад', x: .25, y: 1.4, note: 'единица записана, делаем шаг влево' },
      { id: 'halt', label: 'готово', x: 2.85, y: 0, accept: true, note: 'работа завершена' },
    ],
    transitions: { scan: { '1': 'scan', '□': 'return' }, return: { '1': 'halt' }, halt: {} },
    edges: [
      { from: 'scan', to: 'scan', label: '1 / 1, →', loop: 1 }, { from: 'scan', to: 'return', label: '□ / 1, ←', curve: .08 }, { from: 'return', to: 'halt', label: '1 / 1, ·', curve: .1 },
    ],
    explain: 'В машине Тьюринга головка читает и записывает символы. Она проходит по единицам, записывает единицу в первую пустую ячейку — и число увеличивается.'
  }
};

const $ = (id) => document.getElementById(id);
const ui = {
  canvas: $('graphCanvas'), tokenTrack: $('tokenTrack'), type: $('machineType'), id: $('simId'), title: $('exampleTitle'), desc: $('exampleDesc'), alphabet: $('alphabetBadge'), input: $('inputString'), help: $('inputHelp'), run: $('runButton'), step: $('stepButton'), reset: $('resetButton'), auto: $('autoButton'), tapeArea: $('tapeArea'), stepLabel: $('stepLabel'), count: $('stepCount'), progress: $('progressBar'), result: $('resultBox'), resultText: $('resultText'), status: $('statusDot')
};
let currentKey = 'suffix', machine, timer = null;

// Three.js state graph: the state diagram is a real, orbitable 3D scene.
const scene = new THREE.Scene();
scene.background = new THREE.Color('#0f151a');
const camera = new THREE.PerspectiveCamera(38, 1, .1, 100);
camera.position.set(0, 0, 13.5);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
ui.canvas.appendChild(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = .08; controls.enablePan = false;
controls.minDistance = 8; controls.maxDistance = 19; controls.minPolarAngle = Math.PI / 2.4; controls.maxPolarAngle = Math.PI / 1.7;
scene.add(new THREE.AmbientLight(0xb6d8cb, 1.7));
const keyLight = new THREE.PointLight(0x9af1cb, 75, 30); keyLight.position.set(-2, 4, 7); scene.add(keyLight);
const fillLight = new THREE.PointLight(0x658c84, 40, 24); fillLight.position.set(3, -3, 2); scene.add(fillLight);
const graphRoot = new THREE.Group(); scene.add(graphRoot);
let graphObjects = { nodes: {}, edges: [] };

function makeLabel(text, opts = {}) {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext('2d'); ctx.clearRect(0, 0, 512, 128);
  ctx.font = `${opts.small ? '500 29px' : '600 38px'} ${opts.mono ? 'monospace' : 'Arial'}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = opts.color || '#d2ddd8'; ctx.fillText(text, 256, 64);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.scale.set(opts.width || (text.length > 8 ? 2.7 : 1.45), opts.height || .36, 1);
  return sprite;
}
function disposeGraph() {
  graphRoot.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (Array.isArray(o.material)) o.material.forEach(m => m.dispose()); else o.material.dispose(); } });
  while (graphRoot.children.length) graphRoot.remove(graphRoot.children[0]);
  graphObjects = { nodes: {}, edges: [] };
}
function buildGraph(config) {
  disposeGraph();
  const byId = Object.fromEntries(config.states.map(s => [s.id, s]));
  config.states.forEach((s) => {
    const group = new THREE.Group(); group.position.set(s.x, s.y, 0); graphRoot.add(group);
    const body = new THREE.Mesh(new THREE.SphereGeometry(.48, 40, 30), new THREE.MeshStandardMaterial({ color: s.accept ? '#1b3c32' : '#253139', roughness: .29, metalness: .2, emissive: s.accept ? '#102820' : '#0b1115', emissiveIntensity: .8 }));
    group.add(body);
    const core = new THREE.Mesh(new THREE.SphereGeometry(.405, 36, 28), new THREE.MeshStandardMaterial({ color: '#71877e', roughness: .35, metalness: .14, emissive: '#324b40', emissiveIntensity: .34 })); group.add(core);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(.65, 32, 24), new THREE.MeshBasicMaterial({ color: '#9af1cb', transparent: true, opacity: 0, side: THREE.BackSide })); group.add(glow);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.56, .025, 8, 60), new THREE.MeshBasicMaterial({ color: '#9af1cb', transparent: true, opacity: s.accept ? .95 : 0 })); ring.position.z = .04; group.add(ring);
    if (s.accept) { const inner = new THREE.Mesh(new THREE.TorusGeometry(.47, .012, 8, 60), new THREE.MeshBasicMaterial({ color: '#9af1cb', transparent: true, opacity: .55 })); inner.position.z = .04; group.add(inner); }
    const label = makeLabel(s.label, { width: s.label.length > 3 ? 1.8 : 1.3 }); label.position.set(0, 0, .72); group.add(label);
    if (s.start) {
      const startLabel = makeLabel('СТАРТ', { small: true, mono: true, width: .95, height: .25, color: '#9af1cb' }); startLabel.position.set(-1.18, -.04, .12); group.add(startLabel);
      const arrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(-.78, 0, 0), .35, 0x9af1cb, .14, .09); group.add(arrow);
    }
    graphObjects.nodes[s.id] = { group, body, core, glow, ring };
  });
  config.edges.forEach((edge) => {
    const a = byId[edge.from], b = byId[edge.to];
    if (edge.loop) {
      const radius = .83, side = edge.loop > 0 ? 1 : -1;
      const center = new THREE.Vector3(a.x, a.y + .63 * side, .06);
      const points = [];
      for (let i = 0; i <= 30; i++) { const t = Math.PI * .12 + (Math.PI * 1.65) * i / 30; points.push(new THREE.Vector3(center.x + radius * Math.cos(t), center.y + .62 * side * Math.sin(t), .06)); }
      addPath(points, edge, new THREE.Vector3(center.x + .08, center.y + .64 * side, .06));
    } else {
      const start = new THREE.Vector3(a.x, a.y, .06), end = new THREE.Vector3(b.x, b.y, .06);
      const dx = end.x - start.x, dy = end.y - start.y, len = Math.hypot(dx, dy);
      const ux = dx / len, uy = dy / len;
      start.x += ux * .51; start.y += uy * .51; end.x -= ux * .58; end.y -= uy * .58;
      const mid = new THREE.Vector3((start.x + end.x) / 2 - uy * (edge.curve || 0), (start.y + end.y) / 2 + ux * (edge.curve || 0), .08);
      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const points = curve.getPoints(36);
      addPath(points, edge, curve.getPoint(.51));
    }
  });
  if (config.states.length <= 2) camera.position.set(0, 0, 12.5); else camera.position.set(0, 0, 13.5);
  controls.target.set(0, 0, 0); controls.update();
  updateGraphState();
}
function addPath(points, edge, labelPosition) {
  const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
  const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: '#586e68', transparent: true, opacity: .9 })); graphRoot.add(line);
  const end = points[points.length - 1], prev = points[points.length - 3];
  const direction = new THREE.Vector3().subVectors(end, prev).normalize();
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(.085, .22, 14), new THREE.MeshBasicMaterial({ color: '#8ba99b' }));
  arrow.position.copy(end); arrow.position.z = .08; arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction); graphRoot.add(arrow);
  const label = makeLabel(edge.label, { small: true, mono: true, width: Math.max(.62, edge.label.length * .09), height: .24, color: '#b6c9c0' });
  label.position.copy(labelPosition); label.position.z = .28; graphRoot.add(label);
  const marker = new THREE.Mesh(new THREE.SphereGeometry(.105, 18, 14), new THREE.MeshBasicMaterial({ color: '#d4f779', transparent: true, opacity: 0 })); graphRoot.add(marker);
  graphObjects.edges.push({ edge, line, arrow, label, marker, points });
}
function updateGraphState() {
  if (!machine) return;
  Object.entries(graphObjects.nodes).forEach(([id, n]) => {
    const active = machine.state === id;
    n.glow.material.opacity = active ? .14 : 0;
    n.body.material.emissive.set(active ? '#265c46' : (machine.config.states.find(s => s.id === id)?.accept ? '#102820' : '#0b1115'));
    n.body.material.emissiveIntensity = active ? 1.8 : .8;
    n.core.material.color.set(active ? '#a1f1c8' : '#71877e');
    n.core.material.emissive.set(active ? '#6ab58f' : '#324b40');
    n.ring.material.opacity = machine.config.states.find(s => s.id === id)?.accept ? (active ? 1 : .72) : 0;
    n.group.scale.setScalar(active ? 1.035 : 1);
  });
  graphObjects.edges.forEach(({ edge, line, arrow, label, marker }) => {
    const hot = machine.lastTransition && machine.lastTransition.from === edge.from && machine.lastTransition.to === edge.to && machine.lastTransition.label === edge.label;
    line.material.color.set(hot ? '#9af1cb' : '#586e68'); line.material.opacity = hot ? 1 : .7;
    arrow.material.color.set(hot ? '#9af1cb' : '#8ba99b');
    label.material.opacity = hot ? 1 : .83;
    marker.material.opacity = hot ? 1 : 0;
  });
}

function setExample(key) {
  stopAuto(); currentKey = key; const c = examples[key];
  ui.type.textContent = c.type; ui.id.textContent = `МОДЕЛЬ ${c.id}`; ui.title.textContent = c.title; ui.desc.textContent = c.desc;
  ui.alphabet.textContent = c.alphabet; ui.help.textContent = c.help; ui.input.value = c.defaultInput;
  ui.input.maxLength = key === 'increment' ? 16 : 24;
  ui.input.placeholder = key === 'increment' ? '111' : '0101';
  document.querySelectorAll('.example-card').forEach(b => b.classList.toggle('active', b.dataset.example === key));
  ui.tapeArea.hidden = c.kind !== 'tm';
  ui.status.style.background = key === 'increment' ? '#d4f779' : '#9af1cb';
  machine = { config: c, state: c.states.find(s => s.start).id, index: 0, steps: 0, tape: [], head: c.kind === 'tm' ? 1 : 0, started: false, done: false, accepted: false, lastTransition: null, lastAction: null };
  buildGraph(c); render(); updateUI();
}
function validInput() {
  const value = ui.input.value;
  const ok = currentKey === 'increment' ? /^[1]{1,16}$/.test(value) : /^[01]{0,24}$/.test(value);
  ui.input.classList.toggle('invalid', !ok);
  return ok;
}
function initialize() {
  if (!validInput()) { setMessage(currentKey === 'increment' ? 'Для этого примера введи от 1 до 16 символов «1».' : 'Во входе допустимы только символы 0 и 1.', 'reject'); return false; }
  const c = examples[currentKey];
  machine.state = c.states.find(s => s.start).id; machine.index = 0; machine.steps = 0; machine.done = false; machine.accepted = false; machine.lastTransition = null; machine.lastAction = null; machine.started = true;
  if (c.kind === 'tm') { machine.tape = ['□', ...ui.input.value.split(''), '□']; machine.head = 1; }
  updateGraphState(); render(); updateUI(); setMessage(c.kind === 'tm' ? 'Головка стоит на первой ячейке. Сделай первый шаг.' : 'Машина готова. Каждый шаг читает один символ.', '');
  return true;
}
function advance() {
  if (!machine.started && !initialize()) return;
  if (machine.done) return;
  const c = machine.config;
  if (c.kind === 'dfa') {
    if (machine.index < ui.input.value.length) {
      const symbol = ui.input.value[machine.index], from = machine.state, to = c.transitions[from][symbol];
      machine.state = to; machine.lastTransition = { from, to, label: symbol }; machine.lastAction = { kind: 'dfa', symbol, from, to }; machine.index++; machine.steps++;
      if (machine.index === ui.input.value.length) finishDFA();
    } else finishDFA();
  } else advanceTM();
  machine.transitionAt = performance.now();
  updateGraphState(); render(); updateUI();
}
function finishDFA() {
  machine.done = true;
  machine.accepted = !!machine.config.states.find(s => s.id === machine.state)?.accept;
  setMessage(machine.accepted ? `Принято! Вход закончился в принимающем состоянии ${machine.config.states.find(s => s.id === machine.state).label}.` : 'Отклонено: вход закончился не в принимающем состоянии.', machine.accepted ? 'accept' : 'reject');
}
function advanceTM() {
  const t = machine.tape, from = machine.state, symbol = t[machine.head] ?? '□';
  if (from === 'scan' && symbol === '1') {
    machine.state = 'scan'; machine.lastTransition = { from, to: 'scan', label: '1 / 1, →' }; machine.lastAction = { kind: 'tm', read: symbol, write: symbol, move: '→', from, to: 'scan' }; machine.head++;
  } else if (from === 'scan' && symbol === '□') {
    t[machine.head] = '1'; machine.state = 'return'; machine.lastTransition = { from, to: 'return', label: '□ / 1, ←' }; machine.lastAction = { kind: 'tm', read: symbol, write: '1', move: '←', from, to: 'return' }; machine.head--;
  } else if (from === 'return' && symbol === '1') {
    machine.state = 'halt'; machine.lastTransition = { from, to: 'halt', label: '1 / 1, ·' }; machine.lastAction = { kind: 'tm', read: symbol, write: symbol, move: 'СТОП', from, to: 'halt' };
  } else {
    machine.done = true; machine.accepted = from === 'halt';
  }
  machine.steps++;
  if (machine.state === 'halt') { machine.done = true; machine.accepted = true; const count = t.filter(x => x === '1').length; setMessage(`Готово: на ленте ${count} единиц. Было ${ui.input.value.length}, стало ${count}.`, 'accept'); }
  else setMessage(from === 'scan' && symbol === '1' ? 'Прочитана «1»: не меняем её и двигаемся вправо →.' : from === 'scan' ? 'Нашли пустую ячейку: записали «1» и двигаемся влево ←.' : 'Вернулись на ленту. Переходим в состояние «готово».', '');
}
function render() {
  if (!machine) return;
  if (machine.config.kind === 'dfa') {
    ui.tokenTrack.hidden = false; ui.tokenTrack.innerHTML = '';
    [...ui.input.value].forEach((symbol, i) => {
      const tile = document.createElement('span');
      tile.className = `token-tile ${i < machine.index ? 'read' : ''} ${i === machine.index && !machine.done ? 'current' : ''}`;
      tile.textContent = symbol; ui.tokenTrack.appendChild(tile);
    });
    if (!ui.input.value) { const empty = document.createElement('span'); empty.className = 'empty-track'; empty.textContent = 'пустая строка'; ui.tokenTrack.appendChild(empty); }
  } else ui.tokenTrack.hidden = true;
  if (machine.config.kind === 'tm') {
    ui.tapeArea.hidden = false; ui.tapeArea.innerHTML = '';
    const tape = machine.tape.length ? machine.tape : ['□', ...ui.input.value.split(''), '□'];
    tape.forEach((symbol, i) => {
      const cell = document.createElement('span'); cell.className = `tape-cell ${i === machine.head ? 'active' : ''} ${symbol === '□' ? 'blank' : ''}`; cell.textContent = symbol; ui.tapeArea.appendChild(cell);
    });
    const arrow = document.createElement('span'); arrow.className = 'tape-arrow'; arrow.textContent = 'лента'; ui.tapeArea.appendChild(arrow);
  } else ui.tapeArea.hidden = true;
}
function updateUI() {
  const total = currentKey === 'increment' ? Math.max(3, ui.input.value.length + 2) : ui.input.value.length;
  const current = machine.steps;
  ui.count.textContent = `${Math.min(current, total)} / ${total}`;
  ui.progress.style.width = `${total ? Math.min(current / total * 100, 100) : (machine.done ? 100 : 0)}%`;
  ui.stepLabel.textContent = machine.done ? (machine.accepted ? 'ВЫЧИСЛЕНИЕ ЗАВЕРШЕНО' : 'ВЫЧИСЛЕНИЕ ЗАВЕРШЕНО') : machine.started ? `СОСТОЯНИЕ: ${machine.config.states.find(s => s.id === machine.state)?.label || machine.state}` : 'ГОТОВ К СТАРТУ';
  ui.step.disabled = machine.done; ui.run.textContent = machine.done ? '↻ Заново' : '▶ Запустить';
  renderStepExplanation();
}
function stateLabel(id) { return machine.config.states.find(s => s.id === id)?.label || id; }
function processCard(kicker, value, kind = '') {
  return `<span class="process-card ${kind}"><small>${kicker}</small><b>${value}</b></span>`;
}
function renderStepExplanation() {
  const sequence = $('processSequence'), sentence = $('processSentence');
  const a = machine.lastAction;
  if (!a) {
    if (machine.config.kind === 'tm') {
      const currentCell = machine.tape.length ? (machine.tape[machine.head] ?? '□') : (ui.input.value[0] || '□');
      sequence.innerHTML = `${processCard('ГОЛОВКА', '⌖', 'head')}<i>→</i>${processCard('ЧИТАЕТ', currentCell, 'symbol')}<i>→</i>${processCard('ПРАВИЛО', '?', 'rule')}`;
      sentence.textContent = machine.started ? 'Головка читает ячейку. Правило определит запись и направление.' : 'Каждый шаг: прочти ячейку → запиши знак → передвинь головку.';
    } else {
      const nextSymbol = ui.input.value[machine.index] || '∅';
      sequence.innerHTML = `${processCard('ПЛИТКА', nextSymbol, 'symbol')}<i>→</i>${processCard('СТРЕЛКА', nextSymbol, 'rule')}<i>→</i>${processCard('НОВОЕ МЕСТО', stateLabel(machine.state), 'state')}`;
      sentence.textContent = machine.started ? `Машина в состоянии ${stateLabel(machine.state)} и ждёт следующий знак.` : 'Каждый шаг: прочти плитку → выбери стрелку с тем же знаком → перейди в новое место.';
    }
    return;
  }
  if (a.kind === 'dfa') {
    sequence.innerHTML = `${processCard('ПРОЧИТАЛА', a.symbol, 'symbol')}<i>→</i>${processCard('ИЗ МЕСТА', stateLabel(a.from), 'state')}<i>→</i>${processCard('ПО СТРЕЛКЕ', a.symbol, 'rule')}<i>→</i>${processCard('В МЕСТО', stateLabel(a.to), 'state current-state')}`;
    sentence.textContent = `Знак «${a.symbol}»: из ${stateLabel(a.from)} по стрелке «${a.symbol}» → ${stateLabel(a.to)}.`;
  } else {
    sequence.innerHTML = `${processCard('ПРОЧИТАЛА', a.read, 'symbol')}<i>→</i>${processCard('ЗАПИСАЛА', a.write, 'rule')}<i>→</i>${processCard('ГОЛОВКА', a.move, 'head')}<i>→</i>${processCard('СОСТОЯНИЕ', stateLabel(a.to), 'state current-state')}`;
    const movement = a.move === '→' ? 'шаг вправо' : a.move === '←' ? 'шаг влево' : 'остановка';
    sentence.textContent = `Ячейка «${a.read}» → записать «${a.write}» → ${movement}.`;
  }
}
function setMessage(text, kind = '') { ui.resultText.textContent = text; ui.result.className = `result-box ${kind}`; }
function stopAuto() { if (timer) { clearInterval(timer); timer = null; } ui.auto.textContent = '▷'; }
function runAll() {
  stopAuto(); if (machine.done) initialize(); else if (!machine.started && !initialize()) return;
  timer = setInterval(() => { advance(); if (machine.done) stopAuto(); }, 620); ui.auto.textContent = 'Ⅱ';
}
ui.run.addEventListener('click', () => { if (machine.done) initialize(); runAll(); });
ui.step.addEventListener('click', () => { stopAuto(); advance(); });
ui.reset.addEventListener('click', () => { stopAuto(); initialize(); });
ui.auto.addEventListener('click', () => timer ? stopAuto() : runAll());
ui.input.addEventListener('input', () => { ui.input.classList.remove('invalid'); stopAuto(); machine.started = false; machine.done = false; machine.steps = 0; machine.index = 0; machine.state = machine.config.states.find(s => s.start).id; machine.lastTransition = null; machine.lastAction = null; machine.tape = []; machine.head = currentKey === 'increment' ? 1 : 0; updateGraphState(); render(); updateUI(); setMessage('Вход изменён. Запусти вычисление, чтобы начать заново.'); });
document.querySelectorAll('.example-card').forEach(b => b.addEventListener('click', () => setExample(b.dataset.example)));

const quiz = [
  { q: 'Что хранит конечный автомат, пока читает строку?', a: ['Всю строку целиком', 'Текущее состояние — короткую подсказку о прошлом', 'Каждый символ в отдельной ячейке'], correct: 1, why: 'Верно! У автомата конечная память: он хранит лишь одно из своих состояний.' },
  { q: 'Что делает машина Тьюринга такого, чего не делает обычный конечный автомат?', a: ['Читает символы по одному', 'Имеет принимающие состояния', 'Может менять символы на ленте и двигать головку в обе стороны'], correct: 2, why: 'Именно так. Лента, запись и движение головки делают модель Тьюринга мощнее.' },
  { q: 'Автомат для чётности единиц прочитал «1». Что произойдёт?', a: ['Состояние чётности переключится', 'Автомат остановится', 'Символ удалится из строки'], correct: 0, why: 'Да! Каждая единица меняет чётность: чётное становится нечётным и наоборот.' },
];
let quizIndex = 0, quizChoice = null, quizScore = 0;
function paintQuiz() {
  const item = quiz[quizIndex]; quizChoice = null;
  $('quizCounter').textContent = `ВОПРОС 0${quizIndex + 1} / 03`;
  $('quizQuestion').textContent = item.q;
  document.querySelectorAll('.quiz-dots i').forEach((dot, i) => dot.classList.toggle('current', i === quizIndex));
  $('quizFeedback').textContent = ''; $('quizFeedback').className = 'quiz-feedback';
  $('quizNext').disabled = true; $('quizNext').textContent = quizIndex === quiz.length - 1 ? 'Завершить тест' : 'Ответить и продолжить';
  const answers = $('quizAnswers'); answers.innerHTML = '';
  item.a.forEach((text, i) => {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'answer-option';
    button.innerHTML = `<span class="answer-letter">${String.fromCharCode(65 + i)}</span><span></span>`; button.querySelector('span:last-child').textContent = text;
    button.addEventListener('click', () => { if (quizChoice !== null) return; quizChoice = i; answers.querySelectorAll('button').forEach(b => b.disabled = true); button.classList.add(i === item.correct ? 'correct' : 'wrong'); if (i !== item.correct) answers.children[item.correct].classList.add('correct'); if (i === item.correct) quizScore++; $('quizFeedback').textContent = i === item.correct ? item.why : `Не совсем. ${item.why}`; $('quizFeedback').classList.toggle('wrong', i !== item.correct); $('quizNext').disabled = false; $('quizNext').innerHTML = `${quizIndex === quiz.length - 1 ? 'Показать результат' : 'Следующий вопрос'} <span>→</span>`; });
    answers.appendChild(button);
  });
}
let quizComplete = false;
$('quizNext').addEventListener('click', () => {
  if (quizComplete) { quizIndex = 0; quizScore = 0; quizComplete = false; paintQuiz(); return; }
  if (quizChoice === null) return;
  if (quizIndex < quiz.length - 1) { quizIndex++; paintQuiz(); }
  else {
    quizComplete = true;
    $('quizQuestion').textContent = `Тест завершён: ${quizScore} из ${quiz.length}`;
    $('quizAnswers').innerHTML = ''; $('quizCounter').textContent = 'ГОТОВО';
    $('quizFeedback').textContent = quizScore === 3 ? 'Отлично! Ты уже рассуждаешь как теоретик вычислений.' : 'Хорошее начало! Вернись к моделям и попробуй ещё раз.';
    $('quizFeedback').className = 'quiz-feedback'; $('quizNext').disabled = false;
    $('quizNext').innerHTML = 'Пройти ещё раз <span>↻</span>';
  }
});

function resize() {
  const width = Math.max(1, ui.canvas.clientWidth), height = Math.max(1, ui.canvas.clientHeight);
  renderer.setSize(width, height, false); camera.aspect = width / height;
  camera.fov = width < 550 ? 44 : 38; camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(ui.canvas); resize();
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate); const t = clock.getElapsedTime();
  graphRoot.rotation.y = Math.sin(t * .19) * .035; graphRoot.position.y = Math.sin(t * .55) * .035;
  Object.values(graphObjects.nodes).forEach(n => { if (n.glow.material.opacity > 0) n.glow.scale.setScalar(1.04 + Math.sin(t * 3) * .035); });
  const hot = graphObjects.edges.find(({ edge }) => machine?.lastTransition && edge.from === machine.lastTransition.from && edge.to === machine.lastTransition.to && edge.label === machine.lastTransition.label);
  if (hot) {
    const elapsed = (performance.now() - (machine.transitionAt || 0)) / 560;
    hot.marker.material.opacity = elapsed < 1 ? .95 : Math.max(0, 1 - (elapsed - 1) * 2);
    const progress = Math.min(elapsed, .98), segment = progress * (hot.points.length - 1), index = Math.floor(segment), mix = segment - index;
    const point = hot.points[index].clone().lerp(hot.points[Math.min(index + 1, hot.points.length - 1)], mix); point.z = .32; hot.marker.position.copy(point);
  }
  controls.update(); renderer.render(scene, camera);
}
animate();
setExample('suffix'); paintQuiz();
