import * as THREE from 'three';
import type { ProceduralTextures } from './textures';
import { ROCK_ARCH, fbm } from './worldMath';

export interface BoatRig {
  root: THREE.Group;
  sailPivot: THREE.Group;
  pennant: THREE.Mesh;
  lanternLight: THREE.PointLight;
  lanternBulb: THREE.Mesh;
  bowGlow: THREE.Sprite;
}

/** Composite multi-part Indonesian Outrigger Sailboat (Perahu Cadik) */
export function buildOutriggerBoat(tex: ProceduralTextures): BoatRig {
  const root = new THREE.Group();

  const teakMat = new THREE.MeshStandardMaterial({
    map: tex.teakAlbedo,
    bumpMap: tex.teakBump,
    bumpScale: 0.06,
    roughness: 0.72,
    metalness: 0.05,
  });
  const darkTimberMat = new THREE.MeshStandardMaterial({
    color: 0x3b2416,
    roughness: 0.85,
    metalness: 0.05,
  });
  const bambooMat = new THREE.MeshStandardMaterial({
    color: 0xc2a15f,
    roughness: 0.68,
    metalness: 0.02,
  });
  const accentPaintMat = new THREE.MeshStandardMaterial({
    color: 0xa43f29,
    roughness: 0.45,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xdca54a,
    roughness: 0.24,
    metalness: 0.88,
  });
  const sailMat = new THREE.MeshStandardMaterial({
    map: tex.sailAlbedo,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  // 1. Sculpted Hull (Extrude curved kayak/perahu silhouette pointing toward -Z)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, -3.55); // bow tip
  hullShape.quadraticCurveTo(1.05, -2.0, 1.15, 0.0);
  hullShape.quadraticCurveTo(1.08, 2.0, 0.42, 3.05);
  hullShape.lineTo(-0.42, 3.05);
  hullShape.quadraticCurveTo(-1.08, 2.0, -1.15, 0.0);
  hullShape.quadraticCurveTo(-1.05, -2.0, 0, -3.55);

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.85,
    bevelEnabled: true,
    bevelThickness: 0.22,
    bevelSize: 0.14,
    bevelSegments: 2,
  });
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.translate(0, 0.55, 0);
  const hullMesh = new THREE.Mesh(hullGeo, teakMat);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  root.add(hullMesh);

  // Lower keel stripe painted terracotta
  const keelGeo = new THREE.BoxGeometry(0.32, 0.42, 5.4);
  const keel = new THREE.Mesh(keelGeo, accentPaintMat);
  keel.position.set(0, -0.35, 0.05);
  root.add(keel);

  // Gunwale trim rails
  const railGeo = new THREE.BoxGeometry(0.16, 0.22, 4.9);
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(railGeo, darkTimberMat);
    rail.position.set(s * 0.98, 0.72, 0.15);
    rail.rotation.y = s * 0.06;
    rail.castShadow = true;
    root.add(rail);
  }

  // Upward curved prow horn (authentic Nusantara perahu silhouette)
  const prowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.35, -3.2),
    new THREE.Vector3(0, 1.05, -4.1),
    new THREE.Vector3(0, 2.05, -4.55),
    new THREE.Vector3(0, 2.42, -4.35),
  ]);
  const prowGeo = new THREE.TubeGeometry(prowCurve, 12, 0.14, 8, false);
  const prow = new THREE.Mesh(prowGeo, darkTimberMat);
  prow.castShadow = true;
  root.add(prow);

  // Brass finial ornament on prow tip
  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), brassMat);
  finial.position.set(0, 2.46, -4.35);
  root.add(finial);

  // Hanging bow lantern
  const lanternFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.28, 6), brassMat);
  lanternFrame.position.set(0, 1.62, -4.25);
  root.add(lanternFrame);

  const lanternBulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe49e,
    emissive: 0xffb347,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const lanternBulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), lanternBulbMat);
  lanternBulb.position.set(0, 1.62, -4.25);
  root.add(lanternBulb);

  const lanternLight = new THREE.PointLight(0xffb85c, 2.8, 16, 1.6);
  lanternLight.position.set(0, 1.7, -4.45);
  root.add(lanternLight);

  const bowGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex.softGlow,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.72,
    })
  );
  bowGlow.scale.set(1.9, 1.9, 1);
  bowGlow.position.set(0, 1.62, -4.25);
  root.add(bowGlow);

  // Curved stern tailpost
  const sternCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.45, 2.8),
    new THREE.Vector3(0, 1.15, 3.45),
    new THREE.Vector3(0, 1.8, 3.65),
  ]);
  const stern = new THREE.Mesh(new THREE.TubeGeometry(sternCurve, 8, 0.14, 8, false), darkTimberMat);
  stern.castShadow = true;
  root.add(stern);

  // Deck cabin awning & helmsman bench
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 4.0), teakMat);
  deck.position.set(0, 0.62, 0.2);
  deck.receiveShadow = true;
  root.add(deck);

  const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.1, 1.65), accentPaintMat);
  canopyRoof.position.set(0, 1.68, 1.55);
  canopyRoof.castShadow = true;
  root.add(canopyRoof);

  const postGeo = new THREE.CylinderGeometry(0.055, 0.055, 1.08, 6);
  for (const sx of [-0.6, 0.6]) {
    for (const sz of [0.85, 2.25]) {
      const post = new THREE.Mesh(postGeo, bambooMat);
      post.position.set(sx, 1.16, sz);
      root.add(post);
    }
  }

  // Twin bamboo outrigger crossbeams (cadik) & pontoons
  const beamGeo = new THREE.CylinderGeometry(0.085, 0.085, 5.9, 8);
  beamGeo.rotateZ(Math.PI / 2);
  for (const bz of [-1.2, 1.35]) {
    const beam = new THREE.Mesh(beamGeo, bambooMat);
    beam.position.set(0, 0.72, bz);
    beam.castShadow = true;
    root.add(beam);
  }

  const floatGeo = new THREE.CapsuleGeometry(0.21, 3.9, 4, 10);
  floatGeo.rotateX(Math.PI / 2);
  for (const s of [-1, 1]) {
    const pontoon = new THREE.Mesh(floatGeo, bambooMat);
    pontoon.position.set(s * 2.85, -0.02, 0.1);
    pontoon.castShadow = true;
    pontoon.receiveShadow = true;
    root.add(pontoon);

    // Outrigger vertical lashings connecting beams to pontoon
    const strutGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.76, 6);
    for (const bz of [-1.2, 1.35]) {
      const strut = new THREE.Mesh(strutGeo, darkTimberMat);
      strut.position.set(s * 2.85, 0.36, bz);
      strut.rotation.z = s * -0.14;
      root.add(strut);
    }
  }

  // Mast + angled boom + billowing sail pivot
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.135, 6.9, 10), darkTimberMat);
  mast.position.set(0, 3.85, -0.75);
  mast.castShadow = true;
  root.add(mast);

  const mastCap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), brassMat);
  mastCap.position.set(0, 7.35, -0.75);
  root.add(mastCap);

  const sailPivot = new THREE.Group();
  sailPivot.position.set(0, 1.75, -0.75);
  root.add(sailPivot);

  // Curved billowed rectangular-tapered Tanja sail geometry
  const sailGeo = new THREE.PlaneGeometry(4.35, 4.75, 10, 10);
  const sPos = sailGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const sx = sPos.getX(i); // -2.175..2.175
    const sy = sPos.getY(i); // -2.375..2.375
    // Gentle forward belly (wind billowing toward -Z)
    const nx = sx / 2.175;
    const ny = sy / 2.375;
    const belly = (1 - nx * nx * 0.65) * (1 - ny * ny * 0.55) * 0.85;
    // Slight classic Nusantara trapezoidal taper at top
    const taper = 1 - (ny + 1) * 0.11;
    sPos.setX(i, sx * taper);
    sPos.setZ(i, -belly);
  }
  sailGeo.computeVertexNormals();

  const sailMesh = new THREE.Mesh(sailGeo, sailMat);
  sailMesh.position.set(0, 2.55, 0.15);
  sailMesh.rotation.x = -0.06;
  sailMesh.castShadow = true;
  sailMesh.receiveShadow = true;
  sailPivot.add(sailMesh);

  // Top & bottom bamboo spars
  const sparGeo = new THREE.CylinderGeometry(0.06, 0.06, 4.5, 8);
  sparGeo.rotateZ(Math.PI / 2);
  const topSpar = new THREE.Mesh(sparGeo, bambooMat);
  topSpar.position.set(0, 4.92, 0.25);
  topSpar.scale.set(0.84, 1, 1);
  sailPivot.add(topSpar);

  const botSpar = new THREE.Mesh(sparGeo, bambooMat);
  botSpar.position.set(0, 0.18, -0.05);
  sailPivot.add(botSpar);

  // Fluttering crimson pennant ribbon at masthead
  const penGeo = new THREE.PlaneGeometry(1.75, 0.42, 6, 1);
  penGeo.translate(0.875, 0, 0);
  const penMat = new THREE.MeshStandardMaterial({
    color: 0xd04b30,
    emissive: 0x3b0f08,
    roughness: 0.75,
    side: THREE.DoubleSide,
  });
  const pennant = new THREE.Mesh(penGeo, penMat);
  pennant.position.set(0, 7.12, -0.75);
  pennant.rotation.y = Math.PI / 2;
  root.add(pennant);

  // Taut hemp rigging stays connecting masthead to bow, stern, and outrigger beams
  const ropeMat = new THREE.LineBasicMaterial({ color: 0xbda176, transparent: true, opacity: 0.72 });
  const mastTop = new THREE.Vector3(0, 6.95, -0.75);
  const rigAnchors = [
    new THREE.Vector3(0, 1.5, -3.95), // forestay to bow
    new THREE.Vector3(0, 1.55, 3.35), // backstay to stern
    new THREE.Vector3(-2.65, 0.75, -0.4), // port shroud to cadik
    new THREE.Vector3(2.65, 0.75, -0.4), // starboard shroud to cadik
  ];
  rigAnchors.forEach((end) => {
    const geo = new THREE.BufferGeometry().setFromPoints([mastTop, end]);
    root.add(new THREE.Line(geo, ropeMat));
  });

  // Carved wooden stern steering rudder blade
  const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 0.72), darkTimberMat);
  rudder.position.set(0, 0.05, 3.25);
  root.add(rudder);

  return {
    root,
    sailPivot,
    pennant,
    lanternLight,
    lanternBulb,
    bowGlow,
  };
}

