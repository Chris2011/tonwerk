import * as THREE from 'three';

/** What Taktilo is doing. */
export type Pose = 'idle' | 'listening' | 'talking' | 'pointing' | 'cheering' | 'thinking';
export const POSES: readonly Pose[] = ['idle', 'listening', 'talking', 'pointing', 'cheering', 'thinking'];

/** Where a pose wants the joints and the face: arm angles (radians, 0 = hanging), lean, bounce, eyes, mouth. */
interface Target {
  armLeft: number;
  armRight: number;
  /** Reaching forward (radians around x), e.g. a hand at the chin. */
  armRightForward: number;
  lean: number;
  bounce: number;
  /** How fast the bounce goes (cycles a second). */
  pace: number;
  /** 1 open, 0.3 squinting with joy. */
  eyes: number;
  /** Where the pupils look: x, y (−1 … 1). */
  look: [number, number];
  /** The mouth: smile, or speaking (opening and closing). */
  talking: boolean;
  /** A mouth open in joy (0 closed … 1 wide). */
  grin?: number;
  flagSway: number;
}

const TARGETS: Record<Pose, Target> = {
  idle: {
    armLeft: -0.35,
    armRight: 0.35,
    armRightForward: 0,
    lean: 0,
    bounce: 0.04,
    pace: 0.5,
    eyes: 1,
    look: [0, 0],
    talking: false,
    flagSway: 0.12,
  },
  listening: {
    armLeft: -0.25,
    armRight: 0.25,
    armRightForward: 0,
    lean: 0.14,
    bounce: 0.02,
    pace: 0.4,
    eyes: 1,
    look: [-0.4, 0.2],
    talking: false,
    flagSway: 0.06,
  },
  talking: {
    armLeft: -1.3,
    armRight: 0.45,
    armRightForward: 0,
    lean: -0.05,
    bounce: 0.05,
    pace: 1.2,
    eyes: 1,
    look: [0, 0],
    talking: true,
    flagSway: 0.2,
  },
  // the right arm points up and out, at the control a coach mark shows
  pointing: {
    armLeft: -0.35,
    armRight: 2.2,
    armRightForward: 0,
    lean: -0.08,
    bounce: 0.02,
    pace: 0.5,
    eyes: 1,
    look: [0.7, 0.4],
    talking: false,
    flagSway: 0.1,
  },
  cheering: {
    armLeft: -2.6,
    armRight: 2.6,
    armRightForward: 0,
    lean: 0,
    bounce: 0.25,
    pace: 2,
    eyes: 0.3,
    look: [0, 0],
    talking: false,
    grin: 0.8,
    flagSway: 0.35,
  },
  thinking: {
    armLeft: -0.3,
    armRight: 2.75,
    armRightForward: 1.25,
    lean: 0.1,
    bounce: 0.02,
    pace: 0.3,
    eyes: 1,
    look: [0.3, 0.8],
    talking: false,
    flagSway: 0.05,
  },
};

const AMBER = 0xf5a524;
const BROWN = 0xb45f00;
const INK = 0x241c12;
const CHEEK = 0xf07c5a;
/** Seconds between blinks, and how long one lasts. */
const BLINK_EVERY = 4;
const BLINK_FOR = 0.12;
/** After a word this long the mouth follows the words, not its own flapping. */
const WORD_FOR = 0.8;

/**
 * Taktilo, Tonwerk's guide: an eighth note come alive (MASTERPLAN 7.13) – the note head is its body (tilted, with
 * eyes, cheeks and a mouth), the stem and the flag stand up from it (the flag sways), and it has small arms and feet.
 * Built from simple shapes in code, an original design without any model file; toon shading with a dark outline,
 * like the drawn concept (docs/design/mascot-concept.svg). `setPose` changes what it does; `update` eases every joint
 * towards the pose, so poses blend instead of jumping.
 */
