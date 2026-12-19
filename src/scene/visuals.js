import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const SCENE_THEMES = {
  dark: {
    mint: '#9df2cf', lime: '#d9f99d', gold: '#f6cf67', coral: '#ff8f82', violet: '#c5b5f4',
    edge: '#39534f', edgeArrow: '#78938a', label: '#e6f2ed', labelMuted: '#b8ccc2',
    labelBackground: 'rgba(9, 17, 22, 0.92)', labelBorder: 'rgba(133, 174, 155, 0.45)',
    node: '#20343a', nodeAccept: '#1d4538', nodeTop: '#2a4247', nodeTopAccept: '#285c49',
    nodeActive: '#2f6f55', nodeTopActive: '#4b9b76', nodeHover: '#3b5b5d',
    nodeEmissive: '#071215', nodeAcceptEmissive: '#0d2d22', nodeActiveEmissive: '#1d4f3a',
    nodeRing: '#49645e', sceneBase: '#101c22', rail: '#1a2a31', sleeper: '#2b3d42',
    tile: '#1b2d35', tileBlank: '#111d23', tileRead: '#1c382f', tileCurrent: '#d9f99d',
    tileCurrentTm: '#6b5a27', tileWritten: '#d9f99d', tileText: '#e5f1eb',
    tileMuted: '#60776e', tileReadText: '#6f8c7e', tileBlankText: '#536a62', tileCurrentText: '#17230f',
    fog: '#0b1116', preview: '#a978f0', previewGlow: '#7c3aed', selection: '#ffffff',
  },
  light: {
    mint: '#087c59', lime: '#467527', gold: '#86600c', coral: '#b33c31', violet: '#7651a8',
    edge: '#668176', edgeArrow: '#526e61', label: '#172a25', labelMuted: '#405b50',
    labelBackground: 'rgba(255, 255, 255, 0.96)', labelBorder: 'rgba(82, 110, 97, 0.55)',
    node: '#dce7e0', nodeAccept: '#cfe7d9', nodeTop: '#edf3ef', nodeTopAccept: '#dff0e5',
    nodeActive: '#80b99d', nodeTopActive: '#a9d7bf', nodeHover: '#c6d9cd',
    nodeEmissive: '#000000', nodeAcceptEmissive: '#000000', nodeActiveEmissive: '#000000',
    nodeRing: '#68877a', sceneBase: '#dfe7e1', rail: '#aebeb4', sleeper: '#8fa398',
    tile: '#ffffff', tileBlank: '#f2f5f2', tileRead: '#e2eee6', tileCurrent: '#d9e8c8',
    tileCurrentTm: '#f0dfae', tileWritten: '#d9e8c8', tileText: '#172a25',
    tileMuted: '#60776e', tileReadText: '#405b50', tileBlankText: '#68877a', tileCurrentText: '#172a25',
    fog: '#e8eeea', preview: '#7651a8', previewGlow: '#9b72c4', selection: '#172a25',
  },
};

export const COLORS = { ...SCENE_THEMES.dark };

export function setSceneTheme(theme) {
  Object.assign(COLORS, SCENE_THEMES[theme === 'light' ? 'light' : 'dark']);
  return COLORS;
}

const vectorSymbols = new Set(['←', '→', '↔', '↩', '✓', '×', '■', '□', '●', '…', '·']);

function vectorWidth(symbol, size) {
  return size * ({ '●': 0.72, '·': 0.42, '…': 1.15, '□': 0.82, '■': 0.82 }[symbol] || 0.94);
}

