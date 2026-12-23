import * as THREE from 'three';

export type CharacterRole =
  | 'jesus'
  | 'peter'
  | 'disciple'
  | 'mary'
  | 'woman'
  | 'martha'
  | 'bystander';

export type CharacterState = 'idle' | 'walk' | 'speak' | 'listen';

export interface ProceduralCharacter {
  group: THREE.Group;
  role: CharacterRole;
  name: string;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftForearmPivot: THREE.Group;
  rightForearmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  robeMesh: THREE.Mesh;
  cloakMesh?: THREE.Mesh;
  auraShell?: THREE.Mesh;
  haloRing?: THREE.Mesh;
  auraLight?: THREE.PointLight;
  state: CharacterState;
  phaseOffset: number;
  baseY: number;
  targetLookAt: THREE.Vector3 | null;
  speakIntensity: number;
}

interface CharacterPalette {
  robe: number;
  cloak: number;
  sash: number;
  skin: number;
  hair: number;
  headWrap: number;
  sandal: number;
  hasBeard: boolean;
  isFemale: boolean;
  hasHeadWrap: boolean;
  hasHalo: boolean;
  hasWaterJar?: boolean;
  hasStaff?: boolean;
  heightScale?: number;
}

const ROLE_PALETTES: Record<CharacterRole, CharacterPalette[]> = {
  jesus: [
    {
      robe: 0xf4ecda,
      cloak: 0x7b2d26,
      sash: 0xc29848,
      skin: 0xd4a47c,
      hair: 0x3b2619,
      headWrap: 0xf4ecda,
      sandal: 0x4b311d,
      hasBeard: true,
      isFemale: false,
      hasHeadWrap: false,
      hasHalo: true,
      heightScale: 1.04,
    },
  ],
  peter: [
    {
      robe: 0x4c5f6e,
      cloak: 0x8d6338,
      sash: 0x5c4128,
      skin: 0xc8956d,
      hair: 0x4f4740,
      headWrap: 0xd9cbb3,
      sandal: 0x3e2817,
      hasBeard: true,
      isFemale: false,
      hasHeadWrap: false,
      hasHalo: false,
      hasStaff: true,
      heightScale: 1.02,
    },
  ],
  disciple: [
    {
      robe: 0x627051,
      cloak: 0x9b7e54,
      sash: 0x4f3d28,
      skin: 0xcd9d75,
      hair: 0x2e2118,
      headWrap: 0xdfd3be,
      sandal: 0x452d1a,
      hasBeard: true,
      isFemale: false,
      hasHeadWrap: true,
      hasHalo: false,
      heightScale: 0.98,
    },
    {
      robe: 0x8f744c,
      cloak: 0x4c5c4a,
      sash: 0x6b4f31,
      skin: 0xc49068,
      hair: 0x3a2a1e,
      headWrap: 0xcab897,
      sandal: 0x422c1b,
      hasBeard: true,
      isFemale: false,
      hasHeadWrap: false,
      hasHalo: false,
      heightScale: 0.96,
    },
    {
      robe: 0x565a6e,
      cloak: 0xa1845e,
      sash: 0x4b3b2d,
      skin: 0xd6a67e,
      hair: 0x2a1d15,
      headWrap: 0xe3d8c5,
      sandal: 0x452d1a,
      hasBeard: true,
      isFemale: false,
      hasHeadWrap: true,
      hasHalo: false,
      heightScale: 1.0,
    },
  ],
  mary: [
    {
      robe: 0x4a6380,
      cloak: 0xe8dcc8,
      sash: 0xb68d45,
      skin: 0xd7a882,
      hair: 0x322117,
      headWrap: 0x415875,
      sandal: 0x4d3320,
      hasBeard: false,
      isFemale: true,
      hasHeadWrap: true,
      hasHalo: false,
      heightScale: 0.93,
    },
  ],
  woman: [
    {
      robe: 0x9c4e3d,
      cloak: 0x3c686a,
      sash: 0xc8a45c,
      skin: 0xcf9b72,
      hair: 0x281a12,
      headWrap: 0xdccaa8,
      sandal: 0x4a311e,
      hasBeard: false,
      isFemale: true,
      hasHeadWrap: true,
      hasHalo: false,
      hasWaterJar: true,
      heightScale: 0.92,
    },
  ],
  martha: [
    {
      robe: 0x6e4b5b,
      cloak: 0xd2be9e,
      sash: 0x9b7a44,
      skin: 0xd29f77,
      hair: 0x362419,
      headWrap: 0x876757,
      sandal: 0x48301d,
      hasBeard: false,
      isFemale: true,
      hasHeadWrap: true,
      hasHalo: false,
      heightScale: 0.93,
    },
  ],
  bystander: [
    {
      robe: 0x9f8b6c,
      cloak: 0x6d563f,
      sash: 0x523e2a,
      skin: 0xca966e,
      hair: 0x2f2117,
      headWrap: 0xe2d6be,
      sandal: 0x412c1c,
      hasBeard: true,
      isFemale: false,
      hasHeadWrap: true,
      hasHalo: false,
      heightScale: 0.97,
    },
    {
      robe: 0x7b634b,
      cloak: 0xbda786,
      sash: 0x7c5534,
      skin: 0xd5a57d,
      hair: 0x39271b,
      headWrap: 0xa68964,
      sandal: 0x46301f,
      hasBeard: false,
      isFemale: true,
      hasHeadWrap: true,
      hasHalo: false,
      heightScale: 0.91,
    },
  ],
};