export interface BeaconRig {
  group: THREE.Group;
  core: THREE.Mesh;
  beam: THREE.Mesh;
  halo: THREE.Sprite;
  smokeRing: THREE.Mesh;
  pointLight: THREE.PointLight;
  lit: boolean;
  lightLerp: number;
}

/** Composite stepped Candi-style Ancient Sea Beacon (Suar Kuno) */
export function buildCandiBeacon(tex: ProceduralTextures): BeaconRig {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    map: tex.candiAlbedo,
    bumpMap: tex.candiBump,
    bumpScale: 0.12,
    roughness: 0.9,
    metalness: 0.04,
  });
  const darkStoneMat = new THREE.MeshStandardMaterial({
    color: 0x49453e,
    roughness: 0.92,
    metalness: 0.05,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9a145,
    roughness: 0.25,
    metalness: 0.88,
  });

  // 3 stepped stone plinths grounded at y=0 (extend slightly below to seat into sloped hills)
  const base0 = new THREE.Mesh(new THREE.BoxGeometry(9.6, 5.2, 9.6), darkStoneMat);
  base0.position.y = -1.1;
  base0.castShadow = true;
  base0.receiveShadow = true;
  group.add(base0);

  const base1 = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.8, 7.2), stoneMat);
  base1.position.y = 2.8;
  base1.castShadow = true;
  base1.receiveShadow = true;
  group.add(base1);

  const base2 = new THREE.Mesh(new THREE.BoxGeometry(5.1, 2.6, 5.1), stoneMat);
  base2.position.y = 5.5;
  base2.castShadow = true;
  base2.receiveShadow = true;
  group.add(base2);

  // Corner spire finials on platform
  const cornerGeo = new THREE.ConeGeometry(0.65, 2.2, 4);
  for (const sx of [-2.8, 2.8]) {
    for (const sz of [-2.8, 2.8]) {
      const finial = new THREE.Mesh(cornerGeo, darkStoneMat);
      finial.position.set(sx, 5.2, sz);
      finial.rotation.y = Math.PI / 4;
      finial.castShadow = true;
      group.add(finial);
    }
  }

  // Four open pillars framing the floating Sun Core
  const pillarGeo = new THREE.CylinderGeometry(0.38, 0.48, 5.6, 8);
  for (const sx of [-1.7, 1.7]) {
    for (const sz of [-1.7, 1.7]) {
      const pillar = new THREE.Mesh(pillarGeo, stoneMat);
      pillar.position.set(sx, 9.6, sz);
      pillar.castShadow = true;
      group.add(pillar);
    }
  }

  // Tiered Meru roof eaves
  const eave1 = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.75, 5.4), darkStoneMat);
  eave1.position.y = 12.6;
  eave1.castShadow = true;
  group.add(eave1);

  const eave2 = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.9, 3.6), stoneMat);
  eave2.position.y = 13.7;
  eave2.castShadow = true;
  group.add(eave2);

  const brassCrown = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.6, 8), brassMat);
  brassCrown.position.y = 15.5;
  brassCrown.castShadow = true;
  group.add(brassCrown);

  // Central floating crystal core (starts dim amber ember, blazes golden when lit)
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xffd088,
    emissive: 0xff9b33,
    emissiveIntensity: 0.7,
    roughness: 0.15,
    metalness: 0.5,
  });
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.25, 0), coreMat);
  core.position.y = 9.6;
  group.add(core);

  // Unlit vertical ember guide ring (subtle rising ring so player can spot unlit shrines)
  const smokeRingMat = new THREE.MeshBasicMaterial({
    color: 0xffd6a0,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const smokeRing = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.16, 8, 24), smokeRingMat);
  smokeRing.rotation.x = Math.PI / 2;
  smokeRing.position.y = 17.5;
  group.add(smokeRing);

  // Tall additive sky beam (visible from anywhere in the open world once lit!)
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffcf6e,
    transparent: true,
    opacity: 0.12, // faint beckoning wisp before lit
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.8, 130, 12, 1, true), beamMat);
  beam.position.y = 74;
  group.add(beam);

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex.softGlow,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.45,
    })
  );
  halo.position.y = 9.8;
  halo.scale.set(9, 9, 1);
  group.add(halo);

  const pointLight = new THREE.PointLight(0xffb852, 1.5, 42, 1.4);
  pointLight.position.y = 10.5;
  group.add(pointLight);

  return {
    group,
    core,
    beam,
    halo,
    smokeRing,
    pointLight,
    lit: false,
    lightLerp: 0,
  };
}

