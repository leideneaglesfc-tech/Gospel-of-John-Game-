import * as THREE from 'three';
import { EnvType, JourneySceneData } from '../data/johnJourneyScenes';
import { PlayableSceneData } from '../chaptersData';
import {
  ProceduralCharacter,
  WhiteDoveRig,
  buildWhiteDove,
  createProceduralCharacter,
  updateWhiteDove,
} from '../CharacterBuilder';

export interface SceneRig {
  group: THREE.Group;
  jesus: ProceduralCharacter;
  npcs: ProceduralCharacter[];
  walkTargetMarker: THREE.Mesh;
  updateMiracle: (progress: number, elapsed: number) => void;
  updateEnvironment: (elapsed: number, delta: number) => void;
  dispose: () => void;
}

function makeCanvasTexture(
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  w = 256,
  h = 256,
  repeat = 1
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (repeat > 1) tex.repeat.set(repeat, repeat);
  return tex;
}

function createSkyDome(topHex: number, horizonHex: number): THREE.Mesh {
  const tex = makeCanvasTexture((ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    const top = new THREE.Color(topHex);
    const hor = new THREE.Color(horizonHex);
    grad.addColorStop(0.0, `#${top.getHexString()}`);
    grad.addColorStop(0.46, `#${top.clone().lerp(hor, 0.55).getHexString()}`);
    grad.addColorStop(0.62, `#${hor.getHexString()}`);
    grad.addColorStop(1.0, `#${hor.clone().multiplyScalar(0.75).getHexString()}`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }, 64, 256);

  return new THREE.Mesh(
    new THREE.SphereGeometry(110, 24, 16),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false })
  );
}

function makeSandstoneTex(base = '#d4b88c', grout = '#a98e68', repeat = 6): THREE.CanvasTexture {
  return makeCanvasTexture(
    (ctx, w, h) => {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);
      const rows = 4;
      const cols = 4;
      const rh = h / rows;
      const cw = w / cols;
      for (let r = 0; r < rows; r++) {
        const offset = r % 2 === 0 ? 0 : cw / 2;
        for (let c = -1; c <= cols; c++) {
          const shade = (Math.sin(r * 13.7 + c * 7.3) * 0.5 + 0.5) * 20 - 10;
          ctx.fillStyle = `rgba(${shade > 0 ? 255 : 60},${shade > 0 ? 245 : 40},${shade > 0 ? 220 : 20},${Math.abs(shade) / 140})`;
          ctx.fillRect(c * cw + offset + 3, r * rh + 3, cw - 6, rh - 6);
          ctx.strokeStyle = grout;
          ctx.lineWidth = 3;
          ctx.strokeRect(c * cw + offset, r * rh, cw, rh);
        }
      }
      for (let i = 0; i < 420; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(60,40,20,0.06)' : 'rgba(255,250,235,0.07)';
        ctx.fillRect((i * 73) % w, (i * 41) % h, 3, 2);
      }
    },
    256,
    256,
    repeat
  );
}

function makeGroundTex(primary: string, secondary: string, repeat = 16): THREE.CanvasTexture {
  return makeCanvasTexture(
    (ctx, w, h) => {
      ctx.fillStyle = primary;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        const x = (i * 59) % w;
        const y = (i * 97) % h;
        const rad = 2 + (i % 6);
        ctx.fillStyle = i % 3 === 0 ? secondary : 'rgba(255,246,220,0.07)';
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    256,
    256,
    repeat
  );
}

function makeWoodTex(): THREE.CanvasTexture {
  return makeCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#735133';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(35,20,8,0.16)' : 'rgba(210,175,130,0.08)';
      ctx.fillRect(0, y, w, 2);
    }
  }, 128, 128, 2);
}

function buildOliveTree(x: number, z: number, scale = 1): THREE.Group {
  const tree = new THREE.Group();
  tree.position.set(x, 0, z);

  const barkMat = new THREE.MeshStandardMaterial({ color: 0x5c4734, roughness: 0.94 });
  const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x5e6e48, roughness: 0.85 });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x6f7f58, roughness: 0.85 });

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18 * scale, 0.34 * scale, 2.1 * scale, 8),
    barkMat
  );
  trunk.position.y = 1.05 * scale;
  trunk.rotation.z = 0.08;
  trunk.castShadow = true;
  tree.add(trunk);

  const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * scale, 0.14 * scale, 1.3 * scale, 6), barkMat);
  b1.position.set(-0.32 * scale, 2.1 * scale, 0.1 * scale);
  b1.rotation.z = 0.55;
  b1.castShadow = true;
  const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * scale, 0.13 * scale, 1.15 * scale, 6), barkMat);
  b2.position.set(0.32 * scale, 2.05 * scale, -0.1 * scale);
  b2.rotation.z = -0.48;
  b2.castShadow = true;
  tree.add(b1, b2);

  const puffs: Array<[number, number, number, number, boolean]> = [
    [0, 2.95, 0, 1.15, true],
    [-0.9, 2.65, 0.25, 0.82, false],
    [0.85, 2.6, -0.25, 0.88, true],
    [0.2, 2.75, 0.78, 0.76, false],
    [-0.25, 2.7, -0.75, 0.74, true],
  ];
  for (const [px, py, pz, r, alt] of puffs) {
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r * scale, 1), alt ? leafMat1 : leafMat2);
    puff.position.set(px * scale, py * scale, pz * scale);
    puff.scale.set(1.2, 0.72, 1.12);
    puff.castShadow = true;
    tree.add(puff);
  }
  return tree;
}

function buildCypressTree(x: number, z: number, scale = 1): THREE.Group {
  const tree = new THREE.Group();
  tree.position.set(x, 0, z);
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12 * scale, 0.2 * scale, 1.0 * scale, 6),
    new THREE.MeshStandardMaterial({ color: 0x4f3a29, roughness: 0.94 })
  );
  trunk.position.y = 0.5 * scale;
  tree.add(trunk);

  const foliage = new THREE.Mesh(
    new THREE.ConeGeometry(0.68 * scale, 5.2 * scale, 9),
    new THREE.MeshStandardMaterial({ color: 0x384d32, roughness: 0.88 })
  );
  foliage.position.y = 3.2 * scale;
  foliage.castShadow = true;
  tree.add(foliage);
  return tree;
}

function buildStoneJar(scale = 1, liquidColor = 0x5c8ab5): { group: THREE.Group; liquidMat: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.2 * scale, 0.0),
    new THREE.Vector2(0.32 * scale, 0.22 * scale),
    new THREE.Vector2(0.36 * scale, 0.56 * scale),
    new THREE.Vector2(0.28 * scale, 0.88 * scale),
    new THREE.Vector2(0.19 * scale, 1.02 * scale),
    new THREE.Vector2(0.24 * scale, 1.14 * scale),
    new THREE.Vector2(0.2 * scale, 1.14 * scale),
    new THREE.Vector2(0.16 * scale, 1.0 * scale),
  ];
  const jar = new THREE.Mesh(
    new THREE.LatheGeometry(pts, 18),
    new THREE.MeshStandardMaterial({ color: 0xc8b596, roughness: 0.86, metalness: 0.02 })
  );
  jar.castShadow = true;
  jar.receiveShadow = true;
  g.add(jar);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.32 * scale, 0.022 * scale, 6, 18),
    new THREE.MeshStandardMaterial({ color: 0xa69170, roughness: 0.9 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.72 * scale;
  g.add(ring);

  const liquidMat = new THREE.MeshStandardMaterial({
    color: liquidColor,
    roughness: 0.14,
    metalness: 0.18,
  });
  const liquid = new THREE.Mesh(new THREE.CircleGeometry(0.195 * scale, 16), liquidMat);
  liquid.rotation.x = -Math.PI / 2;
  liquid.position.y = 1.09 * scale;
  g.add(liquid);

  return { group: g, liquidMat };
}

function buildBrassLantern(x: number, y: number, z: number, tallStand = false): {
  group: THREE.Group;
  light: THREE.PointLight;
  flame: THREE.Mesh;
} {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x8f6b32, metalness: 0.78, roughness: 0.32 });

  let lampY = 0.16;
  if (tallStand) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 0.12, 10), bronzeMat);
    base.position.y = 0.06;
    g.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 1.85, 8), bronzeMat);
    pole.position.y = 0.98;
    pole.castShadow = true;
    g.add(pole);
    lampY = 1.98;
  }

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.13, 0.16, 10), bronzeMat);
  bowl.position.y = lampY;
  g.add(bowl);

  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xffc668,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 8), flameMat);
  flame.position.y = lampY + 0.19;
  g.add(flame);

  const light = new THREE.PointLight(0xffa44a, tallStand ? 2.4 : 1.75, 11, 1.5);
  light.position.set(0, lampY + 0.28, 0);
  g.add(light);

  return { group: g, light, flame };
}

function addDistantHills(parent: THREE.Group, colorHex: number): void {
  const hillMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.96, metalness: 0 });
  const hillGeo = new THREE.ConeGeometry(18, 12, 10);
  const inst = new THREE.InstancedMesh(hillGeo, hillMat, 14);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2;
    const dist = 42 + (i % 3) * 9;
    dummy.position.set(Math.cos(angle) * dist, 2.5, Math.sin(angle) * dist);
    const sx = 1.2 + (i % 4) * 0.35;
    const sy = 0.6 + ((i * 3) % 5) * 0.22;
    dummy.scale.set(sx, sy, sx * 0.85);
    dummy.rotation.y = i * 0.7;
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.computeBoundingSphere();
  parent.add(inst);
}