function makeLinenTexture(baseHex: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const color = new THREE.Color(baseHex);
  const r = Math.round(color.r * 255);
  const g = Math.round(color.g * 255);
  const b = Math.round(color.b * 255);

  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, 128, 128);

  // Subtle woven linen warp/weft grain
  for (let y = 0; y < 128; y += 4) {
    const shade = y % 8 === 0 ? 12 : -10;
    ctx.fillStyle = `rgba(${shade > 0 ? 255 : 0},${shade > 0 ? 255 : 0},${shade > 0 ? 255 : 0},0.055)`;
    ctx.fillRect(0, y, 128, 2);
  }
  for (let x = 0; x < 128; x += 6) {
    ctx.fillStyle = 'rgba(0,0,0,0.035)';
    ctx.fillRect(x, 0, 1, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

const _tmpVec = new THREE.Vector3();

/**
 * Creates a detailed procedural biblical character built purely from Three.js
 * primitives, LatheGeometry robes, draped cloaks, articulated limbs, beards,
 * head coverings, and sandals. Pivoted flush at y = 0 (bottom of sandals).
 */
export function createProceduralCharacter(
  role: CharacterRole,
  name: string,
  variant = 0,
  initialState: CharacterState = 'idle'
): ProceduralCharacter {
  const palettes = ROLE_PALETTES[role];
  const p = palettes[variant % palettes.length];

  const group = new THREE.Group();
  group.name = `character_${name}`;

  const scale = p.heightScale ?? 1.0;

  // Materials (varied roughness for crisp contrast between fabric, skin, leather, gold)
  const robeMat = new THREE.MeshStandardMaterial({
    map: makeLinenTexture(p.robe),
    roughness: 0.88,
    metalness: 0.0,
  });
  const cloakMat = new THREE.MeshStandardMaterial({
    map: makeLinenTexture(p.cloak),
    roughness: 0.82,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const sashMat = new THREE.MeshStandardMaterial({
    color: p.sash,
    roughness: role === 'jesus' ? 0.38 : 0.72,
    metalness: role === 'jesus' ? 0.58 : 0.05,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: p.skin,
    roughness: 0.62,
    metalness: 0.0,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: p.hair,
    roughness: 0.92,
    metalness: 0.0,
  });
  const wrapMat = new THREE.MeshStandardMaterial({
    map: makeLinenTexture(p.headWrap),
    roughness: 0.86,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const sandalMat = new THREE.MeshStandardMaterial({
    color: p.sandal,
    roughness: 0.68,
    metalness: 0.05,
  });

  // Ground contact shadow disc (soft grounding)
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 64;
  shadowCanvas.height = 64;
  const sctx = shadowCanvas.getContext('2d')!;
  const sgrad = sctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  sgrad.addColorStop(0, 'rgba(30,20,10,0.42)');
  sgrad.addColorStop(1, 'rgba(30,20,10,0)');
  sctx.fillStyle = sgrad;
  sctx.fillRect(0, 0, 64, 64);
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.95),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.015;
  group.add(contactShadow);

  // Body container scaled by role height
  const bodyRoot = new THREE.Group();
  bodyRoot.scale.setScalar(scale);
  group.add(bodyRoot);

  // ── Articulated Legs + Sandals (bottom flush at y = 0) ────────────────────
  const buildLeg = (xOffset: number): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0.62, 0);

    // Calf / shin
    const calf = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.052, 0.56, 10),
      skinMat
    );
    calf.position.y = -0.3;
    calf.castShadow = true;
    legPivot.add(calf);

    // Sandal sole flush at bottom (y = -0.605, radius/half-height = 0.015 => -0.62 => world 0.0)
    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.03, 0.24),
      sandalMat
    );
    sole.position.set(0, -0.605, 0.05);
    sole.castShadow = true;
    legPivot.add(sole);

    // Foot arch
    const foot = new THREE.Mesh(
      new THREE.BoxGeometry(0.092, 0.048, 0.19),
      skinMat
    );
    foot.position.set(0, -0.575, 0.04);
    legPivot.add(foot);

    // Leather sandal straps
    const strap1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.104, 0.016, 0.025),
      sandalMat
    );
    strap1.position.set(0, -0.556, 0.085);
    legPivot.add(strap1);

    const strap2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.056, 0.02, 10),
      sandalMat
    );
    strap2.position.set(0, -0.525, 0.0);
    legPivot.add(strap2);

    return legPivot;
  };

  const leftLegPivot = buildLeg(-0.115);
  const rightLegPivot = buildLeg(0.115);
  bodyRoot.add(leftLegPivot, rightLegPivot);

  // ── Torso Pivot (breathing & lean) ────────────────────────────────────────
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.92, 0);
  bodyRoot.add(torsoPivot);

  // Sculpted flared biblical robe using LatheGeometry (hem hovers cleanly above sandals)
  const robePoints = [
    new THREE.Vector2(0.0, -0.78),
    new THREE.Vector2(0.32, -0.78),
    new THREE.Vector2(0.28, -0.52),
    new THREE.Vector2(0.22, -0.18),
    new THREE.Vector2(0.195, 0.08),
    new THREE.Vector2(0.235, 0.34),
    new THREE.Vector2(0.255, 0.48),
    new THREE.Vector2(0.14, 0.56),
    new THREE.Vector2(0.0, 0.56),
  ];
  const robeGeo = new THREE.LatheGeometry(robePoints, 18);
  const robeMesh = new THREE.Mesh(robeGeo, robeMat);
  robeMesh.castShadow = true;
  robeMesh.receiveShadow = true;
  torsoPivot.add(robeMesh);

  // Waist belt / sash
  const belt = new THREE.Mesh(
    new THREE.TorusGeometry(0.205, 0.032, 8, 20),
    sashMat
  );
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.06;
  belt.castShadow = true;
  torsoPivot.add(belt);

  // Hanging sash knot ends
  const sashTail = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.38, 0.02),
    sashMat
  );
  sashTail.position.set(0.06, -0.13, 0.215);
  sashTail.rotation.z = -0.06;
  torsoPivot.add(sashTail);

  // Draped diagonal cloak / mantle across left shoulder & flowing down back
  const cloakGroup = new THREE.Group();
  const mantleBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.255, 0.235, 0.22, 16, 1, true, Math.PI * 0.2, Math.PI * 1.6),
    cloakMat
  );
  mantleBand.position.set(0, 0.42, -0.01);
  mantleBand.rotation.z = 0.22;
  mantleBand.castShadow = true;
  cloakGroup.add(mantleBand);

  const drapeBack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.31, 1.08, 12, 1, true, Math.PI * 0.65, Math.PI * 0.7),
    cloakMat
  );
  drapeBack.position.set(-0.02, -0.04, -0.04);
  drapeBack.castShadow = true;
  cloakGroup.add(drapeBack);

  // Diagonal front sash-cloak for Jesus and noble silhouettes
  const diagSash = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.78, 0.04),
    cloakMat
  );
  diagSash.position.set(-0.04, 0.2, 0.21);
  diagSash.rotation.z = -0.52;
  diagSash.castShadow = true;
  cloakGroup.add(diagSash);

  // Gold trim hem on Jesus' mantle
  if (role === 'jesus') {
    const goldHem = new THREE.Mesh(
      new THREE.TorusGeometry(0.318, 0.014, 6, 22),
      sashMat
    );
    goldHem.rotation.x = Math.PI / 2;
    goldHem.position.y = -0.765;
    torsoPivot.add(goldHem);
  }

  torsoPivot.add(cloakGroup);

  // ── Articulated Arms (Upper + Forearm + Sleeve + Hand) ────────────────────
  const buildArm = (side: -1 | 1): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.265, 0.46, 0);

    // Rounded shoulder cap
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), robeMat);
    shoulder.add(cap);

    // Flared upper sleeve
    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.095, 0.3, 10),
      robeMat
    );
    sleeve.position.y = -0.15;
    sleeve.castShadow = true;
    shoulder.add(sleeve);

    // Elbow pivot for expressive teaching gestures
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.3, 0);
    shoulder.add(elbow);

    const forearmSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.056, 0.24, 10),
      skinMat
    );
    forearmSleeve.position.y = -0.12;
    forearmSleeve.castShadow = true;
    elbow.add(forearmSleeve);

    // Draped wrist cuff
    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.074, 0.068, 0.07, 10),
      role === 'jesus' ? cloakMat : robeMat
    );
    cuff.position.y = -0.02;
    elbow.add(cuff);

    // Hand
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), skinMat);
    hand.scale.set(0.85, 1.15, 0.65);
    hand.position.y = -0.26;
    hand.castShadow = true;
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  torsoPivot.add(leftArm.shoulder, rightArm.shoulder);

  // Optional Shepherd Staff (Peter)
  if (p.hasStaff) {
    const staff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.024, 1.72, 8),
      new THREE.MeshStandardMaterial({ color: 0x5c3e24, roughness: 0.9 })
    );
    staff.position.set(0.05, -0.12, 0.08);
    staff.rotation.x = 0.06;
    staff.castShadow = true;
    rightArm.elbow.add(staff);
  }

  // ── Head Group (neck, sculpted head, eyes, beard, hair/veil) ─────────────
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.56, 0);
  torsoPivot.add(headPivot);

  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.082, 0.12, 10),
    skinMat
  );
  neck.position.y = 0.04;
  headPivot.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), skinMat);
  head.scale.set(0.92, 1.08, 0.96);
  head.position.y = 0.21;
  head.castShadow = true;
  headPivot.add(head);

  // Nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.058, 6), skinMat);
  nose.rotation.x = Math.PI * 0.44;
  nose.position.set(0, 0.205, 0.142);
  headPivot.add(nose);

  // Subtle dark eyes
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1d140e, roughness: 0.35 });
  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), eyeMat);
  leftEye.position.set(-0.046, 0.23, 0.124);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.046;
  headPivot.add(leftEye, rightEye);

  // Hair cap / shoulder-length locks
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.152, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hairCap.scale.set(0.94, 1.06, 0.98);
  hairCap.position.y = 0.22;
  hairCap.castShadow = true;
  headPivot.add(hairCap);

  const hairBack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.145, 0.22, 12, 1, false, Math.PI * 0.55, Math.PI * 0.9),
    hairMat
  );
  hairBack.position.set(0, 0.13, -0.02);
  headPivot.add(hairBack);

  // Beard for male biblical figures
  if (p.hasBeard) {
    const beard = new THREE.Mesh(
      new THREE.SphereGeometry(0.118, 12, 10, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58),
      hairMat
    );
    beard.scale.set(0.84, 1.05, 0.72);
    beard.position.set(0, 0.155, 0.056);
    headPivot.add(beard);

    const chinTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.068, 0.095, 8),
      hairMat
    );
    chinTip.rotation.x = Math.PI + 0.18;
    chinTip.position.set(0, 0.085, 0.095);
    headPivot.add(chinTip);
  }

  // Head covering / keffiyeh / veil for disciples & women
  if (p.hasHeadWrap) {
    const wrapDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.162, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      wrapMat
    );
    wrapDome.scale.set(0.96, 1.05, 1.02);
    wrapDome.position.y = 0.23;
    wrapDome.castShadow = true;
    headPivot.add(wrapDome);

    const headband = new THREE.Mesh(
      new THREE.TorusGeometry(0.145, 0.017, 6, 18),
      sashMat
    );
    headband.rotation.x = Math.PI / 2 - 0.12;
    headband.position.y = 0.275;
    headPivot.add(headband);

    const veilBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.135, 0.22, p.isFemale ? 0.56 : 0.34, 10, 1, true, Math.PI * 0.5, Math.PI),
      wrapMat
    );
    veilBack.position.set(0, p.isFemale ? -0.02 : 0.08, -0.03);
    headPivot.add(veilBack);
  }

  // Optional water jar resting on shoulder (Samaritan Woman)
  if (p.hasWaterJar) {
    const jarPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.07, 0.0),
      new THREE.Vector2(0.13, 0.11),
      new THREE.Vector2(0.12, 0.24),
      new THREE.Vector2(0.055, 0.34),
      new THREE.Vector2(0.075, 0.39),
      new THREE.Vector2(0.058, 0.39),
    ];
    const jar = new THREE.Mesh(
      new THREE.LatheGeometry(jarPts, 14),
      new THREE.MeshStandardMaterial({ color: 0xb96844, roughness: 0.85, metalness: 0.02 })
    );
    jar.position.set(-0.22, 0.48, 0.12);
    jar.rotation.z = 0.18;
    jar.castShadow = true;
    torsoPivot.add(jar);
  }

  // ── Jesus Golden Aura & Speaking Halo (activated warmly during speech) ────
  let auraShell: THREE.Mesh | undefined;
  let haloRing: THREE.Mesh | undefined;
  let auraLight: THREE.PointLight | undefined;

  if (p.hasHalo) {
    auraShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 20, 16),
      new THREE.MeshBasicMaterial({
        color: 0xffd579,
        transparent: true,
        opacity: 0.05,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    auraShell.scale.set(0.85, 1.38, 0.85);
    auraShell.position.y = 1.02;
    bodyRoot.add(auraShell);

    haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.013, 8, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffe49c,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    haloRing.position.set(0, 0.25, -0.14);
    headPivot.add(haloRing);

    auraLight = new THREE.PointLight(0xffcb6b, 0.4, 7.5, 1.8);
    auraLight.position.set(0, 1.45, 0.55);
    bodyRoot.add(auraLight);
  }

  return {
    group,
    role,
    name,
    torsoPivot,
    headPivot,
    leftArmPivot: leftArm.shoulder,
    rightArmPivot: rightArm.shoulder,
    leftForearmPivot: leftArm.elbow,
    rightForearmPivot: rightArm.elbow,
    leftLegPivot,
    rightLegPivot,
    robeMesh,
    cloakMesh: cloakGroup.children[0] as THREE.Mesh | undefined,
    auraShell,
    haloRing,
    auraLight,
    state: initialState,
    phaseOffset: Math.random() * Math.PI * 2,
    baseY: 0,
    targetLookAt: null,
    speakIntensity: 0,
  };
}