/** Wooden harbor pier & thatched stilt pavilion at Pulau Mercusuar */
export function buildHarborDock(tex: ProceduralTextures): THREE.Group {
  const dock = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: tex.teakAlbedo,
    bumpMap: tex.teakBump,
    bumpScale: 0.08,
    roughness: 0.85,
  });
  const thatchMat = new THREE.MeshStandardMaterial({
    color: 0x8f6b3a,
    roughness: 0.95,
  });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xffe49e,
    emissive: 0xffa838,
    emissiveIntensity: 1.8,
    roughness: 0.3,
  });

  // Pier walkway deck extending outward over shallow turquoise water
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.32, 18), woodMat);
  deck.position.set(0, 1.45, 7);
  deck.castShadow = true;
  deck.receiveShadow = true;
  dock.add(deck);

  // End mooring platform
  const endPlat = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.35, 5.2), woodMat);
  endPlat.position.set(0, 1.45, 16.5);
  endPlat.castShadow = true;
  endPlat.receiveShadow = true;
  dock.add(endPlat);

  // Vertical timber pilings planted deep into seabed
  const postGeo = new THREE.CylinderGeometry(0.22, 0.25, 6.2, 8);
  for (const z of [1, 6, 11, 15.5, 18.2]) {
    for (const x of [-1.85, 1.85]) {
      const p = new THREE.Mesh(postGeo, woodMat);
      p.position.set(x, -0.45, z);
      p.castShadow = true;
      dock.add(p);
    }
  }

  // Mooring lantern posts at pier tip
  for (const x of [-3.4, 3.4]) {
    const lpost = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 4.2, 6), woodMat);
    lpost.position.set(x, 2.5, 18.2);
    dock.add(lpost);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), lanternMat);
    bulb.position.set(x, 4.65, 18.2);
    dock.add(bulb);
  }

  // Thatched stilt pavilion near shoreward side of pier
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 2.8, 4), thatchMat);
  roof.position.set(0, 5.2, 1.2);
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  dock.add(roof);

  for (const sx of [-1.9, 1.9]) {
    for (const sz of [-0.8, 3.2]) {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.2, 6), woodMat);
      st.position.set(sx, 2.9, sz);
      dock.add(st);
    }
  }

  return dock;
}

