import * as THREE from 'three';

export {
  createProceduralCharacter,
  updateCharacterAnimation,
  type CharacterRole,
  type CharacterState,
  type ProceduralCharacter,
} from './three/proceduralCharacters';

export interface WhiteDoveRig {
  group: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  glowLight: THREE.PointLight;
  haloMesh: THREE.Mesh;
}

/**
 * Builds a lightweight procedural white dove (zero external .glb files)
 * used in John Chapter 1 Scene 3 ("I saw the Spirit descending from heaven like a dove").
 */
export function buildWhiteDove(): WhiteDoveRig {
  const group = new THREE.Group();
  group.name = 'white_dove';

  const featherMat = new THREE.MeshStandardMaterial({
    color: 0xfffcf5,
    emissive: 0xffe8b8,
    emissiveIntensity: 0.45,
    roughness: 0.55,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const beakMat = new THREE.MeshStandardMaterial({
    color: 0xe3b15c,
    roughness: 0.5,
  });

  // Soft body
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), featherMat);
  body.scale.set(0.82, 0.72, 1.55);
  group.add(body);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), featherMat);
  head.position.set(0, 0.09, 0.25);
  group.add(head);

  // Beak
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.08, 6), beakMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.08, 0.36);
  group.add(beak);

  // Fan tail
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 6), featherMat);
  tail.rotation.x = -Math.PI / 2;
  tail.scale.set(1.25, 1.0, 0.28);
  tail.position.set(0, 0.02, -0.34);
  group.add(tail);

  // Articulated flapping wings
  const buildWing = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.12, 0.06, 0.02);

    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.025, 0.24), featherMat);
    inner.position.set(side * 0.19, 0, -0.02);
    inner.rotation.y = side * -0.18;
    pivot.add(inner);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.36, 5), featherMat);
    tip.rotation.z = side * -Math.PI / 2;
    tip.scale.set(1.0, 1.0, 0.22);
    tip.position.set(side * 0.48, 0.01, -0.06);
    pivot.add(tip);

    return pivot;
  };

  const leftWing = buildWing(-1);
  const rightWing = buildWing(1);
  group.add(leftWing, rightWing);

  // Subtle golden radiance around the descending dove
  const haloMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.48, 16, 12),
    new THREE.MeshBasicMaterial({
      color: 0xffeba8,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  group.add(haloMesh);

  const glowLight = new THREE.PointLight(0xffe7a8, 1.8, 9, 1.5);
  glowLight.position.set(0, -0.1, 0);
  group.add(glowLight);

  return { group, leftWing, rightWing, glowLight, haloMesh };
}

/**
 * Smoothly animates the white dove flapping and hovering gently over Jesus.
 */
export function updateWhiteDove(
  dove: WhiteDoveRig,
  elapsed: number,
  descendProgress: number,
  targetX = 0,
  targetZ = -1.6
): void {
  const startY = 8.4;
  const restY = 3.15;
  const y = THREE.MathUtils.lerp(startY, restY, descendProgress) + Math.sin(elapsed * 2.4) * 0.14;
  dove.group.position.set(
    targetX + Math.sin(elapsed * 0.9) * 0.22 * (1 - descendProgress * 0.5),
    y,
    targetZ + Math.cos(elapsed * 0.7) * 0.15
  );
  const flapSpeed = THREE.MathUtils.lerp(11.5, 6.2, descendProgress);
  const flap = Math.sin(elapsed * flapSpeed) * (0.48 - descendProgress * 0.14) + 0.18;
  dove.leftWing.rotation.z = flap;
  dove.rightWing.rotation.z = -flap;
  dove.group.rotation.x = 0.12 - descendProgress * 0.08;
  dove.glowLight.intensity = 1.1 + descendProgress * (1.8 + Math.sin(elapsed * 3.2) * 0.3);
  (dove.haloMesh.material as THREE.MeshBasicMaterial).opacity = 0.12 + descendProgress * 0.28;
}