/**
 * Updates state-driven character kinematics every frame with smooth exponential damping.
 */
export function updateCharacterAnimation(
  char: ProceduralCharacter,
  elapsed: number,
  delta: number,
  isJesusSpeakingNow: boolean
): void {
  const dt = Math.min(delta, 0.05);
  const t = elapsed + char.phaseOffset;

  // Determine effective state smoothly
  let state: CharacterState = char.state;
  if (char.role === 'jesus' && isJesusSpeakingNow && state !== 'walk') {
    state = 'speak';
  } else if (char.role !== 'jesus' && isJesusSpeakingNow && state === 'idle') {
    state = 'listen';
  }

  // Smooth aura intensity for Jesus speaking
  const targetAura = char.role === 'jesus' && isJesusSpeakingNow ? 1 : 0;
  char.speakIntensity = THREE.MathUtils.damp(char.speakIntensity, targetAura, 4.2, dt);

  if (char.auraShell && char.haloRing && char.auraLight) {
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3.8);
    const s = char.speakIntensity;
    const shellMat = char.auraShell.material as THREE.MeshBasicMaterial;
    shellMat.opacity = 0.03 + s * (0.14 + pulse * 0.06);
    const sc = 1 + s * (0.08 + pulse * 0.05);
    char.auraShell.scale.set(0.85 * sc, 1.38 * sc, 0.85 * sc);

    const haloMat = char.haloRing.material as THREE.MeshBasicMaterial;
    haloMat.opacity = 0.22 + s * (0.58 + pulse * 0.16);
    char.haloRing.scale.setScalar(1 + s * 0.12 + pulse * s * 0.04);

    char.auraLight.intensity = 0.25 + s * (2.6 + pulse * 0.9);
  }

  // Base targets
  let torsoRotX = 0;
  let torsoRotZ = 0;
  let torsoPosY = 0.92;
  let torsoScaleY = 1 + Math.sin(t * 1.9) * 0.012; // subtle chest breathing
  let headRotX = Math.sin(t * 1.1) * 0.03;
  let headRotY = Math.sin(t * 0.65) * 0.08;
  let lLegX = 0;
  let rLegX = 0;
  let lArmX = 0.08;
  let lArmZ = -0.14;
  let lForeX = -0.18;
  let rArmX = 0.08;
  let rArmZ = 0.14;
  let rForeX = -0.18;

  if (state === 'walk') {
    const freq = 6.8;
    const stride = Math.sin(t * freq);
    const bounce = Math.abs(Math.cos(t * freq)) * 0.048;
    torsoPosY = 0.92 + bounce;
    torsoRotX = 0.07;
    torsoRotZ = stride * 0.03;
    lLegX = stride * 0.56;
    rLegX = -stride * 0.56;
    lArmX = -stride * 0.42;
    rArmX = stride * 0.42;
    lForeX = -0.32 - Math.max(0, -stride) * 0.2;
    rForeX = -0.32 - Math.max(0, stride) * 0.2;
    lArmZ = -0.12;
    rArmZ = 0.12;
    headRotX = -0.04 + Math.sin(t * freq * 2) * 0.02;
    headRotY = Math.sin(t * 1.5) * 0.05;
  } else if (state === 'speak') {
    // Expressive teaching & blessing gestures
    const g1 = Math.sin(elapsed * 2.5);
    const g2 = Math.cos(elapsed * 1.7);
    torsoRotX = 0.04 + g2 * 0.025;
    torsoScaleY = 1 + Math.sin(t * 2.6) * 0.018;
    headRotX = 0.06 + Math.sin(elapsed * 3.1) * 0.055;
    headRotY = Math.sin(elapsed * 1.15) * 0.18;
    rArmX = -0.82 + g1 * 0.24;
    rArmZ = 0.34 + g2 * 0.16;
    rForeX = -0.58 + g1 * 0.28;
    lArmX = -0.45 - g2 * 0.22;
    lArmZ = -0.26 - g1 * 0.12;
    lForeX = -0.62 - g2 * 0.2;
  } else if (state === 'listen') {
    // Crowd / disciple reactions: gently nodding & facing Jesus
    headRotX = 0.04 + Math.max(0, Math.sin(t * 2.2)) * 0.09;
    torsoRotX = 0.03;
    lArmX = -0.24;
    lForeX = -0.52;
    rArmX = -0.22;
    rForeX = -0.48;
    lArmZ = -0.08;
    rArmZ = 0.08;

    if (char.targetLookAt) {
      _tmpVec.subVectors(char.targetLookAt, char.group.position);
      const desiredWorldYaw = Math.atan2(_tmpVec.x, _tmpVec.z);
      let relYaw = desiredWorldYaw - char.group.rotation.y;
      while (relYaw > Math.PI) relYaw -= Math.PI * 2;
      while (relYaw < -Math.PI) relYaw += Math.PI * 2;
      headRotY = THREE.MathUtils.clamp(relYaw, -0.75, 0.75);
      // Gently steer body partway toward speaker
      if (Math.abs(relYaw) > 0.35) {
        char.group.rotation.y = THREE.MathUtils.damp(
          char.group.rotation.y,
          desiredWorldYaw,
          2.2,
          dt
        );
      }
    }
  } else {
    // Gentle idle breath & micro sway
    torsoPosY = 0.92 + Math.sin(t * 1.9) * 0.008;
    lArmZ = -0.14 - Math.sin(t * 1.9) * 0.015;
    rArmZ = 0.14 + Math.sin(t * 1.9) * 0.015;
  }

  const dampRate = state === 'walk' ? 14 : 6.5;
  char.torsoPivot.position.y = THREE.MathUtils.damp(char.torsoPivot.position.y, torsoPosY, dampRate, dt);
  char.torsoPivot.rotation.x = THREE.MathUtils.damp(char.torsoPivot.rotation.x, torsoRotX, dampRate, dt);
  char.torsoPivot.rotation.z = THREE.MathUtils.damp(char.torsoPivot.rotation.z, torsoRotZ, dampRate, dt);
  char.torsoPivot.scale.y = THREE.MathUtils.damp(char.torsoPivot.scale.y, torsoScaleY, 8, dt);

  char.headPivot.rotation.x = THREE.MathUtils.damp(char.headPivot.rotation.x, headRotX, 7, dt);
  char.headPivot.rotation.y = THREE.MathUtils.damp(char.headPivot.rotation.y, headRotY, 6, dt);

  char.leftLegPivot.rotation.x = THREE.MathUtils.damp(char.leftLegPivot.rotation.x, lLegX, dampRate, dt);
  char.rightLegPivot.rotation.x = THREE.MathUtils.damp(char.rightLegPivot.rotation.x, rLegX, dampRate, dt);

  char.leftArmPivot.rotation.x = THREE.MathUtils.damp(char.leftArmPivot.rotation.x, lArmX, dampRate, dt);
  char.leftArmPivot.rotation.z = THREE.MathUtils.damp(char.leftArmPivot.rotation.z, lArmZ, dampRate, dt);
  char.leftForearmPivot.rotation.x = THREE.MathUtils.damp(char.leftForearmPivot.rotation.x, lForeX, dampRate, dt);

  char.rightArmPivot.rotation.x = THREE.MathUtils.damp(char.rightArmPivot.rotation.x, rArmX, dampRate, dt);
  char.rightArmPivot.rotation.z = THREE.MathUtils.damp(char.rightArmPivot.rotation.z, rArmZ, dampRate, dt);
  char.rightForearmPivot.rotation.x = THREE.MathUtils.damp(char.rightForearmPivot.rotation.x, rForeX, dampRate, dt);
}