/** Towering organic stratified sea arch with wet volcanic rock PBR & mossy ledges */
export function buildRockArch(tex: ProceduralTextures): THREE.Group {
  const arch = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({
    map: tex.rockAlbedo,
    bumpMap: tex.rockBump,
    bumpScale: 0.45,
    color: 0x9b968d,
    roughness: 0.86,
    metalness: 0.08,
  });
  const wetBaseMat = new THREE.MeshStandardMaterial({
    map: tex.rockAlbedo,
    bumpMap: tex.rockBump,
    bumpScale: 0.35,
    color: 0x454642,
    roughness: 0.34, // Wet sea-spray sheen near waterline
    metalness: 0.16,
  });
  const mossMat = new THREE.MeshStandardMaterial({
    map: tex.frondAlbedo,
    color: 0x5c8c4c,
    roughness: 0.92,
  });

  // Smooth sculpted natural arch spanning ROCK_ARCH.span with wider clearance
  const archCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-ROCK_ARCH.span * 0.54, -5, 0),
    new THREE.Vector3(-ROCK_ARCH.span * 0.50, ROCK_ARCH.height * 0.55, 0.35),
    new THREE.Vector3(-ROCK_ARCH.span * 0.22, ROCK_ARCH.height, -0.25),
    new THREE.Vector3(ROCK_ARCH.span * 0.22, ROCK_ARCH.height * 0.96, 0.25),
    new THREE.Vector3(ROCK_ARCH.span * 0.50, ROCK_ARCH.height * 0.55, -0.35),
    new THREE.Vector3(ROCK_ARCH.span * 0.54, -5, 0),
  ]);
  const archGeo = new THREE.TubeGeometry(archCurve, 44, 3.35, 16, false);
  const pos = archGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n1 = (fbm(vx * 0.18 + 3, vy * 0.18 + vz * 0.18, 3) - 0.5) * 1.95;
    const n2 = Math.sin(vy * 0.65) * 0.35; // Geological horizontal strata ridges
    const flare = vy < 3.5 ? 1 + (3.5 - Math.max(-2, vy)) * 0.08 : 1;
    pos.setXYZ(i, vx + n1 * 0.55 * flare, vy + n1 * 0.38, (vz + n1 * 0.72 + n2) * flare);
  }
  archGeo.computeVertexNormals();

  const spanMesh = new THREE.Mesh(archGeo, rockMat);
  spanMesh.castShadow = true;
  spanMesh.receiveShadow = true;
  arch.add(spanMesh);

  // Wet tide-line buttress boulders around exact pillar bases
  for (const side of [-1, 1]) {
    const bx = side * ROCK_ARCH.span * 0.54;
    const baseBoulder = new THREE.Mesh(new THREE.SphereGeometry(3.6, 18, 12), wetBaseMat);
    baseBoulder.position.set(bx, 0.2, 0);
    baseBoulder.scale.set(1.05, 0.85, 1.15);
    baseBoulder.receiveShadow = true;
    arch.add(baseBoulder);

    // Subtle hanging foam ring right at sea level around each pillar
    const sprayRing = new THREE.Mesh(
      new THREE.RingGeometry(3.3, 4.9, 24),
      new THREE.MeshBasicMaterial({
        color: 0xdff2f6,
        transparent: true,
        opacity: 0.26,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    sprayRing.rotation.x = -Math.PI / 2;
    sprayRing.position.set(bx, 0.38, 0);
    arch.add(sprayRing);
  }

  // Lush mossy crest vegetation along the top ridge of the arch
  for (let i = 0; i < 11; i++) {
    const t = 0.2 + (i / 10) * 0.6;
    const p = archCurve.getPoint(t);
    const bush = new THREE.Mesh(new THREE.SphereGeometry(2.15 + (i % 3) * 0.45, 12, 8), mossMat);
    bush.position.set(p.x + Math.sin(i * 2.1) * 0.6, p.y + 2.8, p.z + Math.cos(i * 1.7) * 0.6);
    bush.scale.set(1.35, 0.58, 1.15);
    bush.castShadow = true;
    arch.add(bush);
  }

  arch.position.set(ROCK_ARCH.x, 0, ROCK_ARCH.z);
  arch.rotation.y = ROCK_ARCH.angle;
  return arch;
}

/** Instanced tropical palm trees with veined frond PBR textures */
export function buildPalmInstancedParts(
  transforms: { x: number; y: number; z: number; scale: number; rotY: number; tilt: number }[],
  tex?: ProceduralTextures
): { trunks: THREE.InstancedMesh; fronds: THREE.InstancedMesh } {
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.5, 0),
    new THREE.Vector3(0.42, 2.6, 0),
    new THREE.Vector3(0.95, 5.5, 0),
  ]);
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 10, 0.24, 8, false);
  const trunkMat = new THREE.MeshStandardMaterial({
    map: tex?.rockBump,
    color: 0x765539,
    roughness: 0.92,
  });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, transforms.length);
  trunks.castShadow = true;
  trunks.receiveShadow = true;

  const frondsPerTree = 8;
  const frondGeo = new THREE.PlaneGeometry(0.95, 3.6, 3, 6);
  frondGeo.rotateX(Math.PI / 2);
  frondGeo.translate(0, 0, 1.8);
  const fp = frondGeo.attributes.position;
  for (let i = 0; i < fp.count; i++) {
    const fz = fp.getZ(i);
    const fx = fp.getX(i);
    const taper = 1 - Math.pow(Math.max(0, (fz - 0.8) / 2.8), 1.6) * 0.82;
    fp.setX(i, fx * taper);
    fp.setY(i, fp.getY(i) - fz * fz * 0.14 - Math.abs(fx) * 0.18);
  }
  frondGeo.computeVertexNormals();

  const frondMat = new THREE.MeshStandardMaterial({
    map: tex?.frondAlbedo,
    color: 0xffffff,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  const fronds = new THREE.InstancedMesh(frondGeo, frondMat, transforms.length * frondsPerTree);
  fronds.castShadow = true;

  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  let fi = 0;

  for (let i = 0; i < transforms.length; i++) {
    const t = transforms[i];
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(t.tilt * 0.4, t.rotY, t.tilt * 0.2);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    const tipLocal = new THREE.Vector3(0.95, 5.5, 0).multiplyScalar(t.scale);
    tipLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), t.rotY);

    const tintH = 0.28 + Math.sin(i * 1.73) * 0.03;
    const tintS = 0.36 + Math.cos(i * 2.11) * 0.08;
    const tintL = 0.34 + Math.sin(i * 0.91) * 0.05;

    for (let f = 0; f < frondsPerTree; f++) {
      dummy.position.set(t.x + tipLocal.x, t.y + tipLocal.y, t.z + tipLocal.z);
      dummy.rotation.set(-0.28 + (f % 2) * 0.24, t.rotY + (f / frondsPerTree) * Math.PI * 2, 0);
      dummy.scale.setScalar(t.scale * (0.9 + (f % 2) * 0.16));
      dummy.updateMatrix();
      fronds.setMatrixAt(fi, dummy.matrix);
      c.setHSL(tintH, tintS, tintL + (f % 2) * 0.04);
      fronds.setColorAt(fi, c);
      fi++;
    }
  }

  trunks.instanceMatrix.needsUpdate = true;
  trunks.computeBoundingSphere();
  fronds.instanceMatrix.needsUpdate = true;
  if (fronds.instanceColor) fronds.instanceColor.needsUpdate = true;
  fronds.computeBoundingSphere();

  return { trunks, fronds };
}