export function createTaktilo() {
  const disposables: { dispose(): void }[] = [];
  const material = <M extends THREE.Material>(m: M) => (disposables.push(m), m);
  const geometry = <G extends THREE.BufferGeometry>(g: G) => (disposables.push(g), g);
  const toon = (color: number) => material(new THREE.MeshToonMaterial({ color }));
  const flat = (color: number, opacity = 1) =>
    material(new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, side: THREE.DoubleSide }));
  const outline = material(new THREE.MeshBasicMaterial({ color: BROWN, side: THREE.BackSide }));
  /** A mesh with a dark outline: the same shape a little bigger, drawn from behind. */
  function outlined(shape: THREE.BufferGeometry, color: number, thickness = 1.06): THREE.Group {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(shape, toon(color)));
    const rim = new THREE.Mesh(shape, outline);
    rim.scale.setScalar(thickness);
    group.add(rim);
    return group;
  }

  const object = new THREE.Group();
  object.name = 'Taktilo';
  const figure = new THREE.Group();
  object.add(figure);

  // the note head: the body, tilted like a printed note head
  const body = new THREE.Group();
  body.position.set(0, 1.05, 0);
  body.rotation.z = -0.3;
  const head = outlined(geometry(new THREE.SphereGeometry(1, 48, 32)), AMBER, 1.04);
  head.scale.set(1.25, 0.95, 0.9);
  body.add(head);
  figure.add(body);

  // the face sits on the front of the head and tilts with it
  const face = new THREE.Group();
  face.position.set(0, 0.05, 0.82);
  body.add(face);
  const eyeWhite = geometry(new THREE.SphereGeometry(0.2, 24, 16));
  const pupilShape = geometry(new THREE.SphereGeometry(0.1, 16, 12));
  const glintShape = geometry(new THREE.SphereGeometry(0.035, 8, 6));
  const eyes = [-0.34, 0.3].map((x, i) => {
    const eye = new THREE.Group();
    eye.position.set(x, i === 0 ? 0.08 : 0.16, 0);
    const white = new THREE.Mesh(eyeWhite, flat(0xffffff));
    white.scale.set(0.85, 1, 0.45);
    const pupil = new THREE.Mesh(pupilShape, flat(INK));
    pupil.position.z = 0.07;
    const glint = new THREE.Mesh(glintShape, flat(0xffffff));
    glint.position.set(0.04, 0.05, 0.16);
    eye.add(white, pupil, glint);
    face.add(eye);
    return { eye, pupil };
  });
  const cheekShape = geometry(new THREE.CircleGeometry(0.11, 20));
  for (const [x, y] of [
    [-0.62, -0.18],
    [0.58, -0.08],
  ] as const) {
    const cheek = new THREE.Mesh(cheekShape, flat(CHEEK, 0.5));
    cheek.position.set(x, y, 0.02);
    cheek.scale.y = 0.65;
    face.add(cheek);
  }
  const smile = new THREE.Mesh(geometry(new THREE.TorusGeometry(0.17, 0.035, 8, 20, Math.PI)), flat(INK));
  smile.position.set(-0.02, -0.18, 0.07);
  smile.rotation.z = Math.PI;
  const mouth = new THREE.Mesh(geometry(new THREE.CircleGeometry(0.13, 24)), flat(INK));
  mouth.position.set(-0.02, -0.24, 0.1);
  smile.name = 'smile';
  mouth.name = 'mouth';
  face.add(smile, mouth);

  // stem and flag stand up from the head's right side
  const brown = toon(BROWN);
  const stem = new THREE.Mesh(geometry(new THREE.CylinderGeometry(0.075, 0.075, 1.95, 12)), brown);
  stem.position.set(0.98, 2.2, 0);
  figure.add(stem);
  const flagShape = new THREE.Shape();
  flagShape.moveTo(0, 0);
  flagShape.bezierCurveTo(0.55, -0.12, 0.82, -0.6, 0.62, -1.05);
  flagShape.bezierCurveTo(0.58, -0.72, 0.34, -0.52, 0, -0.48);
  const flag = new THREE.Mesh(geometry(new THREE.ExtrudeGeometry(flagShape, { depth: 0.1, bevelEnabled: false })), brown);
  flag.position.z = -0.05;
  const flagPivot = new THREE.Group();
  flagPivot.position.set(1.0, 3.15, 0);
  flagPivot.add(flag);
  figure.add(flagPivot);

  // arms hang from the shoulders; a pivot's z rotation swings an arm out (left negative, right positive)
  const armShape = geometry(new THREE.CapsuleGeometry(0.085, 0.6, 6, 12));
  const handShape = geometry(new THREE.SphereGeometry(0.13, 16, 12));
  const arms = [
    [-1.1, 0.95],
    [1.06, 0.82],
  ].map(([x, y]) => {
    // in front of the body's widest part, so the arms never vanish behind it
    const pivot = new THREE.Group();
    pivot.name = x! < 0 ? 'armLeft' : 'armRight';
    pivot.position.set(x!, y!, 0.42);
    const arm = new THREE.Mesh(armShape, brown);
    arm.position.y = -0.38;
    const hand = new THREE.Mesh(handShape, brown);
    hand.position.y = -0.76;
    pivot.add(arm, hand);
    figure.add(pivot);
    return pivot;
  });
  const footShape = geometry(new THREE.SphereGeometry(0.22, 20, 12));
  for (const x of [-0.42, 0.48]) {
    const foot = new THREE.Mesh(footShape, brown);
    foot.position.set(x, 0.08, 0.15);
    foot.scale.set(1.35, 0.5, 1.1);
    object.add(foot);
  }

  let pose: Pose = 'idle';
  const now = { ...TARGETS.idle, look: [0, 0] as [number, number], talking: 0, grin: 0 };
  let time = 0;
  /** When the voice began its last word (lip sync); none yet. */
  let lastWord = -Infinity;
  /** Eases every joint towards the pose; `seconds` since the last call. */
  function update(seconds: number): void {
    time += seconds;
    const target = TARGETS[pose];
    const ease = 1 - Math.exp(-seconds * 8);
    const toward = (from: number, to: number) => from + (to - from) * ease;
    for (const key of ['armLeft', 'armRight', 'armRightForward', 'lean', 'bounce', 'pace', 'eyes', 'flagSway'] as const) {
      now[key] = toward(now[key], target[key]);
    }
    now.look = [toward(now.look[0], target.look[0]), toward(now.look[1], target.look[1])];
    now.talking = toward(now.talking, target.talking ? 1 : 0);
    now.grin = toward(now.grin, target.grin ?? 0);

    const beat = Math.sin(time * Math.PI * 2 * now.pace);
    figure.position.y = Math.max(0, beat) * now.bounce + (1 + Math.sin(time * 1.6)) * 0.01;
    figure.rotation.z = now.lean;
    head.scale.y = 0.95 * (1 + Math.sin(time * 1.6) * 0.012);
    arms[0]!.rotation.z = now.armLeft + (pose === 'talking' ? Math.sin(time * 5) * 0.25 : 0);
    arms[1]!.rotation.z = now.armRight;
    arms[1]!.rotation.x = -now.armRightForward;
    flagPivot.rotation.z = Math.sin(time * 2.2) * now.flagSway;

    const blinking = time % BLINK_EVERY < BLINK_FOR;
    for (const { eye, pupil } of eyes) {
      eye.scale.y = blinking ? 0.1 : now.eyes;
      pupil.position.x = now.look[0] * 0.06;
      pupil.position.y = now.look[1] * 0.06;
    }
    // speaking: the mouth opens with each word and closes after it (lip sync), or flaps evenly without a voice;
    // cheering: it stays open; otherwise the smile shows
    const sinceWord = time - lastWord;
    const flap = sinceWord < WORD_FOR ? 0.2 + 0.8 * Math.exp(-sinceWord * 7) : 0.35 + 0.65 * Math.abs(Math.sin(time * 9));
    const open = Math.max(now.talking * flap, now.grin);
    mouth.visible = open > 0.15;
    mouth.scale.set(1 + now.grin * 0.7, Math.max(0.2, open) * (1 - now.grin * 0.35), 1);
    smile.visible = !mouth.visible;
  }
  update(0);

  return {
    object,
    get pose(): Pose {
      return pose;
    },
    setPose(next: Pose): void {
      pose = next;
    },
    update,
    /** The voice begins a word: the mouth opens wide, then closes (lip sync; with the talking pose). */
    word(): void {
      lastWord = time;
    },
    /** Frees the shapes and materials (the scene does not own them). */
    dispose(): void {
      disposables.splice(0).forEach((d) => d.dispose());
    },
  };
}
export type Taktilo = ReturnType<typeof createTaktilo>;
