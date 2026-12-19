import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { quote } from '../lib/i18n.js';
import {
  COLORS, createHead, createRobot, disposeObject, makeBadge, makeLabel, setSceneTheme,
} from './visuals.js';

const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const ease = (value) => value * value * (3 - 2 * value);

function standard(color, options = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: options.roughness ?? 0.36,
    metalness: options.metalness ?? 0.25,
    emissive: options.emissive || '#000000',
    emissiveIntensity: options.emissiveIntensity ?? 0,
    transparent: options.transparent || false,
    opacity: options.opacity ?? 1,
    side: options.side || THREE.FrontSide,
  });
}

function rounded(width, height, depth, radius = 0.06) {
  return new RoundedBoxGeometry(width, height, depth, 3, radius);
}

export class GraphScene {
  constructor(container, { onStateSelect, translate = (key) => key, theme = 'dark' } = {}) {
    this.container = container;
    this.onStateSelect = onStateSelect;
    this.translate = translate;
    this.theme = theme;
    this.c = setSceneTheme(theme);
    this.nodes = {};
    this.edges = [];
    this.layout = new Map();
    this.config = null;
    this.machine = null;
    this.lastAction = null;
    this.selectedState = null;
    this.hoveredState = null;
    this.transitionAt = 0;
    this.tapeSignature = '';
    this.hasTape = false;
    this.headTargetX = 0;
    this.tapeZ = 3.0;
    this.compact = null;
    this.robotAnimation = null;
    this.resultAnimation = null;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.elapsed = 0;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(this.c.fog, 19, 40);
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = theme === 'light' ? 1.0 : 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.setAttribute('role', 'img');
    this.renderer.domElement.setAttribute('aria-label', this.translate('aria.sceneStart'));
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.enablePan = false;
    this.controls.minDistance = 5;
    this.controls.maxDistance = 30;
    this.controls.minPolarAngle = 0.42;
    this.controls.maxPolarAngle = 1.37;
    this.controls.autoRotateSpeed = 0.55;

    this.worldRoot = new THREE.Group();
    this.scene.add(this.worldRoot);
    this.createEnvironment();

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.pointerDown = null;
    this.bindPointerEvents();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();

    this.clock = new THREE.Clock();
    this.animate = this.animate.bind(this);
    this.animate();
  }