/** Lush smooth-shaded multi-cluster rainforest canopy trees */
export function buildCanopyTrees(
  transforms: { x: number; y: number; z: number; scale: number; rotY: number; dark?: boolean }[],
  tex?: ProceduralTextures
): { trunks: THREE.InstancedMesh; crowns: THREE.InstancedMesh } {
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.36, 3.4, 8);
  trunkGeo.translate(0, 1.5, 0);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x4f3926,
    roughness: 0.94,
  });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, transforms.length);
  trunks.castShadow = true;

  // Smooth organic displaced foliage sphere (zero harsh low-poly facets!)
  const crownGeo = new THREE.SphereGeometry(1.65, 12, 9);
  const cp = crownGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const vx = cp.getX(i);
    const vy = cp.getY(i);
    const vz = cp.getZ(i);
    const n = 0.85 + fbm(vx * 0.9 + 1.2, vy * 0.9 + vz * 0.9, 2) * 0.34;
    cp.setXYZ(i, vx * n, vy * n * 0.72, vz * n);
  }
  crownGeo.computeVertexNormals();

  const crownMat = new THREE.MeshStandardMaterial({
    map: tex?.frondAlbedo,
    bumpMap: tex?.terrainMicroBump,
    bumpScale: 0.14,
    color: 0xffffff,
    roughness: 0.88,
  });
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, transforms.length * 3);
  crowns.castShadow = true;
  crowns.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  for (let i = 0; i < transforms.length; i++) {
    const t = transforms[i];
    dummy.position.set(t.x, t.y - 0.3, t.z);
    dummy.rotation.set(0, t.rotY, 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    const hBase = t.dark ? 0.32 : 0.27 + (i % 5) * 0.015;
    const sBase = t.dark ? 0.28 : 0.36;
    const lBase = t.dark ? 0.24 : 0.32;

    // 3 overlapping organic foliage boughs per tree
    const offsets = [
      [0, 3.0, 0, 1.18, 0.88],
      [0.85, 3.6, 0.45, 0.82, 0.75],
      [-0.75, 3.9, -0.45, 0.76, 0.72],
    ];
    offsets.forEach(([ox, oy, oz, sx, sy], oi) => {
      dummy.position.set(t.x + ox * t.scale, t.y + oy * t.scale, t.z + oz * t.scale);
      dummy.rotation.set(0, t.rotY + oi * 1.1, 0);
      dummy.scale.set(t.scale * sx, t.scale * sy, t.scale * sx);
      dummy.updateMatrix();
      crowns.setMatrixAt(i * 3 + oi, dummy.matrix);
      c.setHSL(hBase + oi * 0.012, sBase, lBase + oi * 0.04);
      crowns.setColorAt(i * 3 + oi, c);
    });
  }

  trunks.instanceMatrix.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  crowns.computeBoundingSphere();

  return { trunks, crowns };
}

/** Graceful V-wing seabird mesh for soaring ambient life */
export function buildSeagull(): { group: THREE.Group; wingL: THREE.Mesh; wingR: THREE.Mesh } {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xf7f1e3, roughness: 0.7 });
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.9, 6), mat);
  body.rotation.x = Math.PI / 2;
  group.add(body);

  const wGeo = new THREE.BoxGeometry(1.15, 0.05, 0.32);
  const wLGeo = wGeo.clone();
  wLGeo.translate(-0.575, 0, 0);
  const wingL = new THREE.Mesh(wLGeo, mat);
  group.add(wingL);

  const wRGeo = wGeo.clone();
  wRGeo.translate(0.575, 0, 0);
  const wingR = new THREE.Mesh(wRGeo, mat);
  group.add(wingR);

  return { group, wingL, wingR };
}

export interface KakekRig {
  group: THREE.Group;
  rightArm: THREE.Group;
  lanternLight: THREE.PointLight;
}