/** Рисуем смысловые знаки сами: системный шрифт не должен решать, увидит ли человек стрелку. */
function drawVectorSymbol(context, symbol, x, y, size, color) {
  const width = vectorWidth(symbol, size);
  const unit = Math.min(width, size * 0.72);
  context.save();
  context.translate(x, y);
  context.strokeStyle = color;
  context.fillStyle = color;
  context.lineWidth = Math.max(3, size * 0.075);
  context.lineCap = 'round';
  context.lineJoin = 'round';
  const line = (points) => {
    context.beginPath();
    points.forEach(([px, py], index) => (index ? context.lineTo(px, py) : context.moveTo(px, py)));
    context.stroke();
  };
  const arrow = (direction) => {
    const left = direction === 'left' || direction === 'both';
    const right = direction === 'right' || direction === 'both';
    const half = width * 0.38;
    line([[-half, 0], [half, 0]]);
    if (left) line([[-half + unit * 0.34, -unit * 0.3], [-half, 0], [-half + unit * 0.34, unit * 0.3]]);
    if (right) line([[half - unit * 0.34, -unit * 0.3], [half, 0], [half - unit * 0.34, unit * 0.3]]);
  };
  if (symbol === '←') arrow('left');
  if (symbol === '→') arrow('right');
  if (symbol === '↔') arrow('both');
  if (symbol === '↩') {
    const half = width * 0.36;
    line([[-half, -size * 0.22], [-half, size * 0.18], [half, size * 0.18]]);
    line([[-half + unit * 0.3, -size * 0.22 - unit * 0.25], [-half, -size * 0.22], [-half + unit * 0.3, -size * 0.22 + unit * 0.25]]);
    line([[half - unit * 0.3, size * 0.18 - unit * 0.25], [half, size * 0.18], [half - unit * 0.3, size * 0.18 + unit * 0.25]]);
  }
  if (symbol === '✓') line([[-unit * 0.42, 0], [-unit * 0.1, unit * 0.32], [unit * 0.48, -unit * 0.38]]);
  if (symbol === '×') {
    line([[-unit * 0.35, -unit * 0.35], [unit * 0.35, unit * 0.35]]);
    line([[unit * 0.35, -unit * 0.35], [-unit * 0.35, unit * 0.35]]);
  }
  if (symbol === '■' || symbol === '□') {
    const side = unit * 0.72;
    context.beginPath();
    context.roundRect(-side / 2, -side / 2, side, side, size * 0.05);
    if (symbol === '■') context.fill(); else context.stroke();
  }
  if (symbol === '●' || symbol === '·') {
    context.beginPath();
    context.arc(0, 0, symbol === '●' ? unit * 0.34 : unit * 0.18, 0, Math.PI * 2);
    context.fill();
  }
  if (symbol === '…') {
    [-0.32, 0, 0.32].forEach((offset) => {
      context.beginPath();
      context.arc(offset * width, 0, size * 0.055, 0, Math.PI * 2);
      context.fill();
    });
  }
  context.restore();
}

function richWidth(context, text, fontSize) {
  return [...text].reduce((width, character) => (
    width + (vectorSymbols.has(character) ? vectorWidth(character, fontSize) : context.measureText(character).width)
  ), 0);
}

function drawRichText(context, text, centerX, centerY, fontSize, color) {
  const characters = [...text];
  const total = richWidth(context, text, fontSize);
  let x = centerX - total / 2;
  context.fillStyle = color;
  context.textAlign = 'left';
  context.textBaseline = 'middle';
  characters.forEach((character) => {
    const width = vectorSymbols.has(character) ? vectorWidth(character, fontSize) : context.measureText(character).width;
    if (vectorSymbols.has(character)) drawVectorSymbol(context, character, x + width / 2, centerY, fontSize, color);
    else context.fillText(character, x, centerY + fontSize * 0.035);
    x += width;
  });
}

export function makeLabel(text, options = {}) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  const family = 'Arial, sans-serif';
  const fontSize = options.fontSize || (options.small ? 50 : text.length > 5 ? 42 : text.length > 3 ? 50 : 62);
  const font = `700 ${fontSize}px ${family}`;
  context.font = font;
  const padding = options.background ? 18 : 8;
  canvas.width = Math.max(options.small ? 64 : 72, Math.ceil(richWidth(context, text, fontSize) + padding * 2));
  canvas.height = 96;
  context.font = font;

  if (options.background) {
    context.fillStyle = options.backgroundColor || COLORS.labelBackground;
    context.beginPath();
    context.roundRect(3, 3, canvas.width - 6, canvas.height - 6, 20);
    context.fill();
    context.strokeStyle = options.borderColor || COLORS.labelBorder;
    context.lineWidth = 2;
    context.stroke();
  }

  drawRichText(context, text, canvas.width / 2, canvas.height / 2, fontSize, options.color || COLORS.label);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    depthTest: options.depthTest ?? false,
    opacity: options.opacity ?? 1,
  });
  const sprite = new THREE.Sprite(material);
  const height = options.height || (options.small ? 0.38 : 0.55);
  sprite.scale.set(options.width || height * canvas.width / canvas.height, height, 1);
  sprite.renderOrder = options.renderOrder ?? 10;
  return sprite;
}