  createEnvironment() {
    const light = this.theme === 'light';
    this.hemisphereLight = new THREE.HemisphereLight(light ? 0xffffff : 0xdffff2, light ? 0x9aab9f : 0x111820, light ? 2.4 : 2.0);
    this.scene.add(this.hemisphereLight);
    const key = new THREE.DirectionalLight(light ? 0xffffff : 0xfff4df, light ? 2.2 : 3.1);
    this.keyLight = key;
    key.position.set(-5, 10, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -10;
    key.shadow.camera.right = 10;
    key.shadow.camera.top = 9;
    key.shadow.camera.bottom = -9;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 30;
    key.shadow.bias = -0.0004;
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(light ? 0xd9c8f0 : 0xa99be8, light ? 0.65 : 1.5);
    this.rimLight = rim;
    rim.position.set(6, 4, -6);
    this.scene.add(rim);
    const fill = new THREE.PointLight(light ? 0xffffff : 0x73d7ba, light ? 12 : 32, 24);
    this.fillLight = fill;
    fill.position.set(2, 4, 7);
    this.scene.add(fill);

    const base = new THREE.Mesh(
      rounded(15.2, 0.35, 8.6, 0.2),
      standard(this.c.sceneBase, { roughness: 0.5, metalness: 0.35 }),
    );
    this.environmentBase = base;
    base.position.set(0, -0.43, 1.0);
    base.receiveShadow = true;
    this.scene.add(base);

    const grid = new THREE.GridHelper(30, 30, light ? 0x789184 : 0x35534c, light ? 0xa8b9ae : 0x263b3e);
    this.environmentGrid = grid;
    grid.position.set(0, -0.245, 1);
    grid.material.transparent = true;
    grid.material.opacity = light ? 0.28 : 0.17;
    grid.material.depthWrite = false;
    this.scene.add(grid);

    const positions = [];
    for (let index = 0; index < 70; index += 1) {
      positions.push(Math.sin(index * 91.17) * 12, 1 + (index % 9) * 0.55, Math.cos(index * 47.31) * 8);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const particles = new THREE.Points(geometry, new THREE.PointsMaterial({
      color: light ? 0x789184 : 0x8bc7b2, size: 0.025, transparent: true, opacity: light ? 0.18 : 0.35, depthWrite: false,
    }));
    this.environmentParticles = particles;
    this.scene.add(particles);
  }

  setTheme(theme) {
    this.theme = theme === 'light' ? 'light' : 'dark';
    this.c = setSceneTheme(this.theme);
    const light = this.theme === 'light';
    this.scene.fog.color.set(this.c.fog);
    this.renderer.toneMappingExposure = light ? 1.0 : 1.12;
    this.environmentBase.material.color.set(this.c.sceneBase);
    this.environmentGrid.material.opacity = light ? 0.28 : 0.17;
    this.environmentParticles.material.color.set(light ? 0x789184 : 0x8bc7b2);
    this.environmentParticles.material.opacity = light ? 0.18 : 0.35;
    this.hemisphereLight.color.set(light ? 0xffffff : 0xdffff2);
    this.hemisphereLight.groundColor.set(light ? 0x9aab9f : 0x111820);
    this.hemisphereLight.intensity = light ? 2.4 : 2.0;
    this.keyLight.color.set(light ? 0xffffff : 0xfff4df);
    this.keyLight.intensity = light ? 2.2 : 3.1;
    this.rimLight.color.set(light ? 0xd9c8f0 : 0xa99be8);
    this.rimLight.intensity = light ? 0.65 : 1.5;
    this.fillLight.color.set(light ? 0xffffff : 0x73d7ba);
    this.fillLight.intensity = light ? 12 : 32;
    const machine = this.machine;
    const selected = this.selectedState;
    if (this.config) {
      this.build(this.config);
      this.selectedState = selected;
      this.setMachine(machine);
      this.setSelected(selected);
    }
  }

  bindPointerEvents() {
    const element = this.renderer.domElement;
    element.addEventListener('pointerdown', (event) => {
      this.pointerDown = { x: event.clientX, y: event.clientY };
    });
    element.addEventListener('pointermove', (event) => {
      const hit = this.pickState(event);
      const next = hit?.stateId || null;
      if (next !== this.hoveredState) {
        this.hoveredState = next;
        this.updateNodes();
      }
      element.style.cursor = hit ? 'pointer' : '';
    });
    element.addEventListener('pointerleave', () => {
      this.hoveredState = null;
      this.updateNodes();
      element.style.cursor = '';
    });
    element.addEventListener('pointerup', (event) => {
      if (!this.pointerDown) return;
      const distance = Math.hypot(event.clientX - this.pointerDown.x, event.clientY - this.pointerDown.y);
      this.pointerDown = null;
      if (distance > 6) return;
      const hit = this.pickState(event);
      if (hit) this.onStateSelect?.(hit.stateId);
    });
  }

  pickState(event) {
    const targets = Object.values(this.nodes).map((node) => node.hit);
    if (!targets.length) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hit = this.raycaster.intersectObjects(targets, false)[0];
    return hit?.object.userData.stateId ? { stateId: hit.object.userData.stateId } : null;
  }

  clearWorld() {
    [...this.worldRoot.children].forEach((child) => {
      disposeObject(child);
      this.worldRoot.remove(child);
    });
    this.nodes = {};
    this.edges = [];
    this.layout.clear();
    this.robot = null;
    this.head = null;
    this.tileRoot = null;
    this.resultBadges = null;
    this.confetti = null;
    this.robotAnimation = null;
    this.resultAnimation = null;
  }

  build(config) {
    this.c = setSceneTheme(this.theme);
    this.clearWorld();
    this.config = config;
    this.machine = null;
    this.lastAction = null;
    this.selectedState = null;
    this.hoveredState = null;
    this.tapeSignature = '';
    this.hasTape = false;

    this.compact = this.container.clientWidth < 560;
    this.tapeZ = this.compact ? 4.0 : 3.0;
    const xs = config.states.map((state) => state.x);
    const ys = config.states.map((state) => state.y);
    const centerX = (Math.min(...xs) + Math.max(...xs)) / 2;
    const centerY = (Math.min(...ys) + Math.max(...ys)) / 2;
    const xScale = this.compact ? 0.45 : 1;
    const zScale = this.compact ? 2.0 : 1.35;
    const flat = ys.every((y) => y === ys[0]);
    config.states.forEach((state, index) => {
      const flatOffset = this.compact && flat ? (index - (config.states.length - 1) / 2) * 2.0 : 0;
      this.layout.set(state.id, {
        x: (state.x - centerX) * xScale,
        z: -(state.y - centerY) * zScale - flatOffset,
      });
    });

    this.graphRoot = new THREE.Group();
    this.tapeRoot = new THREE.Group();
    this.worldRoot.add(this.graphRoot, this.tapeRoot);
    config.states.forEach((state, index) => this.addPlatform(state, index));
    const byId = Object.fromEntries(config.states.map((state) => [state.id, state]));
    config.edges.forEach((edge) => this.addEdge(edge, byId));

    this.tileRoot = new THREE.Group();
    this.tapeRoot.add(this.tileRoot);
    this.createRail();

    this.robot = createRobot();
    this.robot.scale.setScalar(this.compact ? 0.68 : 0.82);
    this.graphRoot.add(this.robot);
    this.robotTarget = new THREE.Vector3();
    this.head = createHead(config.kind);
    this.head.scale.setScalar(this.compact ? 0.82 : 1);
    this.head.position.z = this.tapeZ;
    this.tapeRoot.add(this.head);
    this.setHeadArrow(config.kind === 'tm' ? '↔' : '→');

    this.activeLight = new THREE.PointLight(COLORS.mint, 0, 5.5);
    this.worldRoot.add(this.activeLight);
    this.resultBadges = {
      accepted: makeBadge(true),
      rejected: makeBadge(false),
    };
    this.worldRoot.add(this.resultBadges.accepted, this.resultBadges.rejected);
    this.createConfetti();
    this.resetCamera();
  }

  addPlatform(state, index) {
    const small = this.compact;
    const position = this.layout.get(state.id);
    const group = new THREE.Group();
    group.position.set(position.x, 0, position.z);
    this.graphRoot.add(group);

    const baseMaterial = standard(state.accept ? this.c.nodeAccept : this.c.node, {
      emissive: state.accept ? this.c.nodeAcceptEmissive : this.c.nodeEmissive, emissiveIntensity: 0.45,
    });
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(small ? 0.68 : 0.78, small ? 0.76 : 0.88, small ? 0.24 : 0.28, 48),
      baseMaterial,
    );
    base.position.y = -0.06;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const topMaterial = standard(state.accept ? this.c.nodeTopAccept : this.c.nodeTop, { roughness: 0.42 });
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(small ? 0.6 : 0.69, small ? 0.6 : 0.69, 0.08, 48), topMaterial);
    hit.position.y = 0.1;
    hit.receiveShadow = true;
    hit.userData.stateId = state.id;
    group.add(hit);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(small ? 0.67 : 0.77, 0.028, 8, 64),
      new THREE.MeshBasicMaterial({ color: state.accept ? this.c.mint : this.c.nodeRing, transparent: true, opacity: state.accept ? 0.9 : 0.55 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.16;
    group.add(ring);

    const selectionRing = new THREE.Mesh(
      new THREE.TorusGeometry(small ? 0.86 : 0.98, 0.022, 8, 64),
      new THREE.MeshBasicMaterial({ color: COLORS.mint, transparent: true, opacity: 0 }),
    );
    selectionRing.rotation.x = Math.PI / 2;
    selectionRing.position.y = 0.04;
    group.add(selectionRing);

    const side = index % 2 === 0 ? -1 : 1;
    const signX = small ? 0.64 : 0.82;
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.035, small ? 1.1 : 1.25, 10),
      standard(this.c.nodeRing, { metalness: 0.65 }),
    );
    post.position.set(side * (small ? 0.62 : 0.8), small ? 0.58 : 0.65, -0.18);
    group.add(post);
    const icon = makeLabel(state.icon || state.label, {
      mono: true, background: true, height: small ? 0.46 : 0.54, renderOrder: 22,
      color: state.accept ? COLORS.mint : COLORS.label,
      borderColor: state.accept ? this.c.mint : this.c.nodeRing,
    });
    icon.position.set(side * signX, small ? 1.3 : 1.48, -0.18);
    group.add(icon);
    let textLabel = null;
    if (state.icon && state.icon !== state.label) {
      textLabel = makeLabel(state.label, { small: true, height: small ? 0.28 : 0.32, color: this.c.labelMuted, renderOrder: 21 });
      textLabel.position.set(side * signX, small ? 0.94 : 1.02, -0.12);
      group.add(textLabel);
    }

    if (state.accept) {
      const flagX = small ? 0.52 : 0.63;
      const flagPost = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, small ? 1.35 : 1.55, 10),
        standard(this.c.nodeRing, { metalness: 0.6 }),
      );
      flagPost.position.set(-side * flagX, small ? 0.72 : 0.82, -0.28);
      group.add(flagPost);
      const flag = makeLabel('✓', {
        small: true, height: small ? 0.36 : 0.42, color: this.theme === 'light' ? '#ffffff' : '#10221b', background: true, renderOrder: 23,
        backgroundColor: COLORS.mint, borderColor: COLORS.mint,
      });
      flag.position.set(-side * flagX, small ? 1.5 : 1.72, -0.28);
      group.add(flag);
    }

    if (state.start) {
      const arrow = new THREE.Mesh(
        new THREE.ConeGeometry(small ? 0.12 : 0.14, small ? 0.3 : 0.36, 16),
        new THREE.MeshBasicMaterial({ color: COLORS.mint }),
      );
      arrow.rotation.z = -Math.PI / 2;
      arrow.position.set(small ? -0.98 : -1.18, 0.18, 0.25);
      group.add(arrow);
      const shaft = new THREE.Mesh(
        rounded(small ? 0.38 : 0.52, 0.045, 0.07, 0.02),
        new THREE.MeshBasicMaterial({ color: COLORS.mint }),
      );
      shaft.position.set(small ? -1.25 : -1.52, 0.17, 0.25);
      group.add(shaft);
    }

    this.nodes[state.id] = {
      group, hit, baseMaterial, topMaterial, ring, selectionRing, state, icon, textLabel,
      position: new THREE.Vector3(position.x, 0.16, position.z), targetScale: 1,
    };
  }

  addEdge(edge, byId) {
    const from = this.layout.get(edge.from);
    const to = this.layout.get(edge.to);
    const a = new THREE.Vector3(from.x, 0.2, from.z);
    const b = new THREE.Vector3(to.x, 0.2, to.z);
    const small = this.compact;
    let curve;
    let labelPosition;

    if (edge.loop) {
      const side = edge.loop > 0 ? -1 : 1;
      const start = a.clone().add(new THREE.Vector3(small ? -0.28 : -0.34, 0, (small ? 0.22 : 0.28) * side));
      const end = a.clone().add(new THREE.Vector3(small ? 0.28 : 0.34, 0, (small ? 0.22 : 0.28) * side));
      const control1 = a.clone().add(new THREE.Vector3(small ? -0.95 : -1.3, 0, (small ? 1.0 : 1.35) * side));
      const control2 = a.clone().add(new THREE.Vector3(small ? 0.95 : 1.3, 0, (small ? 1.0 : 1.35) * side));
      curve = new THREE.CubicBezierCurve3(start, control1, control2, end);
      labelPosition = a.clone().add(new THREE.Vector3(0, small ? 1.35 : 0.58, (small ? 1.05 : 1.35) * side));
    } else {
      const direction = b.clone().sub(a).normalize();
      const start = a.clone().addScaledVector(direction, small ? 0.68 : 0.82);
      const end = b.clone().addScaledVector(direction, small ? -0.7 : -0.84);
      const normal = new THREE.Vector3(-direction.z, 0, direction.x);
      const middle = start.clone().add(end).multiplyScalar(0.5).addScaledVector(normal, (edge.curve || 0) * (small ? 1.0 : 1.25));
      curve = new THREE.QuadraticBezierCurve3(start, middle, end);
      labelPosition = curve.getPoint(0.5);
      labelPosition.y = small ? 0.9 : 0.58;
    }

    if (edge.labelOffset) {
      labelPosition.x += edge.labelOffset[0] * (small ? 0.7 : 1);
      labelPosition.z += edge.labelOffset[1] * (small ? 0.7 : 1);
    }

    const lineMaterial = standard(COLORS.edge, { emissive: '#000000', roughness: 0.3, metalness: 0.5 });
    const line = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, small ? 0.035 : 0.045, 8, false), lineMaterial);
    line.castShadow = true;
    this.graphRoot.add(line);
    const glow = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 48, small ? 0.075 : 0.095, 8, false),
      new THREE.MeshBasicMaterial({
        color: COLORS.mint, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }),
    );
    this.graphRoot.add(glow);

    const tangent = curve.getTangent(1).normalize();
    const arrow = new THREE.Mesh(
      new THREE.ConeGeometry(small ? 0.09 : 0.11, small ? 0.25 : 0.3, 16),
      new THREE.MeshBasicMaterial({ color: this.c.edgeArrow }),
    );
    arrow.position.copy(curve.getPoint(1));
    arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
    this.graphRoot.add(arrow);

    const label = makeLabel(edge.label.replace(/\s/g, ''), {
      small: true, mono: true, background: true, height: this.compact ? 0.42 : 0.48, renderOrder: 12,
      color: this.c.label, borderColor: this.c.labelBorder,
    });
    label.position.copy(labelPosition);
    this.graphRoot.add(label);
    this.edges.push({ edge, curve, line, lineMaterial, glow, arrow, label, hot: false });
  }

  createRail() {
    const isTm = this.config.kind === 'tm';
    const small = this.compact;
    const railLength = small ? 5.8 : 11.6;
    const half = railLength / 2;
    const railMaterial = standard(this.c.rail, { roughness: 0.42, metalness: 0.55 });
    const base = new THREE.Mesh(rounded(railLength, 0.18, small ? 1.1 : 1.38, 0.08), railMaterial);
    base.position.set(0, -0.09, this.tapeZ);
    base.receiveShadow = true;
    this.tapeRoot.add(base);

    const gauge = small ? 0.46 : 0.58;
    [-gauge, gauge].forEach((offset) => {
      const rail = new THREE.Mesh(rounded(railLength - 0.3, 0.09, 0.08, 0.025), standard(this.c.nodeRing, { metalness: 0.75 }));
      rail.position.set(0, 0.04, this.tapeZ + offset);
      this.tapeRoot.add(rail);
    });
    const sleepers = Math.floor(railLength);
    for (let index = -sleepers / 2; index <= sleepers / 2; index += 1) {
      const sleeper = new THREE.Mesh(rounded(0.12, 0.07, small ? 0.98 : 1.22, 0.02), standard(this.c.sleeper, { metalness: 0.5 }));
      sleeper.position.set(index, -0.01, this.tapeZ);
      this.tapeRoot.add(sleeper);
    }

    const directions = isTm ? [-1, 1] : [1];
    directions.forEach((direction) => {
      const arrow = new THREE.Mesh(
        new THREE.ConeGeometry(small ? 0.13 : 0.16, small ? 0.32 : 0.4, 16),
        new THREE.MeshBasicMaterial({ color: isTm ? COLORS.gold : COLORS.mint }),
      );
      arrow.rotation.z = direction > 0 ? -Math.PI / 2 : Math.PI / 2;
      arrow.position.set(direction * (half + 0.15), 0.18, this.tapeZ);
      this.tapeRoot.add(arrow);
    });
    [-1, 1].forEach((side) => {
      const ellipsis = makeLabel('…', { small: true, height: 0.35, color: this.c.tileMuted, renderOrder: 8 });
      ellipsis.position.set(side * (half - 0.35), 0.65, this.tapeZ);
      this.tapeRoot.add(ellipsis);
    });
  }

  clearTiles() {
    if (!this.tileRoot) return;
    [...this.tileRoot.children].forEach((child) => {
      disposeObject(child);
      this.tileRoot.remove(child);
    });
    this.writtenTile = null;
    this.readTile = null;
  }

  rebuildTape(machine) {
    if (!this.tileRoot || !this.head) return;
    if (!machine) {
      this.clearTiles();
      this.head.visible = false;
      if (this.robot) this.robot.visible = false;
      this.tapeSignature = '';
      this.hasTape = false;
      delete this.container.dataset.visibleTape;
      delete this.container.dataset.tapeStart;
      return;
    }

    const isTm = machine.config.kind === 'tm';
    const symbols = isTm ? machine.tape : (machine.input.length ? machine.input.split('') : ['ε']);
    const visibleCount = this.compact ? 5 : 9;
    const signature = [
      machine.config.id, machine.input, machine.steps, machine.index, machine.head,
      machine.status, isTm ? machine.tape.join('') : '', machine.lastAction?.type,
      machine.lastAction?.write, visibleCount,
    ].join('|');
    if (signature === this.tapeSignature) return;
    this.tapeSignature = signature;

    const headIndex = isTm ? machine.head : Math.min(machine.index, symbols.length - 1);
    const count = Math.min(visibleCount, symbols.length);
    const half = Math.floor(count / 2);
    const start = clamp(headIndex - half, 0, Math.max(0, symbols.length - count));
    const centerIndex = start + (count - 1) / 2;
    const spacing = this.compact ? 0.82 : 1.05;
    this.headTargetX = (headIndex - centerIndex) * spacing;
    if (!this.hasTape) this.head.position.x = this.headTargetX;

    this.clearTiles();
    const action = machine.lastAction;
    const done = ['accepted', 'rejected'].includes(machine.status);

    for (let index = start; index < start + count; index += 1) {
      const symbol = symbols[index] ?? '□';
      const current = isTm ? index === machine.head : index === machine.index && !done;
      const read = !isTm && index < machine.index;
      const written = isTm && action?.type === 'write' && index === action.headBefore;
      const group = new THREE.Group();
      group.position.set((index - centerIndex) * spacing, read ? -0.045 : 0, this.tapeZ);
      group.userData.baseY = group.position.y;
      this.tileRoot.add(group);

      let color = this.c.tile;
      let emissive = this.c.nodeEmissive;
      let opacity = 1;
      if (read) { color = this.c.tileRead; opacity = this.theme === 'light' ? 0.75 : 0.42; }
      if (current) { color = isTm ? this.c.tileCurrentTm : this.c.tileCurrent; emissive = this.theme === 'light' ? '#000000' : isTm ? '#8a6a17' : '#7c9b3d'; }
      if (written) { color = this.c.tileWritten; emissive = this.theme === 'light' ? '#000000' : '#8a9f45'; }
      if (symbol === '□' && !current && !written) color = this.c.tileBlank;

      const tileMaterial = standard(color, {
        emissive, emissiveIntensity: current || written ? 0.65 : 0.25,
        transparent: opacity < 1, opacity, roughness: 0.3, metalness: 0.28,
      });
      const tile = new THREE.Mesh(
        rounded(this.compact ? 0.72 : 0.88, this.compact ? 0.3 : 0.34, this.compact ? 0.72 : 0.88, 0.09),
        tileMaterial,
      );
      tile.position.y = this.compact ? 0.2 : 0.22;
      tile.castShadow = opacity === 1;
      tile.receiveShadow = true;
      group.add(tile);

      const symbolColor = current || written ? this.c.tileCurrentText : read ? this.c.tileReadText : symbol === '□' ? this.c.tileBlankText : this.c.tileText;
      const label = makeLabel(symbol, {
        mono: true, height: this.compact ? 0.4 : 0.47, color: symbolColor, opacity: read ? 0.45 : 1, renderOrder: 16,
      });
      label.position.set(0, this.compact ? 0.54 : 0.62, 0.16);
      group.add(label);

      if (current || written) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(this.compact ? 0.42 : 0.5, 0.025, 8, 48),
          new THREE.MeshBasicMaterial({ color: isTm ? COLORS.gold : COLORS.lime }),
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = this.compact ? 0.36 : 0.41;
        group.add(ring);
      }
      if (written) this.writtenTile = group;
      if (!isTm && action?.type === 'read' && index === machine.index - 1) this.readTile = group;
    }

    if (start > 0) {
      const left = makeLabel('…', { small: true, height: 0.35, color: COLORS.gold, renderOrder: 17 });
      left.position.set((-0.5 - (count - 1) / 2) * spacing, 0.55, this.tapeZ);
      this.tileRoot.add(left);
    }
    if (start + count < symbols.length) {
      const right = makeLabel('…', { small: true, height: 0.35, color: COLORS.gold, renderOrder: 17 });
      right.position.set((count - 0.5 - (count - 1) / 2) * spacing, 0.55, this.tapeZ);
      this.tileRoot.add(right);
    }

    this.container.dataset.visibleTape = symbols.slice(start, start + count).join(' ');
    this.container.dataset.tapeStart = String(start);
    this.head.visible = true;
    this.robot.visible = true;
    const arrow = done
      ? null
      : isTm
        ? ({ L: '←', R: '→', N: '■' }[action?.move] || '↔')
        : '→';
    this.setHeadArrow(arrow);
    this.hasTape = true;
  }

  setHeadArrow(symbol) {
    if (!this.head) return;
    Object.entries(this.head.userData.arrows).forEach(([key, sprite]) => {
      sprite.visible = key === symbol;
    });
  }

  updateNodes() {
    Object.entries(this.nodes).forEach(([id, node]) => {
      const active = this.machine?.state === id;
      const selected = this.selectedState === id;
      const hovered = this.hoveredState === id;
      node.targetScale = active ? 1.055 : selected || hovered ? 1.025 : 1;
      node.baseMaterial.color.set(active ? this.c.nodeActive : node.state.accept ? this.c.nodeAccept : this.c.node);
      node.baseMaterial.emissive.set(active ? this.c.nodeActiveEmissive : node.state.accept ? this.c.nodeAcceptEmissive : this.c.nodeEmissive);
      node.baseMaterial.emissiveIntensity = active ? 1.1 : 0.45;
      node.topMaterial.color.set(active ? this.c.nodeTopActive : hovered ? this.c.nodeHover : node.state.accept ? this.c.nodeTopAccept : this.c.nodeTop);
      node.ring.material.color.set(active ? this.c.lime : node.state.accept ? this.c.mint : this.c.nodeRing);
      node.ring.material.opacity = active || node.state.accept ? 1 : hovered ? 0.9 : 0.55;
      node.selectionRing.material.color.set(selected ? this.c.selection : this.c.mint);
      node.selectionRing.material.opacity = selected ? 0.85 : active ? 0.42 : 0;
      if (node.textLabel) node.textLabel.visible = !this.compact || active || selected || hovered;
    });

    const active = this.machine ? this.nodes[this.machine.state] : null;
    if (active) this.container.dataset.sceneMeaning = active.state.shortName || active.state.name;
    else delete this.container.dataset.sceneMeaning;
    if (this.activeLight && active) {
      this.activeLight.position.copy(active.position).add(new THREE.Vector3(0, 2.1, 0.4));
      this.activeLight.intensity = this.theme === 'light' ? 3 : 20;
    } else if (this.activeLight) this.activeLight.intensity = 0;
  }

  updateEdges() {
    const machine = this.machine;
    const lastAction = machine?.lastAction;
    const executed = lastAction && ['read', 'write'].includes(lastAction.type) ? lastAction : null;
    let action = executed;
    let preview = false;

    // До первого шага фиолетовая стрелка показывает, какое правило выбрано.
    if (!action && machine && !lastAction && !['accepted', 'rejected'].includes(machine.status)) {
      const isTm = machine.config.kind === 'tm';
      const symbol = isTm
        ? machine.tape[machine.head] ?? '□'
        : machine.input[machine.index] ?? null;
      const rule = symbol === null ? null : machine.config.transitions[machine.state]?.[symbol];
      if (rule) {
        action = { type: isTm ? 'write' : 'read', from: machine.state, to: rule.next, symbol };
        preview = true;
      }
    }

    this.edges.forEach((item) => {
      const hot = action
        && item.edge.from === action.from && item.edge.to === action.to
        && item.edge.symbols.includes(action.symbol);
      const color = hot ? (preview ? this.c.preview : this.c.mint) : COLORS.edge;
      item.hot = Boolean(hot);
      item.preview = Boolean(hot && preview);
      item.lineMaterial.color.set(color);
      item.lineMaterial.emissive.set(hot ? (preview ? this.c.preview : this.c.mint) : '#000000');
      item.lineMaterial.emissiveIntensity = hot ? (preview ? 0.7 : 1.1) : 0;
      item.glow.material.color.set(hot && preview ? this.c.previewGlow : this.c.mint);
      item.glow.material.opacity = hot ? (preview ? 0.14 : 0.2) : 0;
      item.arrow.material.color.set(hot ? (preview ? this.c.violet : this.c.lime) : this.c.edgeArrow);
      item.label.material.opacity = hot ? 1 : 0.72;
      item.label.visible = !this.compact || Boolean(hot);
      item.label.renderOrder = hot ? 18 : 12;
    });

    const hot = this.edges.find((item) => item.hot);
    if (hot) {
      this.container.dataset.sceneRule = `${hot.edge.from}>${hot.edge.to}:${hot.edge.symbols.join(',')}`;
      this.container.dataset.sceneRuleMode = hot.preview ? 'next' : 'done';
    } else {
      delete this.container.dataset.sceneRule;
      delete this.container.dataset.sceneRuleMode;
    }
  }

  updateRobot(machine, previous, actionChanged) {
    if (!this.robot || !machine) return;
    const active = this.nodes[machine.state];
    if (!active) return;
    this.robotTarget.copy(active.position);
    if (!previous || previous.config !== machine.config) {
      this.robot.position.copy(this.robotTarget);
      this.robotAnimation = null;
      return;
    }

    const action = machine.lastAction;
    if (actionChanged && action && ['read', 'write'].includes(action.type)) {
      const hot = this.edges.find((item) => item.hot);
      if (hot) {
        const reverse = previous.state === action.to && machine.state === action.from && action.from !== action.to;
        this.robotAnimation = {
          curve: hot.curve,
          reverse,
          start: performance.now(),
          duration: this.reducedMotion ? 1 : 850,
        };
      }
    }
  }

  createConfetti() {
    const count = 54;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = [new THREE.Color(COLORS.mint), new THREE.Color(COLORS.lime), new THREE.Color(COLORS.gold), new THREE.Color(this.c.selection)];
    for (let index = 0; index < count; index += 1) {
      const color = palette[index % palette.length];
      colors.set([color.r, color.g, color.b], index * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const material = new THREE.PointsMaterial({
      size: 0.11, vertexColors: true, transparent: true, opacity: 1,
      depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.confetti = new THREE.Points(geometry, material);
    this.confetti.visible = false;
    this.confetti.userData.velocities = Array.from({ length: count }, () => new THREE.Vector3());
    this.worldRoot.add(this.confetti);
  }

  burstConfetti(origin) {
    if (!this.confetti || this.reducedMotion) return;
    const positions = this.confetti.geometry.attributes.position;
    this.confetti.userData.velocities.forEach((velocity, index) => {
      positions.setXYZ(index, origin.x, origin.y, origin.z);
      velocity.set((Math.random() - 0.5) * 3.4, 1.4 + Math.random() * 2.8, (Math.random() - 0.5) * 2.4);
    });
    positions.needsUpdate = true;
    this.confetti.material.opacity = 1;
    this.confetti.visible = true;
    this.confetti.userData.startedAt = performance.now();
  }

  updateResult(machine, previous, actionChanged) {
    if (!this.resultBadges) return;
    const done = machine && ['accepted', 'rejected'].includes(machine.status);
    if (!done) {
      Object.values(this.resultBadges).forEach((badge) => { badge.visible = false; });
      if (this.confetti) this.confetti.visible = false;
      this.resultAnimation = null;
      return;
    }

    const badge = this.resultBadges[machine.status];
    const other = this.resultBadges[machine.status === 'accepted' ? 'rejected' : 'accepted'];
    other.visible = false;
    badge.visible = true;
    if (previous?.status === machine.status && !actionChanged) return;

    const active = this.nodes[machine.state];
    const x = machine.config.kind === 'tm' ? this.headTargetX : active?.position.x || 0;
    const z = machine.config.kind === 'tm' ? this.tapeZ : (active?.position.z || 0) + 0.25;
    badge.position.set(x, 2.75, z);
    badge.scale.setScalar(0.01);
    this.resultAnimation = { badge, start: performance.now(), baseY: 2.75 };
    if (machine.status === 'accepted') this.burstConfetti(badge.position);
  }

  updateAria(machine) {
    if (!machine) {
      this.renderer.domElement.setAttribute('aria-label', this.translate('aria.unavailable'));
      return;
    }
    const state = machine.config.states.find((item) => item.id === machine.state);
    const isTm = machine.config.kind === 'tm';
    const rawSymbol = isTm
      ? machine.tape[machine.head] ?? '□'
      : machine.input[machine.index] ?? null;
    const symbol = rawSymbol === null
      ? this.translate('symbol.end')
      : rawSymbol === '□' ? this.translate('symbol.blank') : quote(rawSymbol, document.documentElement.lang);
    const actor = this.translate(isTm ? 'actor.head' : 'actor.eye');
    const memoryLabel = this.translate(isTm ? 'aria.mode' : 'aria.memory');
    const result = machine.status === 'accepted'
      ? this.translate('aria.accepted')
      : machine.status === 'rejected' ? this.translate('aria.rejected') : '';
    this.renderer.domElement.setAttribute(
      'aria-label',
      `${machine.config.title}. ${actor} ${this.translate('aria.sees')} ${symbol}. ${memoryLabel}: ${quote(state?.name || machine.state, document.documentElement.lang)}. ${result} ${this.translate('aria.hint')}`,
    );
  }

  setMachine(machine) {
    const previous = this.machine;
    const previousAction = this.lastAction;
    const action = machine?.lastAction || null;
    const actionChanged = action !== previousAction;
    this.machine = machine;
    this.lastAction = action;
    if (actionChanged && action && ['read', 'write'].includes(action.type)) {
      this.transitionAt = performance.now();
    }

    this.updateNodes();
    this.updateEdges();
    this.rebuildTape(machine);
    this.updateRobot(machine, previous, actionChanged);
    this.updateResult(machine, previous, actionChanged);
    this.updateAria(machine);
  }

  setSelected(stateId) {
    this.selectedState = stateId;
    this.updateNodes();
  }

  setAutoRotate(enabled) {
    this.controls.autoRotate = enabled && !this.reducedMotion;
  }

  resetCamera() {
    if (!this.config) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const aspect = width / height;
    this.worldRoot.updateMatrixWorld(true);

    //Fit separate objects rather than one huge box: empty corners must not push the camera away.
    const boxes = [];
    const bounds = new THREE.Box3();
    [this.graphRoot, this.tapeRoot].forEach((root) => {
      root?.children.forEach((child) => {
        const box = new THREE.Box3().setFromObject(child);
        if (box.isEmpty()) return;
        boxes.push(box);
        bounds.union(box);
      });
    });
    if (!boxes.length) return;

    const target = bounds.getCenter(new THREE.Vector3());
    target.y = Math.max(0.3, target.y - 0.38);
    const direction = this.compact
      ? new THREE.Vector3(0, 1.5, 1).normalize()
      : new THREE.Vector3(0, 1.15, 1).normalize();
    const forward = direction.clone().negate();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, forward).normalize();
    const tangent = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
    let distance = 5;

    boxes.forEach((box) => {
      for (const x of [box.min.x, box.max.x]) {
        for (const y of [box.min.y, box.max.y]) {
          for (const z of [box.min.z, box.max.z]) {
            const point = new THREE.Vector3(x, y, z).sub(target);
            const towardCamera = point.dot(direction);
            const horizontal = Math.abs(point.dot(right));
            const vertical = Math.abs(point.dot(up));
            distance = Math.max(
              distance,
              towardCamera + horizontal / (0.88 * tangent * aspect) + 0.35,
              towardCamera + vertical / (0.8 * tangent) + 0.35,
            );
          }
        }
      }
    });

    distance = clamp(distance, 5, 30);
    this.controls.target.copy(target);
    this.camera.position.copy(target).addScaledVector(direction, distance);
    this.camera.lookAt(target);
    this.controls.update();
  }

  resize() {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const compact = width < 560;
    const breakpointChanged = this.config && compact !== this.compact;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.fov = compact ? 44 : 40;
    this.camera.updateProjectionMatrix();
    if (breakpointChanged) {
      const machine = this.machine;
      this.build(this.config);
      this.setMachine(machine);
      return;
    }
    if (this.machine) {
      this.tapeSignature = '';
      this.rebuildTape(this.machine);
    }
    if (this.config) this.resetCamera();
  }

  animate() {
    requestAnimationFrame(this.animate);
    const delta = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += delta;
    const time = this.elapsed;
    const now = performance.now();

    Object.values(this.nodes).forEach((node) => {
      const scale = lerp(node.group.scale.x, node.targetScale, this.reducedMotion ? 1 : 0.12);
      node.group.scale.setScalar(scale);
    });

    if (this.robot?.visible) {
      if (this.robotAnimation) {
        const raw = (now - this.robotAnimation.start) / this.robotAnimation.duration;
        const progress = clamp(raw, 0, 1);
        const t = ease(progress);
        const point = this.robotAnimation.curve.getPoint(this.robotAnimation.reverse ? 1 - t : t);
        this.robot.position.copy(point);
        this.robot.position.y += 0.12 + Math.sin(progress * Math.PI) * 0.42;
        this.robot.rotation.z = Math.sin(progress * Math.PI) * -0.13;
        if (raw >= 1) {
          this.robotAnimation = null;
          this.robot.rotation.z = 0;
        }
      } else if (this.robotTarget) {
        const bob = !this.reducedMotion && this.machine?.status !== 'rejected' ? Math.sin(time * 2.2) * 0.025 : 0;
        this.robot.position.x = lerp(this.robot.position.x, this.robotTarget.x, 0.16);
        this.robot.position.z = lerp(this.robot.position.z, this.robotTarget.z, 0.16);
        this.robot.position.y = lerp(this.robot.position.y, this.robotTarget.y + bob, 0.16);
      }
      if (this.robot.userData.memory) this.robot.userData.memory.rotation.y = time * 1.4;
      if (this.robot.userData.antennaTip && !this.reducedMotion) {
        this.robot.userData.antennaTip.scale.setScalar(1 + Math.sin(time * 3) * 0.12);
      }
    }

    if (this.head?.visible) {
      this.head.position.x = lerp(this.head.position.x, this.headTargetX, this.reducedMotion ? 1 : 0.14);
      this.head.userData.lensMaterial.emissiveIntensity = this.reducedMotion ? 1.4 : 1.35 + Math.sin(time * 4) * 0.25;
      const writing = this.machine?.lastAction?.type === 'write' && now - this.transitionAt < 700;
      this.head.userData.beam.material.opacity = writing ? 0.34 : this.reducedMotion ? 0.14 : 0.12 + Math.sin(time * 3) * 0.035;
    }

    if (this.writtenTile) {
      const progress = clamp((now - this.transitionAt) / 700, 0, 1);
      this.writtenTile.rotation.y = (1 - ease(progress)) * Math.PI;
      const scale = 1 + Math.sin(progress * Math.PI) * 0.18;
      this.writtenTile.scale.setScalar(scale);
      if (progress >= 1) {
        this.writtenTile.rotation.y = 0;
        this.writtenTile.scale.setScalar(1);
      }
    }
    if (this.readTile) {
      const progress = clamp((now - this.transitionAt) / 650, 0, 1);
      this.readTile.position.y = this.readTile.userData.baseY + Math.sin(progress * Math.PI) * 0.32;
      if (progress >= 1) this.readTile.position.y = this.readTile.userData.baseY;
    }

    if (this.resultAnimation) {
      const { badge, start, baseY } = this.resultAnimation;
      const t = clamp((now - start) / 550, 0, 1);
      const c1 = 1.70158;
      const c3 = c1 + 1;
      const scale = 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
      badge.scale.setScalar(Math.max(0.01, scale * 1.35));
      badge.position.y = baseY + Math.sin(t * Math.PI) * 0.25;
      if (t >= 1) this.resultAnimation = null;
    }

    if (this.confetti?.visible) {
      const elapsed = (now - this.confetti.userData.startedAt) / 1000;
      const positions = this.confetti.geometry.attributes.position;
      this.confetti.userData.velocities.forEach((velocity, index) => {
        velocity.y -= 2.6 * delta;
        positions.setXYZ(
          index,
          positions.getX(index) + velocity.x * delta,
          positions.getY(index) + velocity.y * delta,
          positions.getZ(index) + velocity.z * delta,
        );
      });
      positions.needsUpdate = true;
      this.confetti.material.opacity = Math.max(0, 1 - elapsed / 2.2);
      if (elapsed >= 2.2) this.confetti.visible = false;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