function addScatteredStones(parent: THREE.Group, count: number, colorHex: number): void {
  const stoneGeo = new THREE.DodecahedronGeometry(0.28, 0);
  const stoneMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.92 });
  const inst = new THREE.InstancedMesh(stoneGeo, stoneMat, count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const angle = i * 2.39996;
    const rad = 7 + (i % 11) * 1.4;
    const s = 0.55 + ((i * 7) % 10) * 0.12;
    dummy.position.set(Math.cos(angle) * rad, s * 0.12, Math.sin(angle) * rad);
    dummy.rotation.set(i * 0.4, i * 1.1, i * 0.3);
    dummy.scale.set(s * 1.2, s * 0.6, s);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.computeBoundingSphere();
  parent.add(inst);
}

function addGroundCircle(group: THREE.Group, primary: string, secondary: string, radius = 76, repeat = 18): void {
  const tex = makeGroundTex(primary, secondary, repeat);
  tex.anisotropy = 4;
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 40),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);
}

function addStarfield(group: THREE.Group): void {
  const count = 220;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const theta = (i * 2.39996) % (Math.PI * 2);
    const phi = 0.18 + ((i * 0.37) % 1.05);
    const r = 82;
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi) + 8;
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({ color: 0xfff5dc, size: 0.48, sizeAttenuation: true, fog: false });
  group.add(new THREE.Points(geo, mat));
}

function addReedCluster(parent: THREE.Group, x: number, z: number, count = 6): void {
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x6c7c48, roughness: 0.9 });
  const tipMat = new THREE.MeshStandardMaterial({ color: 0x6e4f33, roughness: 0.92 });
  for (let i = 0; i < count; i++) {
    const ox = Math.sin(i * 2.1) * 0.45;
    const oz = Math.cos(i * 1.7) * 0.35;
    const h = 1.0 + (i % 3) * 0.32;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.032, h, 5), reedMat);
    stalk.position.set(x + ox, h * 0.5, z + oz);
    stalk.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.08;
    parent.add(stalk);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.038, 0.18, 6), tipMat);
    tip.position.set(x + ox, h, z + oz);
    parent.add(tip);
  }
}

function buildFigTree(x: number, z: number, scale = 1): THREE.Group {
  const tree = new THREE.Group();
  tree.position.set(x, 0, z);

  const barkMat = new THREE.MeshStandardMaterial({ color: 0x5b4431, roughness: 0.94 });
  const leafMatA = new THREE.MeshStandardMaterial({ color: 0x3f6434, roughness: 0.84 });
  const leafMatB = new THREE.MeshStandardMaterial({ color: 0x4f783f, roughness: 0.84 });
  const figMat = new THREE.MeshStandardMaterial({ color: 0x4f2c5c, roughness: 0.45 });

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24 * scale, 0.42 * scale, 2.2 * scale, 9),
    barkMat
  );
  trunk.position.y = 1.1 * scale;
  trunk.castShadow = true;
  tree.add(trunk);

  const branches: Array<[number, number, number, number, number]> = [
    [-0.65, 2.15, 0.15, 0.65, 0.12],
    [0.68, 2.2, -0.1, -0.62, -0.1],
    [0.08, 2.25, 0.62, 0.1, 0.58],
    [-0.12, 2.2, -0.6, -0.12, -0.56],
  ];
  for (const [bx, by, bz, rz, rx] of branches) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * scale, 0.16 * scale, 1.55 * scale, 7), barkMat);
    b.position.set(bx * scale, by * scale, bz * scale);
    b.rotation.set(rx, 0, rz);
    b.castShadow = true;
    tree.add(b);
  }

  const canopies: Array<[number, number, number, number, boolean]> = [
    [0, 3.35, 0, 1.55, true],
    [-1.45, 2.95, 0.35, 1.15, false],
    [1.45, 2.9, -0.25, 1.2, true],
    [0.25, 3.05, 1.35, 1.1, false],
    [-0.35, 3.0, -1.3, 1.12, true],
  ];
  for (const [cx, cy, cz, r, alt] of canopies) {
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r * scale, 1), alt ? leafMatA : leafMatB);
    puff.position.set(cx * scale, cy * scale, cz * scale);
    puff.scale.set(1.28, 0.64, 1.24);
    puff.castShadow = true;
    puff.receiveShadow = true;
    tree.add(puff);
  }

  // Hanging ripe fig clusters beneath the broad canopy
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rad = 1.05 * scale + (i % 2) * 0.42 * scale;
    const fig = new THREE.Mesh(new THREE.SphereGeometry(0.08 * scale, 8, 6), figMat);
    fig.position.set(Math.cos(a) * rad, 2.52 * scale + (i % 3) * 0.09 * scale, Math.sin(a) * rad);
    tree.add(fig);
  }

  return tree;
}

function addDesertShrub(parent: THREE.Group, x: number, z: number, scale = 1): void {
  const shrubMat = new THREE.MeshStandardMaterial({ color: 0x67754b, roughness: 0.92 });
  const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45 * scale, 0), shrubMat);
  bush.position.set(x, 0.24 * scale, z);
  bush.scale.set(1.25, 0.72, 1.15);
  bush.castShadow = true;
  parent.add(bush);
}