/** Stylized Indonesian elder (Kakek) wearing woven caping hat & holding glowing beacon lantern */
export function buildKakekFigure(): KakekRig {
  const group = new THREE.Group();

  const robeMat = new THREE.MeshStandardMaterial({ color: 0x3b3532, roughness: 0.92 });
  const shawlMat = new THREE.MeshStandardMaterial({ color: 0x8d4029, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x9b6b47, roughness: 0.78 });
  const capingMat = new THREE.MeshStandardMaterial({ color: 0xc8a464, roughness: 0.88 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x4c301c, roughness: 0.9 });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe6ad48,
    roughness: 0.25,
    metalness: 0.86,
  });

  // Grounded sarong robe body
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.56, 1.55, 10), robeMat);
  body.position.y = 0.78;
  body.castShadow = true;
  group.add(body);

  // Shoulders & woven batik shawl
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.92, 10), shawlMat);
  torso.position.y = 1.65;
  torso.castShadow = true;
  group.add(torso);

  // Head & silver beard accent
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.29, 12, 10), skinMat);
  head.position.y = 2.34;
  head.castShadow = true;
  group.add(head);

  const beard = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.34, 7),
    new THREE.MeshStandardMaterial({ color: 0xd8d3c8, roughness: 0.9 })
  );
  beard.rotation.x = Math.PI;
  beard.position.set(0, 2.08, 0.19);
  group.add(beard);

  // Iconic conical woven caping hat
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.76, 0.42, 14), capingMat);
  hat.position.y = 2.66;
  hat.castShadow = true;
  group.add(hat);

  // Right arm holding staff + glowing brass lantern
  const rightArm = new THREE.Group();
  rightArm.position.set(0.44, 1.95, 0.08);
  const armMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.78, 8), robeMat);
  armMesh.position.set(0.05, -0.32, 0.16);
  armMesh.rotation.x = -0.65;
  rightArm.add(armMesh);

  const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 2.4, 6), woodMat);
  staff.position.set(0.08, -0.1, 0.52);
  rightArm.add(staff);

  const lanternCage = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.3, 6), brassMat);
  lanternCage.position.set(0.08, 1.05, 0.72);
  rightArm.add(lanternCage);

  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 8, 8),
    new THREE.MeshStandardMaterial({
      color: 0xfff0b2,
      emissive: 0xffb347,
      emissiveIntensity: 2.6,
    })
  );
  bulb.position.copy(lanternCage.position);
  rightArm.add(bulb);

  const lanternLight = new THREE.PointLight(0xffb852, 4.5, 18, 1.4);
  lanternLight.position.copy(lanternCage.position);
  rightArm.add(lanternLight);

  group.add(rightArm);

  return { group, rightArm, lanternLight };
}

export interface BataraRig {
  group: THREE.Group;
  eyePivot: THREE.Group;
  eyeGlow: THREE.Sprite;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  eyeLight: THREE.PointLight;
}

/** Colossal one-eyed sea deity — Batara Kelam */
export function buildBataraKelam(tex: ProceduralTextures): BataraRig {
  const group = new THREE.Group();

  const basaltMat = new THREE.MeshStandardMaterial({
    map: tex.rockAlbedo,
    bumpMap: tex.rockBump,
    bumpScale: 0.65,
    color: 0x2c303c,
    roughness: 0.42, // Wet glossy storm-drenched basalt
    metalness: 0.24,
  });
  const reefMat = new THREE.MeshStandardMaterial({
    map: tex.rockAlbedo,
    bumpMap: tex.rockBump,
    bumpScale: 0.45,
    color: 0x3b4052,
    roughness: 0.52,
    metalness: 0.22,
  });
  const emberTrimMat = new THREE.MeshStandardMaterial({
    color: 0x451a1d,
    emissive: 0xa82e18,
    emissiveIntensity: 0.9,
    roughness: 0.55,
  });

  // 1. Towering sculpted mountain-like torso rising out of the sea
  const torsoGeo = new THREE.CylinderGeometry(8.5, 16.0, 34, 24, 6);
  const tp = torsoGeo.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    const vx = tp.getX(i);
    const vy = tp.getY(i);
    const vz = tp.getZ(i);
    const n = (fbm(vx * 0.14, vy * 0.14 + vz * 0.14, 3) - 0.5) * 3.6;
    tp.setXYZ(i, vx + n, vy, vz + n * 0.85);
  }
  torsoGeo.computeVertexNormals();
  const torso = new THREE.Mesh(torsoGeo, basaltMat);
  torso.position.y = 14;
  group.add(torso);

  // Broad smooth-craggy shoulders
  for (const s of [-1, 1]) {
    const shoulderGeo = new THREE.SphereGeometry(8.6, 18, 14);
    const sp = shoulderGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const n = 0.86 + fbm(sp.getX(i) * 0.25 + s, sp.getY(i) * 0.25, 2) * 0.28;
      sp.setXYZ(i, sp.getX(i) * n, sp.getY(i) * n, sp.getZ(i) * n);
    }
    shoulderGeo.computeVertexNormals();
    const shoulder = new THREE.Mesh(shoulderGeo, reefMat);
    shoulder.position.set(s * 12, 22, -1);
    shoulder.scale.set(1.25, 0.9, 1.0);
    group.add(shoulder);

    // Jagged back coral spires
    const spine = new THREE.Mesh(new THREE.ConeGeometry(2.6, 13.5, 8), basaltMat);
    spine.position.set(s * 7.5, 30, -5);
    spine.rotation.set(-0.25, 0, s * -0.45);
    group.add(spine);
  }

  // Horned ancient crown head
  const headGeo = new THREE.SphereGeometry(8.8, 22, 18);
  const hp = headGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const n = 0.9 + fbm(hp.getX(i) * 0.2 + 3, hp.getY(i) * 0.2, 2) * 0.22;
    hp.setXYZ(i, hp.getX(i) * n, hp.getY(i) * n, hp.getZ(i) * n);
  }
  headGeo.computeVertexNormals();
  const head = new THREE.Mesh(headGeo, basaltMat);
  head.position.set(0, 31, 2);
  head.scale.set(1.05, 1.15, 0.95);
  group.add(head);

  // Sweeping twin sea-horns forming an unforgettable silhouette against the frozen sunset
  const hornCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-6, 36, 1),
    new THREE.Vector3(-12.5, 42, -0.5),
    new THREE.Vector3(-14.5, 51, 2.5),
  ]);
  const hornL = new THREE.Mesh(new THREE.TubeGeometry(hornCurveL, 12, 1.75, 7, false), reefMat);
  group.add(hornL);

  const hornCurveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(6, 36, 1),
    new THREE.Vector3(12.5, 42, -0.5),
    new THREE.Vector3(14.5, 51, 2.5),
  ]);
  const hornR = new THREE.Mesh(new THREE.TubeGeometry(hornCurveR, 12, 1.75, 7, false), reefMat);
  group.add(hornR);

  // Forehead temple crest ring
  const brow = new THREE.Mesh(new THREE.TorusGeometry(6.2, 1.05, 6, 12, Math.PI), emberTrimMat);
  brow.position.set(0, 31.2, 8.2);
  brow.rotation.x = 0.2;
  group.add(brow);

  // 2. Iconic glowing single crimson-amber eye
  const eyePivot = new THREE.Group();
  eyePivot.position.set(0, 31.2, 9.2);
  group.add(eyePivot);

  const sclera = new THREE.Mesh(
    new THREE.SphereGeometry(3.4, 16, 14),
    new THREE.MeshStandardMaterial({
      color: 0xffd28a,
      emissive: 0xff5a26,
      emissiveIntensity: 3.1,
      roughness: 0.12,
    })
  );
  sclera.scale.set(1.18, 0.85, 0.65);
  eyePivot.add(sclera);

  const pupil = new THREE.Mesh(
    new THREE.SphereGeometry(1.55, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0x1a0808 })
  );
  pupil.position.z = 1.9;
  pupil.scale.set(0.42, 1.28, 0.45); // vertical slit deity eye
  eyePivot.add(pupil);

  const eyeGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex.softGlow,
      color: 0xff5c2b,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.92,
    })
  );
  eyeGlow.scale.set(22, 18, 1);
  eyeGlow.position.z = 2.4;
  eyePivot.add(eyeGlow);

  const eyeLight = new THREE.PointLight(0xff4e22, 18, 120, 1.2);
  eyeLight.position.z = 6;
  eyePivot.add(eyeLight);

  // 3. Grasping colossal arms / claw-waves
  const buildArm = (side: number) => {
    const arm = new THREE.Group();
    arm.position.set(side * 16, 19, 2);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.8, 18, 7), basaltMat);
    upper.position.set(side * 2, -6, 4);
    upper.rotation.set(0.65, 0, side * -0.22);
    arm.add(upper);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 3.0, 16, 7), reefMat);
    forearm.position.set(side * 4, -12, 13);
    forearm.rotation.set(1.15, 0, side * -0.1);
    arm.add(forearm);

    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.95, 5.5, 5), emberTrimMat);
      claw.position.set(side * 4 + c * 2.1, -15, 21.5);
      claw.rotation.x = 1.45;
      arm.add(claw);
    }
    return arm;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  group.add(leftArm, rightArm);

  return { group, eyePivot, eyeGlow, leftArm, rightArm, eyeLight };
}