export function makeBadge(accepted) {
  const light = COLORS.label === '#172a25';
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  const color = accepted ? COLORS.mint : COLORS.coral;

  context.shadowColor = color;
  context.shadowBlur = 28;
  context.fillStyle = light ? (accepted ? '#ffffff' : '#fff7f5') : (accepted ? '#173f31' : '#472522');
  context.beginPath();
  context.arc(128, 128, 92, 0, Math.PI * 2);
  context.fill();
  context.shadowBlur = 0;
  context.lineWidth = 9;
  context.strokeStyle = color;
  context.stroke();
  context.lineWidth = 20;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.beginPath();
  if (accepted) {
    context.moveTo(76, 130);
    context.lineTo(112, 166);
    context.lineTo(183, 88);
  } else {
    context.moveTo(86, 86);
    context.lineTo(170, 170);
    context.moveTo(170, 86);
    context.lineTo(86, 170);
  }
  context.strokeStyle = color;
  context.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texture, transparent: true, depthWrite: false, depthTest: false,
  }));
  sprite.scale.set(1.35, 1.35, 1);
  sprite.renderOrder = 30;
  sprite.visible = false;
  return sprite;
}

export function disposeObject(object) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  object.traverse((child) => {
    if (child.geometry) geometries.add(child.geometry);
    const childMaterials = Array.isArray(child.material) ? child.material : [child.material];
    childMaterials.filter(Boolean).forEach((material) => {
      materials.add(material);
      Object.values(material).forEach((value) => {
        if (value?.isTexture) textures.add(value);
      });
    });
  });
  geometries.forEach((geometry) => geometry.dispose());
  textures.forEach((texture) => texture.dispose());
  materials.forEach((material) => material.dispose());
}

function material(color, options = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: options.roughness ?? 0.34,
    metalness: options.metalness ?? 0.24,
    emissive: options.emissive || '#000000',
    emissiveIntensity: options.emissiveIntensity ?? 0,
    transparent: options.transparent || false,
    opacity: options.opacity ?? 1,
  });
}

function rounded(width, height, depth, radius = 0.08) {
  return new RoundedBoxGeometry(width, height, depth, 4, radius);
}

function enableShadows(group) {
  group.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = !child.material?.transparent;
    child.receiveShadow = true;
  });
}

/** Маленький исполнитель: его положение — состояние, а значок на груди — одна ячейка памяти. */
export function createRobot() {
  const robot = new THREE.Group();
  const shell = material('#8ed8bd', { roughness: 0.28, metalness: 0.32, emissive: '#163d30', emissiveIntensity: 0.35 });
  const dark = material('#183039', { roughness: 0.3, metalness: 0.4 });
  const light = material('#d9fff0', { emissive: '#5aa88b', emissiveIntensity: 0.35 });

  const body = new THREE.Mesh(rounded(0.58, 0.66, 0.44, 0.13), shell);
  body.position.y = 0.78;
  robot.add(body);

  const head = new THREE.Mesh(rounded(0.66, 0.5, 0.52, 0.15), shell);
  head.position.y = 1.3;
  robot.add(head);

  const face = new THREE.Mesh(rounded(0.5, 0.28, 0.035, 0.07), dark);
  face.position.set(0, 1.31, 0.275);
  robot.add(face);

  const eyeMaterial = new THREE.MeshBasicMaterial({ color: '#c9ffe9' });
  [-0.13, 0.13].forEach((x) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.047, 16, 12), eyeMaterial);
    eye.position.set(x, 1.33, 0.305);
    robot.add(eye);
  });

  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.26, 10), dark);
  antenna.position.y = 1.68;
  robot.add(antenna);
  const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), new THREE.MeshBasicMaterial({ color: COLORS.lime }));
  antennaTip.position.y = 1.84;
  robot.add(antennaTip);

  [-1, 1].forEach((side) => {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.34, 5, 10), shell);
    arm.position.set(side * 0.39, 0.78, 0);
    arm.rotation.z = side * -0.22;
    robot.add(arm);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.24, 5, 10), dark);
    leg.position.set(side * 0.16, 0.28, 0);
    robot.add(leg);
    const foot = new THREE.Mesh(rounded(0.23, 0.13, 0.36, 0.05), shell);
    foot.position.set(side * 0.16, 0.07, 0.08);
    robot.add(foot);
  });

  // Один светящийся слот подчёркивает конечность памяти автомата.
  const memoryPanel = new THREE.Mesh(rounded(0.34, 0.34, 0.055, 0.07), dark);
  memoryPanel.position.set(0, 0.8, 0.245);
  robot.add(memoryPanel);
  const memoryMaterial = new THREE.MeshStandardMaterial({
    color: COLORS.violet, emissive: COLORS.violet, emissiveIntensity: 1.25, roughness: 0.25,
  });
  const memory = new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 16), memoryMaterial);
  memory.position.set(0, 0.8, 0.3);
  robot.add(memory);

  enableShadows(robot);
  robot.userData = { head, body, memory, eyeMaterial, antennaTip };
  return robot;
}