export function buildStoryScene(
  envType: EnvType,
  meta: JourneySceneData | PlayableSceneData
): SceneRig {
  const group = new THREE.Group();
  const maxAniso = 4;

  // Sky gradient dome
  group.add(createSkyDome(meta.skyTop, meta.skyHorizon));

  // Walk-to ground marker (subtle antique gold ring)
  const walkTargetMarker = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.42, 24),
    new THREE.MeshBasicMaterial({
      color: 0xe6be68,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  walkTargetMarker.rotation.x = -Math.PI / 2;
  walkTargetMarker.position.y = 0.03;
  group.add(walkTargetMarker);

  // Build Hero Jesus character
  const jesus = createProceduralCharacter('jesus', 'Jesus', 0, 'idle');
  jesus.group.position.set(...meta.spawnPos);
  jesus.group.rotation.y = Math.atan2(
    meta.interactPoint[0] - meta.spawnPos[0],
    meta.interactPoint[2] - meta.spawnPos[2]
  );
  group.add(jesus.group);

  const npcs: ProceduralCharacter[] = [];
  let updateMiracle: (progress: number, elapsed: number) => void = () => {};
  let updateEnvironment: (elapsed: number, delta: number) => void = () => {};

  if (envType === 'jordan') {
    // ── CHAPTER 1 (John 1:1–51): 5 Playable Scenes at Bethabara & Galilee ───
    const sub = meta as Partial<PlayableSceneData>;
    const isCosmic = Boolean(sub.isCosmicIntro);
    const hasDove = Boolean(sub.hasDove);
    const hasPriests = Boolean(sub.hasPriests);
    const hasFigTree = Boolean(sub.hasFigTree);

    addGroundCircle(
      group,
      hasFigTree ? '#9aa066' : isCosmic ? '#4d544c' : '#cbb284',
      hasFigTree ? 'rgba(84,104,54,0.3)' : 'rgba(110,122,74,0.28)',
      76,
      18
    );

    if (isCosmic) {
      addStarfield(group);
      // Warm eternal light orb above the wilderness representing the Word shining in darkness
      const starOrb = new THREE.Mesh(
        new THREE.SphereGeometry(0.72, 18, 14),
        new THREE.MeshBasicMaterial({ color: 0xfff0c2, fog: false })
      );
      starOrb.position.set(0.2, 11.2, -6.5);
      group.add(starOrb);
    }

    // Flowing Jordan River channel crossing behind the bank
    const riverGeo = new THREE.PlaneGeometry(110, 12, 36, 12);
    const riverMat = new THREE.MeshStandardMaterial({
      color: isCosmic ? 0x264b68 : 0x3b7c96,
      emissive: isCosmic ? 0x102234 : 0x163b4a,
      emissiveIntensity: 0.25,
      roughness: 0.14,
      metalness: 0.38,
    });
    const river = new THREE.Mesh(riverGeo, riverMat);
    river.rotation.x = -Math.PI / 2;
    river.position.set(0, 0.035, hasFigTree ? -14.5 : -7.8);
    river.receiveShadow = true;
    group.add(river);
    const rPos = riverGeo.attributes.position as THREE.BufferAttribute;
    const baseZ = new Float32Array(rPos.count);
    for (let i = 0; i < rPos.count; i++) baseZ[i] = rPos.getZ(i);

    if (!hasFigTree) {
      const bankStrip = new THREE.Mesh(
        new THREE.PlaneGeometry(80, 2.2),
        new THREE.MeshBasicMaterial({ color: 0xf4ead8, transparent: true, opacity: 0.26, depthWrite: false })
      );
      bankStrip.rotation.x = -Math.PI / 2;
      bankStrip.position.set(0, 0.045, -2.5);
      group.add(bankStrip);

      addReedCluster(group, -4.5, -2.9, 7);
      addReedCluster(group, 4.2, -3.0, 8);
      addReedCluster(group, -8.0, -3.2, 6);
      addReedCluster(group, 8.2, -2.8, 6);
    }

    // Golden heavenward light shaft (stars in Scene 1, descending dove in Scene 3, heaven open in Scene 5)
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffe4a1,
      transparent: true,
      opacity: isCosmic ? 0.22 : hasDove ? 0.14 : 0.06,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.9, 17, 16, 1, true), beamMat);
    beam.position.set(hasFigTree ? 0 : 0.2, 8.5, hasFigTree ? -1.6 : -2.6);
    group.add(beam);

    // Optional procedural white dove (John 1:32)
    let dove: WhiteDoveRig | null = null;
    if (hasDove) {
      dove = buildWhiteDove();
      dove.group.position.set(0, 8.2, -1.8);
      group.add(dove.group);
    }

    // Desert shrubs & rocks grounding the Jordan wilderness
    addDesertShrub(group, -5.8, 0.8, 1.0);
    addDesertShrub(group, 5.6, 1.4, 0.9);
    addDesertShrub(group, -4.2, 4.6, 0.8);
    addDesertShrub(group, 6.4, -1.8, 1.1);

    if (hasFigTree) {
      // Scene 5: Shaded Galilee Fig Tree grove for Philip & Nathanael
      group.add(buildFigTree(0.0, -2.4, 1.18));

      const stoneSeat = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 0.42, 0.65),
        new THREE.MeshStandardMaterial({ color: 0x9b8c74, roughness: 0.92 })
      );
      stoneSeat.position.set(0.35, 0.21, -1.6);
      stoneSeat.castShadow = true;
      group.add(stoneSeat);

      const nathanael = createProceduralCharacter('disciple', 'Nathanael', 2, 'idle');
      nathanael.group.position.set(1.15, 0, -1.2);
      nathanael.group.rotation.y = -0.9;
      group.add(nathanael.group);
      npcs.push(nathanael);

      const philip = createProceduralCharacter('disciple', 'Philip', 0, 'idle');
      philip.group.position.set(-1.35, 0, -0.6);
      philip.group.rotation.y = 0.85;
      group.add(philip.group);
      npcs.push(philip);
    } else if (hasPriests) {
      // Scene 2: Priests and Levites questioning John the Baptist
      const baptizer = createProceduralCharacter('peter', 'John the Baptist', 0, 'idle');
      baptizer.group.position.set(0.2, 0, -1.9);
      baptizer.group.rotation.y = 0.2;
      group.add(baptizer.group);
      npcs.push(baptizer);

      const priest = createProceduralCharacter('bystander', 'Priest', 0, 'idle');
      priest.group.position.set(2.35, 0, -0.7);
      priest.group.rotation.y = -1.1;
      group.add(priest.group);
      npcs.push(priest);

      const levite = createProceduralCharacter('disciple', 'Levite', 2, 'idle');
      levite.group.position.set(2.9, 0, 1.0);
      levite.group.rotation.y = -1.5;
      group.add(levite.group);
      npcs.push(levite);
    } else {
      // Scenes 1, 3 & 4: John the Baptist, Andrew & Simon Peter (Cephas)
      const baptizer = createProceduralCharacter('peter', 'John the Baptist', 0, 'idle');
      baptizer.group.position.set(0.4, 0, -2.0);
      baptizer.group.rotation.y = -0.5;
      group.add(baptizer.group);
      npcs.push(baptizer);

      const andrew = createProceduralCharacter('disciple', 'Andrew', 0, 'idle');
      andrew.group.position.set(2.6, 0, -0.3);
      andrew.group.rotation.y = -1.35;
      group.add(andrew.group);
      npcs.push(andrew);

      const simonOrJohn = createProceduralCharacter('disciple', sub.sceneKey === 'ch1_disciples' ? 'Simon Peter' : 'John', 1, 'idle');
      simonOrJohn.group.position.set(3.0, 0, 1.5);
      simonOrJohn.group.rotation.y = -1.75;
      group.add(simonOrJohn.group);
      npcs.push(simonOrJohn);
    }

    group.add(buildOliveTree(-8.4, 1.5, 1.15));
    group.add(buildOliveTree(8.6, 2.2, 1.05));
    group.add(buildCypressTree(-9.5, -16.5, 1.2));
    group.add(buildCypressTree(9.0, -17.2, 1.1));
    addDistantHills(group, isCosmic ? 0x2c384f : 0x9b896a);
    addScatteredStones(group, 28, isCosmic ? 0x5c5b58 : 0xb29e7e);

    let lastMiracle = 0;
    updateEnvironment = (elapsed) => {
      for (let i = 0; i < rPos.count; i++) {
        const vx = rPos.getX(i);
        const vy = rPos.getY(i);
        rPos.setZ(i, baseZ[i] + Math.sin(vx * 0.25 + elapsed * 1.9) * 0.08 + Math.cos(vy * 0.4 + elapsed * 1.3) * 0.05);
      }
      rPos.needsUpdate = true;

      if (dove) {
        updateWhiteDove(dove, elapsed, lastMiracle, jesus.group.position.x, jesus.group.position.z - 0.1);
      }
    };

    updateMiracle = (progress, elapsed) => {
      lastMiracle = progress;
      beamMat.opacity =
        (isCosmic ? 0.22 : hasDove ? 0.14 : 0.06) +
        progress * (0.34 + Math.sin(elapsed * 2.5) * 0.06);
      riverMat.emissiveIntensity = 0.25 + progress * 0.5;
    };
  } else if (envType === 'cana') {
    // ── CHAPTER 2: CANA OF GALILEE — Wedding Courtyard & Six Stone Jars ─────
    addGroundCircle(group, '#cab082', 'rgba(130,104,68,0.28)', 75, 18);

    const patioTex = makeSandstoneTex('#dbcaa6', '#a48d68', 5);
    patioTex.anisotropy = maxAniso;
    const patio = new THREE.Mesh(
      new THREE.BoxGeometry(14, 0.08, 12),
      new THREE.MeshStandardMaterial({ map: patioTex, roughness: 0.88 })
    );
    patio.position.set(0, 0.0, -1.2);
    patio.receiveShadow = true;
    group.add(patio);

    const wallTex = makeSandstoneTex('#e4d5b7', '#b49f7b', 4);
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(14.5, 3.2, 0.7),
      new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.9 })
    );
    backWall.position.set(0, 1.6, -6.9);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    group.add(backWall);

    const woodMat = new THREE.MeshStandardMaterial({ map: makeWoodTex(), roughness: 0.86 });
    const colMat = new THREE.MeshStandardMaterial({ color: 0xddd0b4, roughness: 0.88 });
    for (let i = -2; i <= 2; i++) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 3.5, 10), colMat);
      col.position.set(i * 3.1, 1.75, -4.6);
      col.castShadow = true;
      group.add(col);
    }
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.24, 0.28), woodMat);
    crossBeam.position.set(0, 3.6, -4.6);
    crossBeam.castShadow = true;
    group.add(crossBeam);

    for (let i = -4; i <= 4; i++) {
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 4.2), woodMat);
      rafter.position.set(i * 1.5, 3.76, -5.8);
      group.add(rafter);
    }

    const vineMat = new THREE.MeshStandardMaterial({ color: 0x4b6838, roughness: 0.84 });
    for (let i = -3; i <= 3; i++) {
      const cluster = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 1), vineMat);
      cluster.scale.set(1.3, 0.35, 1.3);
      cluster.position.set(i * 1.9, 3.85, -5.5 + (i % 2) * 0.4);
      cluster.castShadow = true;
      group.add(cluster);
    }

    const table = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 1.2), woodMat);
    table.position.set(0, 0.86, -4.0);
    table.castShadow = true;
    table.receiveShadow = true;
    group.add(table);
    for (const lx of [-1.8, 1.8]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.84, 0.85), woodMat);
      leg.position.set(lx, 0.42, -4.0);
      leg.castShadow = true;
      group.add(leg);
    }
    const cloth = new THREE.Mesh(
      new THREE.BoxGeometry(4.0, 0.04, 0.9),
      new THREE.MeshStandardMaterial({ color: 0xf4ead4, roughness: 0.9 })
    );
    cloth.position.set(0, 0.95, -4.0);
    group.add(cloth);
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xc99c3c, metalness: 0.82, roughness: 0.24 });
    for (let i = -2; i <= 2; i++) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.035, 0.16, 10), goldMat);
      cup.position.set(i * 0.72, 1.04, -3.9 + (i % 2) * 0.18);
      group.add(cup);
    }

    const jarLiquids: THREE.MeshStandardMaterial[] = [];
    const jarPositions: Array<[number, number]> = [
      [-1.85, -1.65],
      [-1.12, -1.45],
      [-0.38, -1.75],
      [0.38, -1.75],
      [1.12, -1.45],
      [1.85, -1.65],
    ];
    jarPositions.forEach(([jx, jz], idx) => {
      const { group: jg, liquidMat } = buildStoneJar(0.95 + (idx % 2) * 0.08, 0x5d8eb8);
      jg.position.set(jx, 0.04, jz);
      group.add(jg);
      jarLiquids.push(liquidMat);
    });

    const mary = createProceduralCharacter('mary', 'Mary', 0, 'idle');
    mary.group.position.set(-2.5, 0.04, -2.5);
    mary.group.rotation.y = 0.75;
    group.add(mary.group);
    npcs.push(mary);

    const peter = createProceduralCharacter('peter', 'Peter', 0, 'idle');
    peter.group.position.set(2.9, 0.04, -0.4);
    peter.group.rotation.y = -1.2;
    group.add(peter.group);
    npcs.push(peter);

    const disc1 = createProceduralCharacter('disciple', 'Andrew', 0, 'idle');
    disc1.group.position.set(3.2, 0.04, 1.5);
    disc1.group.rotation.y = -1.8;
    group.add(disc1.group);
    npcs.push(disc1);

    const guest = createProceduralCharacter('bystander', 'Steward', 0, 'idle');
    guest.group.position.set(1.9, 0.04, -2.85);
    guest.group.rotation.y = -0.35;
    group.add(guest.group);
    npcs.push(guest);

    group.add(buildOliveTree(-9.5, -5.5, 1.15));
    group.add(buildOliveTree(9.2, -3.8, 1.05));
    group.add(buildCypressTree(-8.4, -10.2, 1.1));
    group.add(buildCypressTree(8.6, -9.8, 1.25));
    addDistantHills(group, 0x9b8c6b);
    addScatteredStones(group, 28, 0xb6a280);

    const waterCol = new THREE.Color(0x5d8eb8);
    const wineCol = new THREE.Color(0x7c1426);
    const wineGlow = new THREE.Color(0x4a0b15);
    updateMiracle = (progress) => {
      for (const mat of jarLiquids) {
        mat.color.copy(waterCol).lerp(wineCol, progress);
        mat.emissive.copy(wineGlow).multiplyScalar(progress * 0.45);
      }
    };
  } else if (envType === 'rooftop_night') {
    // ── CHAPTER 3: JERUSALEM ROOFTOP AT NIGHT (Nicodemus) ───────────────────
    addGroundCircle(group, '#5c5244', 'rgba(32,26,22,0.4)', 76, 14);
    addStarfield(group);

    const roofTex = makeSandstoneTex('#8d7c64', '#5c5040', 6);
    const terrace = new THREE.Mesh(
      new THREE.BoxGeometry(15, 0.2, 14),
      new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.9 })
    );
    terrace.position.set(0, -0.04, -1.0);
    terrace.receiveShadow = true;
    group.add(terrace);

    const wallMat = new THREE.MeshStandardMaterial({ map: makeSandstoneTex('#9f8d72', '#685b48', 4), roughness: 0.92 });
    const backParapet = new THREE.Mesh(new THREE.BoxGeometry(15, 1.05, 0.55), wallMat);
    backParapet.position.set(0, 0.52, -7.7);
    group.add(backParapet);
    for (const sx of [-7.25, 7.25]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.05, 14), wallMat);
      side.position.set(sx, 0.52, -1.0);
      group.add(side);
    }

    // Distant warm-lit Jerusalem roofs
    const cityMat = new THREE.MeshStandardMaterial({ color: 0x3b342c, roughness: 0.94 });
    const winMat = new THREE.MeshBasicMaterial({ color: 0xffb861 });
    for (let i = -4; i <= 4; i++) {
      const h = 2 + (Math.abs(i * 7) % 4) * 1.1;
      const b = new THREE.Mesh(new THREE.BoxGeometry(3.4, h, 3.0), cityMat);
      b.position.set(i * 4.4, -2.5 + h * 0.5, -18 - (i % 2) * 3.5);
      group.add(b);
      if (i % 2 === 0) {
        const w = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.45), winMat);
        w.position.set(i * 4.4, -1.4 + h * 0.4, -16.45 - (i % 2) * 3.5);
        group.add(w);
      }
    }

    const lantern1 = buildBrassLantern(-2.2, 0.06, -2.2, true);
    const lantern2 = buildBrassLantern(2.4, 0.06, -2.0, true);
    const lantern3 = buildBrassLantern(0.2, 1.05, -7.5, false);
    group.add(lantern1.group, lantern2.group, lantern3.group);

    // Low stone bench
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.52, 0.72), wallMat);
    bench.position.set(0.2, 0.3, -2.5);
    bench.castShadow = true;
    group.add(bench);

    const nicodemus = createProceduralCharacter('bystander', 'Nicodemus', 0, 'idle');
    nicodemus.group.position.set(1.5, 0.06, -0.8);
    nicodemus.group.rotation.y = -1.2;
    group.add(nicodemus.group);
    npcs.push(nicodemus);

    const john = createProceduralCharacter('disciple', 'John', 1, 'idle');
    john.group.position.set(-2.6, 0.06, 1.2);
    john.group.rotation.y = 0.85;
    group.add(john.group);
    npcs.push(john);

    addDistantHills(group, 0x2c3040);

    let extraGlow = 0;
    updateEnvironment = (elapsed) => {
      const f = 0.9 + Math.sin(elapsed * 6.5) * 0.08 + Math.cos(elapsed * 11.2) * 0.05;
      lantern1.light.intensity = (2.4 + extraGlow) * f;
      lantern2.light.intensity = (2.4 + extraGlow) * f;
      lantern3.light.intensity = (1.6 + extraGlow * 0.6) * f;
      lantern1.flame.scale.setScalar(0.9 + f * 0.14);
      lantern2.flame.scale.setScalar(0.9 + f * 0.14);
    };
    updateMiracle = (progress) => {
      extraGlow = progress * 2.1;
    };
  } else if (envType === 'well') {
    // ── CHAPTER 4: JACOB'S WELL — Sychar Desert Oasis ───────────────────────
    addGroundCircle(group, '#d3b47f', 'rgba(155,118,68,0.28)', 80, 20);

    const apron = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.65, 0.08, 24),
      new THREE.MeshStandardMaterial({ map: makeSandstoneTex('#ceb48a', '#9c845d', 3), roughness: 0.92 })
    );
    apron.position.set(0, 0.02, -0.5);
    apron.receiveShadow = true;
    group.add(apron);

    const wellWall = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.24, 0.95, 22, 1, false),
      new THREE.MeshStandardMaterial({ map: makeSandstoneTex('#c5b293', '#847154', 3), roughness: 0.9 })
    );
    wellWall.position.set(0, 0.52, -0.5);
    wellWall.castShadow = true;
    wellWall.receiveShadow = true;
    group.add(wellWall);

    const wellRim = new THREE.Mesh(
      new THREE.TorusGeometry(1.1, 0.14, 10, 26),
      new THREE.MeshStandardMaterial({ color: 0xbda885, roughness: 0.85 })
    );
    wellRim.rotation.x = Math.PI / 2;
    wellRim.position.set(0, 1.0, -0.5);
    wellRim.castShadow = true;
    group.add(wellRim);

    const wellWaterMat = new THREE.MeshStandardMaterial({
      color: 0x3b8ea5,
      emissive: 0x164c5f,
      emissiveIntensity: 0.35,
      roughness: 0.12,
      metalness: 0.25,
    });
    const wellWater = new THREE.Mesh(new THREE.CircleGeometry(0.95, 22), wellWaterMat);
    wellWater.rotation.x = -Math.PI / 2;
    wellWater.position.set(0, 0.94, -0.5);
    group.add(wellWater);

    const woodMat = new THREE.MeshStandardMaterial({ map: makeWoodTex(), roughness: 0.88 });
    for (const sx of [-1.25, 1.25]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.85, 8), woodMat);
      post.position.set(sx, 1.45, -0.5);
      post.castShadow = true;
      group.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.18, 0.2), woodMat);
    beam.position.set(0, 2.88, -0.5);
    beam.castShadow = true;
    group.add(beam);

    const rope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 1.5, 6),
      new THREE.MeshStandardMaterial({ color: 0x9b8255, roughness: 0.95 })
    );
    rope.position.set(0, 2.08, -0.5);
    group.add(rope);

    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.34, 12), woodMat);
    bucket.position.set(0, 1.28, -0.5);
    bucket.castShadow = true;
    group.add(bucket);

    const { group: sideJar } = buildStoneJar(0.65, 0x3f849c);
    sideJar.position.set(1.65, 0.06, 0.45);
    group.add(sideJar);

    const woman = createProceduralCharacter('woman', 'Samaritan Woman', 0, 'idle');
    woman.group.position.set(1.75, 0.06, -0.6);
    woman.group.rotation.y = -1.55;
    group.add(woman.group);
    npcs.push(woman);

    const peter = createProceduralCharacter('peter', 'Peter', 0, 'idle');
    peter.group.position.set(-4.8, 0, -5.6);
    peter.group.rotation.y = 0.6;
    group.add(peter.group);
    npcs.push(peter);

    const disc = createProceduralCharacter('disciple', 'John', 1, 'idle');
    disc.group.position.set(-3.4, 0, -6.5);
    disc.group.rotation.y = 0.45;
    group.add(disc.group);
    npcs.push(disc);

    group.add(buildOliveTree(-6.8, -4.5, 1.15));
    group.add(buildOliveTree(7.4, -5.2, 1.2));
    group.add(buildCypressTree(9.2, -9.5, 1.15));
    addDistantHills(group, 0xb89668);
    addScatteredStones(group, 36, 0xa88f6a);

    updateMiracle = (progress, elapsed) => {
      wellWaterMat.emissiveIntensity = 0.35 + progress * (0.9 + Math.sin(elapsed * 4) * 0.25);
      bucket.position.y = 1.28 + progress * 0.22;
      rope.scale.y = 1 - progress * 0.14;
      rope.position.y = 2.08 + progress * 0.11;
    };
  } else if (envType === 'bethesda') {
    // ── CHAPTER 5: POOL OF BETHESDA — Five Porticoes ────────────────────────
    addGroundCircle(group, '#cbb58f', 'rgba(135,112,78,0.28)', 76, 16);
    const stoneMat = new THREE.MeshStandardMaterial({ map: makeSandstoneTex('#dfd1b5', '#a99573', 4), roughness: 0.88 });

    // Stepped pool apron
    const apron = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.12, 12.5), stoneMat);
    apron.position.set(0, 0.0, -2.5);
    apron.receiveShadow = true;
    group.add(apron);

    // Rectangular shimmering pool
    const poolWaterGeo = new THREE.PlaneGeometry(8.2, 4.6, 24, 14);
    const poolWaterMat = new THREE.MeshStandardMaterial({
      color: 0x358c9e,
      emissive: 0x164a58,
      emissiveIntensity: 0.3,
      roughness: 0.12,
      metalness: 0.35,
    });
    const poolWater = new THREE.Mesh(poolWaterGeo, poolWaterMat);
    poolWater.rotation.x = -Math.PI / 2;
    poolWater.position.set(0, 0.08, -3.5);
    group.add(poolWater);
    const pPos = poolWaterGeo.attributes.position as THREE.BufferAttribute;
    const baseZ = new Float32Array(pPos.count);
    for (let i = 0; i < pPos.count; i++) baseZ[i] = pPos.getZ(i);

    // Pool rim borders
    for (const [bx, bz, bw, bd] of [
      [0, -1.1, 8.8, 0.36],
      [0, -5.9, 8.8, 0.36],
      [-4.25, -3.5, 0.36, 4.9],
      [4.25, -3.5, 0.36, 4.9],
    ]) {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.3, bd), stoneMat);
      rim.position.set(bx, 0.15, bz);
      rim.castShadow = true;
      group.add(rim);
    }

    // Five colonnaded portico pillars behind the pool
    for (let i = -2; i <= 2; i++) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 4.4, 12), stoneMat);
      col.position.set(i * 2.8, 2.2, -7.2);
      col.castShadow = true;
      group.add(col);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.55, 0.9), stoneMat);
    lintel.position.set(0, 4.65, -7.2);
    lintel.castShadow = true;
    group.add(lintel);

    const healed = createProceduralCharacter('bystander', 'Healed Man', 0, 'idle');
    healed.group.position.set(2.0, 0.06, 0.4);
    healed.group.rotation.y = -1.2;
    group.add(healed.group);
    npcs.push(healed);

    const disc = createProceduralCharacter('disciple', 'John', 1, 'idle');
    disc.group.position.set(-2.9, 0.06, -0.1);
    disc.group.rotation.y = 0.85;
    group.add(disc.group);
    npcs.push(disc);

    // Rolled sleeping mat beside the healed man
    const matMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 1.15, 10),
      new THREE.MeshStandardMaterial({ color: 0xa48052, roughness: 0.92 })
    );
    matMesh.rotation.z = Math.PI / 2;
    matMesh.position.set(2.8, 0.19, 1.0);
    matMesh.castShadow = true;
    group.add(matMesh);

    group.add(buildCypressTree(-7.6, -6.5, 1.2));
    group.add(buildCypressTree(7.8, -6.2, 1.15));
    addDistantHills(group, 0x9c8e73);

    let rippleAmp = 0.04;
    updateEnvironment = (elapsed) => {
      for (let i = 0; i < pPos.count; i++) {
        const vx = pPos.getX(i);
        const vy = pPos.getY(i);
        const d = Math.hypot(vx, vy);
        pPos.setZ(i, baseZ[i] + Math.sin(d * 2.2 - elapsed * 3.0) * rippleAmp);
      }
      pPos.needsUpdate = true;
    };
    updateMiracle = (progress) => {
      rippleAmp = 0.04 + progress * 0.1;
      poolWaterMat.emissiveIntensity = 0.3 + progress * 0.85;
    };
  } else if (envType === 'hillside_galilee') {
    // ── CHAPTER 6: HILLSIDE OF GALILEE — Bread of Life & 12 Baskets ─────────
    addGroundCircle(group, '#7d9259', 'rgba(92,108,58,0.34)', 76, 18);

    // Distant shimmering Sea of Galilee horizon strip
    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(130, 38),
      new THREE.MeshStandardMaterial({ color: 0x3b7496, roughness: 0.18, metalness: 0.4 })
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(0, 0.02, -32);
    group.add(sea);

    // Twelve woven baskets with barley loaves
    const basketMat = new THREE.MeshStandardMaterial({ color: 0xaa7f44, roughness: 0.92 });
    const loafMat = new THREE.MeshStandardMaterial({ color: 0xd0a25e, roughness: 0.88 });
    const basketMeshes: THREE.Group[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 1.4 - Math.PI * 0.7;
      const r = i % 2 === 0 ? 2.4 : 3.2;
      const bg = new THREE.Group();
      bg.position.set(Math.sin(a) * r, 0, -1.6 - Math.cos(a) * 1.1);
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.34, 10), basketMat);
      basket.position.y = 0.17;
      basket.castShadow = true;
      bg.add(basket);
      for (let b = 0; b < 2; b++) {
        const loaf = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), loafMat);
        loaf.scale.set(1.2, 0.55, 0.9);
        loaf.position.set(b === 0 ? -0.1 : 0.1, 0.36, 0);
        bg.add(loaf);
      }
      group.add(bg);
      basketMeshes.push(bg);
    }

    // Subtle golden aura light above loaves on miracle
    const breadGlow = new THREE.PointLight(0xffd27a, 0.3, 10, 1.5);
    breadGlow.position.set(0, 1.2, -1.5);
    group.add(breadGlow);

    const peter = createProceduralCharacter('peter', 'Peter', 0, 'idle');
    peter.group.position.set(2.3, 0, 0.6);
    peter.group.rotation.y = -1.2;
    group.add(peter.group);
    npcs.push(peter);

    const andrew = createProceduralCharacter('disciple', 'Andrew', 0, 'idle');
    andrew.group.position.set(-2.4, 0, 1.4);
    andrew.group.rotation.y = 1.0;
    group.add(andrew.group);
    npcs.push(andrew);

    const philip = createProceduralCharacter('disciple', 'Philip', 2, 'idle');
    philip.group.position.set(3.4, 0, -0.8);
    philip.group.rotation.y = -1.5;
    group.add(philip.group);
    npcs.push(philip);

    group.add(buildOliveTree(-7.5, -2.5, 1.2));
    group.add(buildOliveTree(8.2, -3.2, 1.1));
    addDistantHills(group, 0x6f7a58);
    addScatteredStones(group, 26, 0x9b917c);

    updateMiracle = (progress, elapsed) => {
      breadGlow.intensity = 0.25 + progress * (2.6 + Math.sin(elapsed * 3.0) * 0.3);
      basketMeshes.forEach((b, idx) => {
        b.position.y = Math.sin(elapsed * 2.2 + idx) * 0.03 * progress;
      });
    };
  } else if (envType === 'temple') {
    // ── CHAPTERS 7, 8, 10: JERUSALEM TEMPLE COURTS / SOLOMON'S PORCH ─────────
    addGroundCircle(group, '#d6c29d', 'rgba(130,110,80,0.25)', 76, 16);
    const limestone = new THREE.MeshStandardMaterial({ map: makeSandstoneTex('#eadcc0', '#b59f79', 5), roughness: 0.86 });
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(16, 0.1, 14), limestone);
    plaza.position.set(0, -0.02, -1.6);
    plaza.receiveShadow = true;
    group.add(plaza);

    // Grand colonnade facade
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(16, 5.2, 0.9), limestone);
    backWall.position.set(0, 2.6, -7.8);
    backWall.receiveShadow = true;
    group.add(backWall);

    for (let i = -3; i <= 3; i++) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 5.0, 12), limestone);
      col.position.set(i * 2.4, 2.5, -5.2);
      col.castShadow = true;
      group.add(col);
    }
    const architrave = new THREE.Mesh(new THREE.BoxGeometry(16.4, 0.72, 1.4), limestone);
    architrave.position.set(0, 5.3, -5.2);
    architrave.castShadow = true;
    group.add(architrave);

    // Gold decorative frieze strip
    const frieze = new THREE.Mesh(
      new THREE.BoxGeometry(16.5, 0.18, 1.46),
      new THREE.MeshStandardMaterial({ color: 0xc99c3c, metalness: 0.78, roughness: 0.28 })
    );
    frieze.position.set(0, 4.92, -5.2);
    group.add(frieze);

    // Tall brass oil lampstands (brighter in Ch 8 Light of the World!)
    const lampLeft = buildBrassLantern(-2.8, 0.04, -2.5, true);
    const lampRight = buildBrassLantern(2.8, 0.04, -2.5, true);
    group.add(lampLeft.group, lampRight.group);

    const peter = createProceduralCharacter('peter', 'Peter', 0, 'idle');
    peter.group.position.set(2.5, 0.03, 0.2);
    peter.group.rotation.y = -1.2;
    group.add(peter.group);
    npcs.push(peter);

    const john = createProceduralCharacter('disciple', 'John', 1, 'idle');
    john.group.position.set(-2.6, 0.03, 0.8);
    john.group.rotation.y = 0.9;
    group.add(john.group);
    npcs.push(john);

    const witness = createProceduralCharacter('bystander', 'Listener', 0, 'idle');
    witness.group.position.set(1.2, 0.03, -2.8);
    witness.group.rotation.y = -0.35;
    group.add(witness.group);
    npcs.push(witness);

    group.add(buildCypressTree(-9.2, -6.5, 1.25));
    group.add(buildCypressTree(9.2, -6.5, 1.25));
    addDistantHills(group, 0x9e8c70);

    let extraLight = meta.chapter === 8 ? 1.4 : 0.2;
    updateEnvironment = (elapsed) => {
      const f = 0.9 + Math.sin(elapsed * 7.2) * 0.08;
      lampLeft.light.intensity = (2.1 + extraLight) * f;
      lampRight.light.intensity = (2.1 + extraLight) * f;
      lampLeft.flame.scale.setScalar(0.95 + f * 0.14);
      lampRight.flame.scale.setScalar(0.95 + f * 0.14);
    };
    updateMiracle = (progress) => {
      extraLight = (meta.chapter === 8 ? 1.4 : 0.2) + progress * 2.6;
    };
  } else if (envType === 'siloam') {
    // ── CHAPTER 9: POOL OF SILOAM — Sight Restored ──────────────────────────
    addGroundCircle(group, '#cdb68d', 'rgba(135,112,78,0.28)', 76, 16);
    const stoneMat = new THREE.MeshStandardMaterial({ map: makeSandstoneTex('#dfd0b2', '#aa9675', 4), roughness: 0.9 });

    // Concentric stepped circular limestone basin
    for (let s = 0; s < 3; s++) {
      const step = new THREE.Mesh(
        new THREE.CylinderGeometry(4.2 - s * 0.45, 4.4 - s * 0.45, 0.14, 24),
        stoneMat
      );
      step.position.set(0, s * 0.08, -1.6);
      step.receiveShadow = true;
      group.add(step);
    }

    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x3b96b0,
      emissive: 0x165266,
      emissiveIntensity: 0.32,
      roughness: 0.1,
      metalness: 0.36,
    });
    const water = new THREE.Mesh(new THREE.CircleGeometry(2.75, 28), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, 0.25, -1.6);
    group.add(water);

    // Low courtyard stone arch backdrop
    const archLeft = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.6, 0.9), stoneMat);
    archLeft.position.set(-3.2, 1.8, -6.2);
    const archRight = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.6, 0.9), stoneMat);
    archRight.position.set(3.2, 1.8, -6.2);
    const archTop = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.75, 1.0), stoneMat);
    archTop.position.set(0, 3.85, -6.2);
    archLeft.castShadow = true;
    archRight.castShadow = true;
    archTop.castShadow = true;
    group.add(archLeft, archRight, archTop);

    const lightBurst = new THREE.PointLight(0xffebb0, 0.35, 11, 1.4);
    lightBurst.position.set(0, 1.4, -1.6);
    group.add(lightBurst);

    const healed = createProceduralCharacter('bystander', 'Healed Man', 0, 'idle');
    healed.group.position.set(2.4, 0.06, 0.6);
    healed.group.rotation.y = -1.2;
    group.add(healed.group);
    npcs.push(healed);

    const peter = createProceduralCharacter('peter', 'Peter', 0, 'idle');
    peter.group.position.set(-3.0, 0.06, 0.8);
    peter.group.rotation.y = 0.95;
    group.add(peter.group);
    npcs.push(peter);

    group.add(buildOliveTree(-7.2, -3.5, 1.1));
    group.add(buildOliveTree(7.4, -3.2, 1.15));
    addDistantHills(group, 0x9e8f71);
    addScatteredStones(group, 24, 0xb5a180);

    updateMiracle = (progress, elapsed) => {
      waterMat.emissiveIntensity = 0.32 + progress * (0.9 + Math.sin(elapsed * 3.5) * 0.2);
      lightBurst.intensity = 0.35 + progress * 3.1;
    };
  } else if (envType === 'bethany') {
    // ── CHAPTER 11: BETHANY — Hillside Tomb of Lazarus ──────────────────────
    addGroundCircle(group, '#a89371', 'rgba(104,92,62,0.3)', 78, 18);

    const rockTex = makeSandstoneTex('#a89982', '#756854', 4);
    const cliffMat = new THREE.MeshStandardMaterial({ map: rockTex, roughness: 0.95 });
    const cliffMain = new THREE.Mesh(new THREE.DodecahedronGeometry(6.8, 1), cliffMat);
    cliffMain.scale.set(2.3, 1.15, 0.95);
    cliffMain.position.set(0, 3.0, -7.8);
    cliffMain.receiveShadow = true;
    cliffMain.castShadow = true;
    group.add(cliffMain);

    const facade = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.5, 1.2), cliffMat);
    facade.position.set(0, 1.7, -3.7);
    facade.receiveShadow = true;
    facade.castShadow = true;
    group.add(facade);

    const caveOpening = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x16110d, roughness: 1.0 })
    );
    caveOpening.position.set(0, 1.1, -3.08);
    group.add(caveOpening);

    const tombGlow = new THREE.PointLight(0xffcb78, 0.25, 9, 1.6);
    tombGlow.position.set(0, 1.2, -2.6);
    group.add(tombGlow);

    const stoneSeal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.22, 1.22, 0.38, 22),
      new THREE.MeshStandardMaterial({ color: 0x8f826d, roughness: 0.94 })
    );
    stoneSeal.rotation.x = Math.PI / 2;
    stoneSeal.position.set(0, 1.15, -2.82);
    stoneSeal.castShadow = true;
    stoneSeal.receiveShadow = true;
    group.add(stoneSeal);

    for (const sx of [-4.6, 4.6]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.72, 0.55), cliffMat);
      wall.position.set(sx, 0.36, -1.6);
      wall.rotation.y = sx < 0 ? 0.35 : -0.35;
      wall.castShadow = true;
      group.add(wall);
    }

    const martha = createProceduralCharacter('martha', 'Martha', 0, 'idle');
    martha.group.position.set(-1.95, 0, 0.55);
    martha.group.rotation.y = 0.35;
    group.add(martha.group);
    npcs.push(martha);

    const mary = createProceduralCharacter('mary', 'Mary', 0, 'idle');
    mary.group.position.set(1.9, 0, 0.85);
    mary.group.rotation.y = -0.5;
    group.add(mary.group);
    npcs.push(mary);

    const peter = createProceduralCharacter('peter', 'Peter', 0, 'idle');
    peter.group.position.set(3.1, 0, 2.5);
    peter.group.rotation.y = -1.2;
    group.add(peter.group);
    npcs.push(peter);

    const mourner = createProceduralCharacter('bystander', 'Mourner', 1, 'idle');
    mourner.group.position.set(-3.3, 0, 2.3);
    mourner.group.rotation.y = 1.1;
    group.add(mourner.group);
    npcs.push(mourner);

    group.add(buildCypressTree(-5.8, -3.5, 1.25));
    group.add(buildCypressTree(6.2, -3.2, 1.15));
    group.add(buildOliveTree(-8.4, 1.6, 1.1));
    group.add(buildOliveTree(8.6, 1.2, 1.0));
    addDistantHills(group, 0x6e5e4e);
    addScatteredStones(group, 32, 0x8a7d69);

    updateMiracle = (progress, elapsed) => {
      stoneSeal.position.x = progress * 2.15;
      stoneSeal.rotation.z = -progress * Math.PI * 0.9;
      tombGlow.intensity = 0.2 + progress * (3.4 + Math.sin(elapsed * 3.0) * 0.5);
    };
  } else if (envType === 'palm_road') {
    // ── CHAPTER 12: MOUNT OF OLIVES ROAD — Triumphal Entry ──────────────────
    addGroundCircle(group, '#c8b288', 'rgba(124,108,72,0.28)', 76, 16);
    const roadTex = makeSandstoneTex('#d7c7a6', '#9e8c6a', 6);
    const road = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.08, 30),
      new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.88 })
    );
    road.position.set(0, 0.0, -4.5);
    road.receiveShadow = true;
    group.add(road);

    // Low stone walls along the cobbled road
    const wallMat = new THREE.MeshStandardMaterial({ map: makeSandstoneTex('#bfa984', '#867252', 4), roughness: 0.92 });
    for (const sx of [-3.4, 3.4]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.82, 24), wallMat);
      w.position.set(sx, 0.4, -4.5);
      w.castShadow = true;
      group.add(w);
    }

    // Scattered palm fronds along the road
    const palmMat = new THREE.MeshStandardMaterial({ color: 0x4b7438, roughness: 0.84, side: THREE.DoubleSide });
    for (let i = 0; i < 16; i++) {
      const frond = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.34), palmMat);
      frond.rotation.x = -Math.PI / 2;
      frond.rotation.z = Math.sin(i * 1.9) * 0.9;
      frond.position.set(Math.sin(i * 3.1) * 1.9, 0.06, 3.5 - i * 0.85);
      group.add(frond);
    }

    // Welcoming crowd lining the road
    const crowdDefs: Array<[Parameters<typeof createProceduralCharacter>[0], string, number, number, number]> = [
      ['mary', 'Mary', -2.4, -1.2, 1.3],
      ['bystander', 'Pilgrim', 2.4, -1.8, -1.3],
      ['peter', 'Peter', 2.2, 1.0, -1.4],
      ['disciple', 'John', -2.3, 1.8, 1.2],
    ];
    crowdDefs.forEach(([role, name, x, z, ry], idx) => {
      const c = createProceduralCharacter(role, name, idx % 2, 'idle');
      c.group.position.set(x, 0, z);
      c.group.rotation.y = ry;
      group.add(c.group);
      npcs.push(c);
    });

    group.add(buildOliveTree(-6.5, -3.5, 1.2));
    group.add(buildOliveTree(6.8, -4.2, 1.15));
    group.add(buildCypressTree(-7.2, -10.5, 1.2));
    group.add(buildCypressTree(7.4, -10.2, 1.25));
    addDistantHills(group, 0x9b8e70);

    const hosannaGlow = new THREE.PointLight(0xffdf99, 0.3, 12, 1.4);
    hosannaGlow.position.set(0, 2.2, -2.0);
    group.add(hosannaGlow);
    updateMiracle = (progress) => {
      hosannaGlow.intensity = 0.3 + progress * 2.5;
    };
  } else if (envType === 'upper_room') {
    // ── CHAPTERS 13–14: THE UPPER ROOM — Servant King & Farewell Peace ─────
    addGroundCircle(group, '#5a4a3a', 'rgba(30,22,16,0.45)', 76, 12);
    addStarfield(group);

    const floorMat = new THREE.MeshStandardMaterial({ map: makeSandstoneTex('#b59f7e', '#7c694f', 5), roughness: 0.9 });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(14, 0.14, 12), floorMat);
    floor.position.set(0, -0.02, -1.2);
    floor.receiveShadow = true;
    group.add(floor);

    const wallMat = new THREE.MeshStandardMaterial({ map: makeSandstoneTex('#cbb492', '#8f7b5e', 4), roughness: 0.92 });
    // Back wall with open archway window looking out on the night sky
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(4.5, 4.4, 0.55), wallMat);
    leftWall.position.set(-4.75, 2.2, -6.4);
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(4.5, 4.4, 0.55), wallMat);
    rightWall.position.set(4.75, 2.2, -6.4);
    const topWall = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.3, 0.55), wallMat);
    topWall.position.set(0, 3.75, -6.4);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.1, 0.55), wallMat);
    sill.position.set(0, 0.55, -6.4);
    group.add(leftWall, rightWall, topWall, sill);

    // Long wooden supper table
    const woodMat = new THREE.MeshStandardMaterial({ map: makeWoodTex(), roughness: 0.85 });
    const table = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.14, 1.45), woodMat);
    table.position.set(0, 0.82, -2.5);
    table.castShadow = true;
    table.receiveShadow = true;
    group.add(table);
    for (const lx of [-2.2, 2.2]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.8, 1.1), woodMat);
      leg.position.set(lx, 0.4, -2.5);
      group.add(leg);
    }

    // Unleavened bread & chalice
    const bread = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 12, 8),
      new THREE.MeshStandardMaterial({ color: 0xc99c58, roughness: 0.88 })
    );
    bread.scale.set(1.4, 0.45, 1.1);
    bread.position.set(-0.5, 0.96, -2.4);
    group.add(bread);

    const chalice = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.055, 0.22, 12),
      new THREE.MeshStandardMaterial({ color: 0xcda03d, metalness: 0.82, roughness: 0.24 })
    );
    chalice.position.set(0.45, 1.0, -2.4);
    group.add(chalice);

    // Bronze wash basin & linen towel in front of table
    const basin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.3, 0.22, 16),
      new THREE.MeshStandardMaterial({ color: 0x9b7038, metalness: 0.72, roughness: 0.34 })
    );
    basin.position.set(0.2, 0.14, -0.7);
    group.add(basin);
    const basinWater = new THREE.Mesh(
      new THREE.CircleGeometry(0.4, 16),
      new THREE.MeshStandardMaterial({ color: 0x4b8ea8, roughness: 0.15, metalness: 0.25 })
    );
    basinWater.rotation.x = -Math.PI / 2;
    basinWater.position.set(0.2, 0.26, -0.7);
    group.add(basinWater);
    const towel = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.06, 0.34),
      new THREE.MeshStandardMaterial({ color: 0xf4ecda, roughness: 0.95 })
    );
    towel.position.set(0.85, 0.08, -0.6);
    group.add(towel);

    const l1 = buildBrassLantern(-2.0, 0.89, -2.5, false);
    const l2 = buildBrassLantern(2.0, 0.89, -2.5, false);
    const l3 = buildBrassLantern(0, 1.1, -6.35, false);
    group.add(l1.group, l2.group, l3.group);

    const peter = createProceduralCharacter('peter', 'Peter', 0, 'idle');
    peter.group.position.set(2.3, 0.05, -0.4);
    peter.group.rotation.y = -1.2;
    group.add(peter.group);
    npcs.push(peter);

    const john = createProceduralCharacter('disciple', 'John', 1, 'idle');
    john.group.position.set(-2.4, 0.05, -0.6);
    john.group.rotation.y = 1.0;
    group.add(john.group);
    npcs.push(john);

    const thomas = createProceduralCharacter('disciple', 'Thomas', 2, 'idle');
    thomas.group.position.set(-1.3, 0.05, -3.7);
    thomas.group.rotation.y = 0.2;
    group.add(thomas.group);
    npcs.push(thomas);

    let extra = 0;
    updateEnvironment = (elapsed) => {
      const f = 0.92 + Math.sin(elapsed * 7.8) * 0.08;
      l1.light.intensity = (2.1 + extra) * f;
      l2.light.intensity = (2.1 + extra) * f;
      l3.light.intensity = (1.5 + extra * 0.5) * f;
    };
    updateMiracle = (progress) => {
      extra = progress * 2.0;
    };
  } else if (envType === 'vineyard') {
    // ── CHAPTERS 15–16: KIDRON VINEYARD — The True Vine ─────────────────────
    addGroundCircle(group, '#69724b', 'rgba(72,62,40,0.34)', 76, 16);
    addStarfield(group);

    const woodMat = new THREE.MeshStandardMaterial({ map: makeWoodTex(), roughness: 0.88 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x4b6a38, roughness: 0.85 });
    const grapeMat = new THREE.MeshStandardMaterial({ color: 0x5c2e6b, roughness: 0.45 });

    // Wooden vineyard trellis rows
    for (const tx of [-3.2, 3.2]) {
      for (const tz of [-4.2, -1.6, 1.0]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.7, 7), woodMat);
        post.position.set(tx, 1.35, tz);
        post.castShadow = true;
        group.add(post);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 6.2), woodMat);
      rail.position.set(tx, 2.65, -1.6);
      group.add(rail);

      for (let i = 0; i < 4; i++) {
        const v = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 1), leafMat);
        v.scale.set(0.95, 0.65, 1.2);
        v.position.set(tx, 2.55, -3.8 + i * 1.45);
        v.castShadow = true;
        group.add(v);

        const grapes = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), grapeMat);
        grapes.scale.set(0.8, 1.35, 0.8);
        grapes.position.set(tx + (tx < 0 ? 0.25 : -0.25), 2.1, -3.5 + i * 1.4);
        group.add(grapes);
      }
    }

    // Overhead vine arch connecting both rows
    const topArch = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.18, 0.2), woodMat);
    topArch.position.set(0, 2.7, -2.0);
    group.add(topArch);
    const l1 = buildBrassLantern(-1.6, 0.02, -2.0, true);
    const l2 = buildBrassLantern(1.6, 0.02, -2.0, true);
    group.add(l1.group, l2.group);

    const peter = createProceduralCharacter('peter', 'Peter', 0, 'idle');
    peter.group.position.set(1.8, 0, 0.8);
    peter.group.rotation.y = -1.2;
    group.add(peter.group);
    npcs.push(peter);

    const john = createProceduralCharacter('disciple', 'John', 1, 'idle');
    john.group.position.set(-1.9, 0, 0.2);
    john.group.rotation.y = 0.9;
    group.add(john.group);
    npcs.push(john);

    addDistantHills(group, 0x4b4640);
    addScatteredStones(group, 22, 0x807462);

    let glow = 0;
    updateEnvironment = (elapsed) => {
      const f = 0.92 + Math.sin(elapsed * 6.4) * 0.08;
      l1.light.intensity = (2.2 + glow) * f;
      l2.light.intensity = (2.2 + glow) * f;
    };
    updateMiracle = (progress) => {
      glow = progress * 2.2;
    };
  } else if (envType === 'garden_night') {
    // ── CHAPTERS 17–18: OLIVE GROVE / GETHSEMANE AT NIGHT ───────────────────
    addGroundCircle(group, '#544e3c', 'rgba(30,28,20,0.4)', 76, 16);
    addStarfield(group);

    // Moonlit ancient olive grove
    group.add(buildOliveTree(-4.8, -3.5, 1.35));
    group.add(buildOliveTree(5.0, -3.2, 1.28));
    group.add(buildOliveTree(-2.2, -7.2, 1.45));
    group.add(buildOliveTree(3.0, -7.5, 1.35));
    group.add(buildCypressTree(-7.6, -5.2, 1.3));
    group.add(buildCypressTree(7.8, -5.0, 1.25));

    // Low stone prayer boulder & garden wall
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x7b7162, roughness: 0.94 });
    const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), rockMat);
    boulder.scale.set(1.3, 0.72, 1.0);
    boulder.position.set(0.1, 0.38, -2.0);
    boulder.receiveShadow = true;
    group.add(boulder);

    const wall = new THREE.Mesh(new THREE.BoxGeometry(14, 0.85, 0.6), rockMat);
    wall.position.set(0, 0.42, -9.2);
    group.add(wall);

    // Warm glowing garden torches
    const t1 = buildBrassLantern(-2.8, 0, -2.2, true);
    const t2 = buildBrassLantern(2.9, 0, -2.0, true);
    group.add(t1.group, t2.group);

    const prayerBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 2.2, 14, 14, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xc2d8ff,
        transparent: true,
        opacity: 0.05,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    prayerBeam.position.set(0, 7, -1.6);
    group.add(prayerBeam);

    const peter = createProceduralCharacter('peter', 'Peter', 0, 'idle');
    peter.group.position.set(2.4, 0, 0.8);
    peter.group.rotation.y = -1.2;
    group.add(peter.group);
    npcs.push(peter);

    const john = createProceduralCharacter('disciple', 'John', 1, 'idle');
    john.group.position.set(-2.5, 0, 1.0);
    john.group.rotation.y = 1.0;
    group.add(john.group);
    npcs.push(john);

    addDistantHills(group, 0x262c3a);
    addScatteredStones(group, 28, 0x6b6254);

    updateEnvironment = (elapsed) => {
      const f = 0.9 + Math.sin(elapsed * 8.2) * 0.1;
      t1.light.intensity = 2.2 * f;
      t2.light.intensity = 2.2 * f;
    };
    updateMiracle = (progress, elapsed) => {
      (prayerBeam.material as THREE.MeshBasicMaterial).opacity =
        0.05 + progress * (0.28 + Math.sin(elapsed * 2.2) * 0.04);
    };
  } else if (envType === 'golgotha') {
    // ── CHAPTER 19: GOLGOTHA — Solemn Twilight Hilltop ──────────────────────
    addGroundCircle(group, '#7d6854', 'rgba(54,42,32,0.38)', 76, 16);

    const rockMat = new THREE.MeshStandardMaterial({ color: 0x6b5b4a, roughness: 0.96 });
    const mound = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 9.5, 0.9, 18), rockMat);
    mound.position.set(0, -0.35, -3.5);
    mound.receiveShadow = true;
    group.add(mound);

    // Reverent centered wooden cross silhouetted against the golden horizon break
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x4b3320, roughness: 0.94 });
    const crossVert = new THREE.Mesh(new THREE.BoxGeometry(0.32, 5.4, 0.28), woodMat);
    crossVert.position.set(0, 2.7, -3.5);
    crossVert.castShadow = true;
    group.add(crossVert);
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.28, 0.26), woodMat);
    crossBeam.position.set(0, 4.15, -3.5);
    crossBeam.castShadow = true;
    group.add(crossBeam);

    // Warm golden light breaking across the horizon behind the cross
    const dawnGlow = new THREE.PointLight(0xffb468, 1.2, 18, 1.2);
    dawnGlow.position.set(0, 4.2, -5.2);
    group.add(dawnGlow);

    const mary = createProceduralCharacter('mary', 'Mary', 0, 'idle');
    mary.group.position.set(-1.6, 0, -0.2);
    mary.group.rotation.y = 0.45;
    group.add(mary.group);
    npcs.push(mary);

    const john = createProceduralCharacter('disciple', 'John', 1, 'idle');
    john.group.position.set(1.8, 0, 0.1);
    john.group.rotation.y = -0.5;
    group.add(john.group);
    npcs.push(john);

    addDistantHills(group, 0x463a35);
    addScatteredStones(group, 34, 0x7a6a58);

    updateMiracle = (progress, elapsed) => {
      dawnGlow.intensity = 1.2 + progress * (3.2 + Math.sin(elapsed * 2.0) * 0.35);
    };
  } else if (envType === 'empty_tomb') {
    // ── CHAPTER 20: THE GARDEN TOMB AT DAWN — Resurrection Morning ──────────
    addGroundCircle(group, '#a89f74', 'rgba(92,108,58,0.28)', 76, 16);

    const cliffMat = new THREE.MeshStandardMaterial({ map: makeSandstoneTex('#c7b89c', '#8f7f64', 4), roughness: 0.92 });
    const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(6.4, 1), cliffMat);
    cliff.scale.set(2.2, 1.1, 0.9);
    cliff.position.set(0, 2.8, -7.8);
    group.add(cliff);

    const facade = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.6, 1.2), cliffMat);
    facade.position.set(0, 1.8, -3.7);
    group.add(facade);

    const doorway = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, 2.25),
      new THREE.MeshBasicMaterial({ color: 0xffe4aa })
    );
    doorway.position.set(0, 1.12, -3.08);
    group.add(doorway);

    // Stone seal ALREADY rolled open aside!
    const stoneSeal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.22, 1.22, 0.38, 22),
      new THREE.MeshStandardMaterial({ color: 0x9b8e78, roughness: 0.92 })
    );
    stoneSeal.rotation.x = Math.PI / 2;
    stoneSeal.position.set(2.25, 1.15, -2.82);
    stoneSeal.castShadow = true;
    group.add(stoneSeal);

    // Radiant golden resurrection dawn light pouring from the open tomb
    const tombSun = new THREE.PointLight(0xffe09c, 2.6, 16, 1.2);
    tombSun.position.set(0, 1.5, -2.2);
    group.add(tombSun);

    // Garden lily accents
    const lilyMat = new THREE.MeshStandardMaterial({ color: 0xfbf5e6, roughness: 0.65 });
    for (const [lx, lz] of [
      [-2.8, -1.6], [-2.2, -1.2], [2.9, -1.4], [3.4, -0.9], [-3.2, 1.2],
    ]) {
      const bloom = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.32, 6), lilyMat);
      bloom.rotation.x = Math.PI;
      bloom.position.set(lx, 0.42, lz);
      group.add(bloom);
    }

    const mary = createProceduralCharacter('mary', 'Mary Magdalene', 0, 'idle');
    mary.group.position.set(1.85, 0, 0.45);
    mary.group.rotation.y = -0.8;
    group.add(mary.group);
    npcs.push(mary);

    const peter = createProceduralCharacter('peter', 'Peter', 0, 'idle');
    peter.group.position.set(-2.9, 0, 1.5);
    peter.group.rotation.y = 0.85;
    group.add(peter.group);
    npcs.push(peter);

    group.add(buildOliveTree(-6.5, -2.4, 1.2));
    group.add(buildOliveTree(6.8, -2.2, 1.15));
    group.add(buildCypressTree(-5.2, -4.8, 1.25));
    group.add(buildCypressTree(5.4, -4.6, 1.2));
    addDistantHills(group, 0x9b9272);

    updateMiracle = (progress, elapsed) => {
      tombSun.intensity = 2.4 + progress * (2.6 + Math.sin(elapsed * 2.5) * 0.4);
    };
  } else {
    // ── CHAPTER 21: SEA OF GALILEE — Dawn Shore, Boat & Charcoal Fire ───────
    addGroundCircle(group, '#d6bd92', 'rgba(155,126,86,0.22)', 72, 18);

    const waterGeo = new THREE.PlaneGeometry(140, 80, 40, 24);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x3b6e8a,
      roughness: 0.16,
      metalness: 0.42,
    });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, 0.04, -44);
    water.receiveShadow = true;
    group.add(water);

    const wPos = waterGeo.attributes.position as THREE.BufferAttribute;
    const baseZ = new Float32Array(wPos.count);
    for (let i = 0; i < wPos.count; i++) baseZ[i] = wPos.getZ(i);

    const foam = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 1.4),
      new THREE.MeshBasicMaterial({ color: 0xf4ead8, transparent: true, opacity: 0.28, depthWrite: false })
    );
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(0, 0.055, -4.4);
    group.add(foam);

    const boat = new THREE.Group();
    boat.position.set(4.8, 0.22, -7.8);
    boat.rotation.y = -0.35;
    const woodMat = new THREE.MeshStandardMaterial({ map: makeWoodTex(), roughness: 0.86 });
    const darkWood = new THREE.MeshStandardMaterial({ color: 0x4b3421, roughness: 0.92 });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.58, 4.4), woodMat);
    hull.castShadow = true;
    boat.add(hull);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.48, 1.5, 4), woodMat);
    bow.rotation.set(-Math.PI / 2, Math.PI / 4, 0);
    bow.position.set(0, 0.08, -2.9);
    bow.scale.set(1, 1, 0.42);
    bow.castShadow = true;
    boat.add(bow);
    for (const bz of [-1.0, 0.2, 1.3]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 0.36), darkWood);
      bench.position.set(0, 0.28, bz);
      boat.add(bench);
    }
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 3.8, 8), darkWood);
    mast.position.set(0, 1.9, -0.3);
    mast.castShadow = true;
    boat.add(mast);
    const sailYard = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.9, 8), darkWood);
    sailYard.rotation.z = Math.PI / 2;
    sailYard.position.set(0, 3.25, -0.25);
    boat.add(sailYard);
    group.add(boat);

    const fireGroup = new THREE.Group();
    fireGroup.position.set(0.4, 0, -2.1);
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x6c6256, roughness: 0.92 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), stoneMat);
      s.position.set(Math.cos(a) * 0.62, 0.09, Math.sin(a) * 0.56);
      s.scale.set(1.2, 0.7, 1.0);
      fireGroup.add(s);
    }
    const embers = new THREE.Mesh(
      new THREE.CylinderGeometry(0.44, 0.5, 0.08, 12),
      new THREE.MeshStandardMaterial({ color: 0x2b1d16, emissive: 0xff6218, emissiveIntensity: 0.85 })
    );
    embers.position.y = 0.05;
    fireGroup.add(embers);

    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.62, 8),
      new THREE.MeshBasicMaterial({
        color: 0xffa73b,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    flame.position.y = 0.34;
    fireGroup.add(flame);

    const fireLight = new THREE.PointLight(0xff8e36, 2.2, 10, 1.5);
    fireLight.position.set(0, 0.55, 0);
    fireGroup.add(fireLight);
    group.add(fireGroup);

    const breadMat = new THREE.MeshStandardMaterial({ color: 0xc89a56, roughness: 0.88 });
    for (let i = 0; i < 3; i++) {
      const loaf = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), breadMat);
      loaf.scale.set(1.3, 0.55, 0.95);
      loaf.position.set(1.15 + i * 0.24, 0.07, -1.75 + (i % 2) * 0.16);
      group.add(loaf);
    }

    const peter = createProceduralCharacter('peter', 'Peter', 0, 'idle');
    peter.group.position.set(-1.35, 0, -1.8);
    peter.group.rotation.y = 0.85;
    group.add(peter.group);
    npcs.push(peter);

    const disc1 = createProceduralCharacter('disciple', 'John', 2, 'idle');
    disc1.group.position.set(2.35, 0, -1.4);
    disc1.group.rotation.y = -1.2;
    group.add(disc1.group);
    npcs.push(disc1);

    const disc2 = createProceduralCharacter('disciple', 'Thomas', 0, 'idle');
    disc2.group.position.set(2.85, 0, 0.8);
    disc2.group.rotation.y = -1.9;
    group.add(disc2.group);
    npcs.push(disc2);

    group.add(buildOliveTree(-8.5, 2.2, 1.15));
    group.add(buildOliveTree(9.2, 3.0, 1.0));
    addDistantHills(group, 0x766c62);
    addScatteredStones(group, 28, 0x9c907b);

    updateEnvironment = (elapsed) => {
      for (let i = 0; i < wPos.count; i++) {
        const vx = wPos.getX(i);
        const vy = wPos.getY(i);
        wPos.setZ(i, baseZ[i] + Math.sin(vx * 0.18 + elapsed * 1.35) * 0.09 + Math.cos(vy * 0.24 + elapsed * 1.05) * 0.07);
      }
      wPos.needsUpdate = true;

      boat.position.y = 0.22 + Math.sin(elapsed * 1.35) * 0.08;
      boat.rotation.z = Math.sin(elapsed * 1.0) * 0.04;
      boat.rotation.x = Math.cos(elapsed * 0.85) * 0.025;

      const flicker = 0.85 + Math.sin(elapsed * 9.5) * 0.12 + Math.cos(elapsed * 14.3) * 0.06;
      flame.scale.set(0.9 + flicker * 0.12, flicker, 0.9 + flicker * 0.12);
      fireLight.intensity = 1.9 + flicker * 0.7;
    };

    updateMiracle = (progress) => {
      fireLight.intensity = 2.1 + progress * 1.6;
      embers.material.emissiveIntensity = 0.85 + progress * 0.95;
    };
  }

  const dispose = () => {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          const std = m as THREE.MeshStandardMaterial;
          std.map?.dispose();
          m.dispose();
        });
      }
    });
  };

  return {
    group,
    jesus,
    npcs,
    walkTargetMarker,
    updateMiracle,
    updateEnvironment,
    dispose,
  };
}