export interface BellRig {
  group: THREE.Group;
  halo: THREE.Sprite;
  bellMesh: THREE.Mesh;
}

/** Gleaming brass temple bell left behind by Kakek (Lonceng Pembohong) */
export function buildKakekBell(tex: ProceduralTextures): BellRig {
  const group = new THREE.Group();

  const pts = [
    new THREE.Vector2(0.0, 0.9),
    new THREE.Vector2(0.28, 0.85),
    new THREE.Vector2(0.45, 0.55),
    new THREE.Vector2(0.62, 0.12),
    new THREE.Vector2(0.86, -0.35),
    new THREE.Vector2(0.98, -0.58),
    new THREE.Vector2(0.85, -0.62),
  ];
  const bellGeo = new THREE.LatheGeometry(pts, 20);
  const bellMat = new THREE.MeshStandardMaterial({
    color: 0xe8b24c,
    emissive: 0x7a4810,
    emissiveIntensity: 0.75,
    roughness: 0.22,
    metalness: 0.9,
    side: THREE.DoubleSide,
  });
  const bellMesh = new THREE.Mesh(bellGeo, bellMat);
  group.add(bellMesh);

  const clapper = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xfff0b2, emissive: 0xffb347, emissiveIntensity: 2.2 })
  );
  clapper.position.y = -0.58;
  group.add(clapper);

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex.softGlow,
      color: 0xffd268,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.85,
    })
  );
  halo.scale.set(4.5, 4.5, 1);
  group.add(halo);

  return { group, halo, bellMesh };
}