/** Глаз автомата только читает; золотая головка Тьюринга ещё пишет и имеет два направления. */
export function createHead(kind) {
  const head = new THREE.Group();
  const isTm = kind === 'tm';
  const shell = material(isTm ? '#d8ae4d' : '#79bfa9', {
    roughness: 0.26, metalness: 0.55, emissive: isTm ? '#5c3c0d' : '#173d32', emissiveIntensity: 0.35,
  });
  const dark = material('#24343a', { metalness: 0.5 });
  const beamColor = isTm ? COLORS.gold : COLORS.mint;

  if (isTm) {
    [-0.5, 0.5].forEach((x) => {
      const post = new THREE.Mesh(rounded(0.13, 0.95, 0.22, 0.04), shell);
      post.position.set(x, 0.88, 0);
      head.add(post);
    });
    const bridge = new THREE.Mesh(rounded(1.18, 0.24, 0.38, 0.07), shell);
    bridge.position.y = 1.38;
    head.add(bridge);

    const pencil = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.58, 10), material('#f7df9b', { metalness: 0.35 }));
    pencil.position.set(0.34, 1.72, 0);
    pencil.rotation.z = -0.48;
    head.add(pencil);
    const pencilTip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 12), dark);
    pencilTip.position.set(0.48, 1.46, 0);
    pencilTip.rotation.z = -0.48;
    head.add(pencilTip);
  } else {
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.85, 14), shell);
    stalk.position.y = 0.95;
    head.add(stalk);
    const eyeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.32, 28, 20), material('#e8fff5', { roughness: 0.2 }));
    eyeWhite.scale.z = 0.72;
    eyeWhite.position.y = 1.48;
    head.add(eyeWhite);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.14, 22, 16), new THREE.MeshBasicMaterial({ color: '#2b7b64' }));
    iris.position.set(0, 1.48, 0.23);
    head.add(iris);
  }

  const lensMaterial = new THREE.MeshStandardMaterial({
    color: beamColor, emissive: beamColor, emissiveIntensity: 1.4, roughness: 0.2,
  });
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.14, 24), lensMaterial);
  lens.position.y = isTm ? 1.17 : 1.18;
  head.add(lens);

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.4, 0.72, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: beamColor, transparent: true, opacity: 0.14, side: THREE.DoubleSide,
      depthWrite: false, blending: THREE.AdditiveBlending,
    }),
  );
  beam.position.y = 0.72;
  beam.renderOrder = 2;
  head.add(beam);

  const arrows = {};
  ['←', '→', '■', '↔', '✓'].forEach((symbol) => {
    const sprite = makeLabel(symbol, {
      small: true, mono: true, height: 0.42, color: beamColor, renderOrder: 26,
      background: true, borderColor: beamColor,
    });
    sprite.position.set(0, isTm ? 2.45 : 2.25, 0);
    sprite.visible = false;
    head.add(sprite);
    arrows[symbol] = sprite;
  });

  enableShadows(head);
  beam.castShadow = false;
  head.userData = { beam, lens, lensMaterial, arrows, kind };
  return head;
}