/** Towering animated Black Tide wall shader mesh advancing behind the player */
export function buildBlackTideWall(): { mesh: THREE.Mesh; mat: THREE.ShaderMaterial } {
  const geo = new THREE.PlaneGeometry(240, 42, 72, 20);
  // Gently arc forward toward the flanks so it feels like it's swallowing the world
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const bend = (x * x) * 0.0028;
    const curl = Math.pow(Math.max(0, (y + 21) / 42), 2.2) * 14.5;
    pos.setZ(i, bend + curl);
  }
  geo.computeVertexNormals();

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    side: THREE.DoubleSide,
    transparent: true,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vCrest;
      void main() {
        vUv = uv;
        vec3 p = position;
        float surge = sin(p.x * 0.08 + uTime * 3.1) * 2.4 + cos(p.x * 0.19 - uTime * 4.2) * 1.4;
        p.y += surge * smoothstep(0.1, 0.9, uv.y);
        p.z += sin(p.x * 0.11 + uTime * 2.7 + uv.y * 4.0) * 1.9;
        vCrest = uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vCrest;
      void main() {
        float n = sin(vUv.x * 38.0 + uTime * 3.2) * cos(vUv.y * 14.0 - uTime * 2.1);
        vec3 abyss = vec3(0.03, 0.03, 0.06);
        vec3 darkIndigo = vec3(0.11, 0.07, 0.18);
        vec3 emberRim = vec3(0.88, 0.34, 0.19);
        vec3 col = mix(abyss, darkIndigo, smoothstep(0.0, 0.72, vCrest));
        float foam = smoothstep(0.76, 0.99, vCrest + n * 0.09);
        col = mix(col, emberRim * 1.15, foam * 0.78);
        float alpha = smoothstep(0.0, 0.08, vCrest) * (1.0 - smoothstep(0.95, 1.0, vCrest) * 0.35);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  return { mesh, mat };
}

/** Realistic floating teak buoy-lantern gate with subtle shimmering sea-current ribbon */
export function buildCurrentGate(tex: ProceduralTextures): THREE.Group {
  const group = new THREE.Group();

  const woodMat = new THREE.MeshStandardMaterial({
    map: tex.teakAlbedo,
    bumpMap: tex.teakBump,
    bumpScale: 0.08,
    color: 0x6b452a,
    roughness: 0.82,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xdca446,
    roughness: 0.28,
    metalness: 0.88,
  });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a0,
    emissive: 0xffa638,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });

  // Delicate translucent seafoam-gold guide thread arching softly high above boat
  const threadMat = new THREE.MeshBasicMaterial({
    color: 0x5be3d4,
    transparent: true,
    opacity: 0.26,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const arch = new THREE.Mesh(new THREE.TorusGeometry(9.4, 0.095, 8, 42, Math.PI), threadMat);
  arch.position.y = 1.6;
  group.add(arch);

  // Subtle glowing floating water guide bar at sea level
  const waterStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 0.85),
    new THREE.MeshBasicMaterial({
      color: 0x4fdad0,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  waterStrip.rotation.x = -Math.PI / 2;
  waterStrip.position.y = 0.42;
  group.add(waterStrip);

  // Twin carved wooden buoy floats + iron-cage hanging oil lanterns
  for (const s of [-1, 1]) {
    const px = s * 9.4;

    const floatBase = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.9, 0.55, 12), woodMat);
    floatBase.position.set(px, 0.15, 0);
    group.add(floatBase);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 3.8, 8), woodMat);
    post.position.set(px, 1.9, 0);
    group.add(post);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.45, 6), brassMat);
    cap.position.set(px, 4.1, 0);
    group.add(cap);

    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.52, 8), flameMat);
    lantern.position.set(px, 3.65, 0);
    group.add(lantern);

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tex.softGlow,
        color: 0xffc668,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.58,
      })
    );
    glow.scale.set(5.2, 5.2, 1);
    glow.position.set(px, 3.65, 0);
    group.add(glow);
  }

  return group;
}

export interface StiltHouseRig {
  root: THREE.Group;
  cabin: THREE.Group;
  lanternGlow: THREE.Sprite;
  warningRing: THREE.Mesh;
}

/** Traditional Nusantara coastal stilt house (rumah panggung) that collapses during Air Pasang Hitam */
export function buildStiltHouse(tex: ProceduralTextures): StiltHouseRig {
  const root = new THREE.Group();
  const cabin = new THREE.Group();
  root.add(cabin);

  const woodMat = new THREE.MeshStandardMaterial({
    map: tex.teakAlbedo,
    bumpMap: tex.teakBump,
    bumpScale: 0.14,
    color: 0x6f4a2e,
    roughness: 0.88,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: tex.teakAlbedo,
    bumpMap: tex.teakBump,
    bumpScale: 0.1,
    color: 0x8e6942,
    roughness: 0.92,
  });
  const thatchMat = new THREE.MeshStandardMaterial({
    map: tex.rockBump,
    color: 0x6e4e2e,
    roughness: 0.96,
  });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xffdf96,
    emissive: 0xff9f38,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  // Four deep timber pilings anchored in the seabed
  const postGeo = new THREE.CylinderGeometry(0.28, 0.34, 8.2, 8);
  for (const sx of [-2.4, 2.4]) {
    for (const sz of [-2.1, 2.1]) {
      const p = new THREE.Mesh(postGeo, woodMat);
      p.position.set(sx, 2.4, sz);
      p.castShadow = true;
      cabin.add(p);
    }
  }

  // Cross-braced deck floor above waves
  const deck = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.42, 5.8), woodMat);
  deck.position.set(0, 5.0, 0);
  deck.castShadow = true;
  deck.receiveShadow = true;
  cabin.add(deck);

  // Woven timber cabin body
  const walls = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.2, 4.2), wallMat);
  walls.position.set(0, 6.8, 0);
  walls.castShadow = true;
  walls.receiveShadow = true;
  cabin.add(walls);

  // Glowing front doorway / window opening
  const win = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.35, 0.15), windowMat);
  win.position.set(0, 6.75, 2.12);
  cabin.add(win);

  // Traditional sloped Nusantara pitched thatch roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.9, 3.5, 4), thatchMat);
  roof.position.set(0, 10.05, 0);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.12, 1.0, 0.98);
  roof.castShadow = true;
  cabin.add(roof);

  // Soft porch lantern halo for eerie twilight silhouettes
  const lanternGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex.softGlow,
      color: 0xffb34e,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.72,
    })
  );
  lanternGlow.scale.set(7.5, 7.5, 1);
  lanternGlow.position.set(0, 6.7, 2.55);
  cabin.add(lanternGlow);

  // Subtle sea-level warning ring (only visible as collapse wave begins!)
  const warningRing = new THREE.Mesh(
    new THREE.RingGeometry(4.8, 5.8, 32),
    new THREE.MeshBasicMaterial({
      color: 0xff6e42,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  warningRing.rotation.x = -Math.PI / 2;
  warningRing.position.set(0, 0.55, 0);
  root.add(warningRing);

  return { root, cabin, lanternGlow, warningRing };
}
