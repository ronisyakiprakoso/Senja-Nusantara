import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ArchipelagoAudio } from './audio';
import {
  buildBataraKelam,
  buildBlackTideWall,
  buildCanopyTrees,
  buildCandiBeacon,
  buildCurrentGate,
  buildHarborDock,
  buildKakekBell,
  buildKakekFigure,
  buildOutriggerBoat,
  buildPalmInstancedParts,
  buildRockArch,
  buildSeagull,
  buildStiltHouse,
  type BataraRig,
  type BeaconRig,
  type BellRig,
  type BoatRig,
  type KakekRig,
  type StiltHouseRig,
} from './models';
import { createProceduralTextures, type ProceduralTextures } from './textures';
import type {
  CompassMarker,
  GamePhase,
  HudSnapshot,
  StorySubtitle,
  TimePreset,
  ToastNotice,
} from './types';
import {
  ISLANDS,
  PEARL_SPAWNS,
  ROCK_ARCH,
  SEA_STACKS,
  fbm,
  getBeaconAnchors,
  groundHeightAt,
  nearestIslandName,
  resolveBoatObstacles,
  seaWaveHeightAt,
  seaWaveNormalAt,
} from './worldMath';

interface AtmosphereConfig {
  skyTop: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  oceanDeep: number;
  oceanShallow: number;
  foamColor: number;
  exposure: number;
  starAlpha: number;
  lanternMult: number;
}

const ATMOSPHERES: Record<TimePreset, AtmosphereConfig> = {
  siang: {
    skyTop: 0x2c6fa8,
    skyHorizon: 0xf4cfa0,
    fogColor: 0xe6d4bc,
    fogDensity: 0.0029,
    sunColor: 0xffe2ad,
    sunIntensity: 2.55,
    sunPos: [120, 78, -95],
    hemiSky: 0x8cc8f2,
    hemiGround: 0x5c5b46,
    hemiIntensity: 1.05,
    oceanDeep: 0x0c4e6b,
    oceanShallow: 0x2bb3a9,
    foamColor: 0xeff9fa,
    exposure: 1.08,
    starAlpha: 0.0,
    lanternMult: 0.55,
  },
  senja: {
    skyTop: 0x252d5c,
    skyHorizon: 0xf28b5b,
    fogColor: 0xc97b63,
    fogDensity: 0.0033,
    sunColor: 0xffa45e,
    sunIntensity: 2.35,
    sunPos: [-135, 34, -110],
    hemiSky: 0xd98a7c,
    hemiGround: 0x3b353c,
    hemiIntensity: 0.85,
    oceanDeep: 0x0e344e,
    oceanShallow: 0x2a7f8a,
    foamColor: 0xffdfd0,
    exposure: 1.12,
    starAlpha: 0.35,
    lanternMult: 1.4,
  },
  malam: {
    skyTop: 0x0b152a,
    skyHorizon: 0x253b59,
    fogColor: 0x1a2c44,
    fogDensity: 0.0035,
    sunColor: 0xaad0ff,
    sunIntensity: 1.25,
    sunPos: [-90, 88, 105],
    hemiSky: 0x4f78ad,
    hemiGround: 0x1b222c,
    hemiIntensity: 0.65,
    oceanDeep: 0x06192c,
    oceanShallow: 0x144f66,
    foamColor: 0xaad4e6,
    exposure: 1.05,
    starAlpha: 1.0,
    lanternMult: 2.6,
  },
  // Frozen ominous crimson-indigo twilight during Batara Kelam & Black Tide Escape
  kelam: {
    skyTop: 0x16182c,
    skyHorizon: 0xd46346,
    fogColor: 0x6b3a3e,
    fogDensity: 0.0032,
    sunColor: 0xff8248,
    sunIntensity: 2.4,
    sunPos: [-140, 18, 85], // Frozen right above the horizon behind Batara Kelam!
    hemiSky: 0xc87464,
    hemiGround: 0x2b2532,
    hemiIntensity: 0.92,
    oceanDeep: 0x10283d,
    oceanShallow: 0x246978,
    foamColor: 0xf4cfc0,
    exposure: 1.18,
    starAlpha: 0.42,
    lanternMult: 2.6,
  },
};

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  r: number;
  g: number;
  b: number;
  active: boolean;
}

interface PearlActor {
  id: string;
  x: number;
  z: number;
  mesh: THREE.Group;
  collected: boolean;
  phase: number;
}

interface SeagullActor {
  group: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
  centerX: number;
  centerZ: number;
  radius: number;
  height: number;
  speed: number;
  angle: number;
  flapOffset: number;
}

interface WaveRing {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
  maxScale: number;
  active: boolean;
}

interface ChaseGateActor {
  mesh: THREE.Group;
  x: number;
  z: number;
  used: boolean;
}

interface ChaseHazardActor {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  radius: number;
  hitCooldown: number;
}

const ACT1_BUOYS_DEF = [
  { x: -14, z: 48 },
  { x: -2, z: 43 },
  { x: 10, z: 39 },
];

const STILT_HOUSES_DEF = [
  { x: 24, z: 22, rotY: 0.35, tiltDir: 1 },
  { x: 34, z: 48, rotY: -2.6, tiltDir: -1 },
  { x: 64, z: 29, rotY: -2.4, tiltDir: -1 },
  { x: 74, z: 0, rotY: 0.3, tiltDir: 1 },
  { x: 96, z: 28, rotY: -2.7, tiltDir: -1 },
  { x: 112, z: 7, rotY: 0.25, tiltDir: 1 },
];

const CHECKPOINTS = [
  { label: 'Checkpoint 1 · Dermaga', x: 14, z: 40, heading: -1.2, tideX: -24 },
  { label: 'Checkpoint 2 · Gapura Karang', x: 54, z: 16, heading: -1.38, tideX: 16 },
];

interface StiltHouseActor {
  rig: StiltHouseRig;
  x: number;
  z: number;
  tiltDir: number;
  state: 'idle' | 'warning' | 'parried' | 'collapsing' | 'fallen';
  timer: number;
  hitDone: boolean;
}

const CHASE_GATES_DEF = [
  { x: 26, z: 36, rotY: -1.02 },
  { x: ROCK_ARCH.x, z: ROCK_ARCH.z, rotY: ROCK_ARCH.angle },
  { x: 78, z: 12, rotY: -1.62 },
  { x: 105, z: 21, rotY: -1.86 },
];

const SAFE_HAVEN = { x: 132, z: 28, radius: 18 };

// Dark trap reef boulders positioned to the LEFT (north) to punish blindly obeying the Bell's lie
const CHASE_HAZARDS_DEF = [
  { x: 64, z: -2, radius: 4.5 },
  { x: 76, z: -9, radius: 5.0 },
  { x: 92, z: -2, radius: 4.8 },
  { x: 86, z: 36, radius: 4.1 },
  { x: 112, z: 44, radius: 4.0 },
];

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _colorTmp = new THREE.Color();

export class ArchipelagoGame {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextures;
  private audio = new ArchipelagoAudio();

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private skyMat: THREE.ShaderMaterial;
  private oceanMat: THREE.ShaderMaterial;
  private fog: THREE.FogExp2;

  private boat: BoatRig;
  private kakek: KakekRig;
  private batara: BataraRig;
  private kakekBell: BellRig;
  private tideWall: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial };
  private safeHavenBeacon: THREE.Group;
  private villagerShadow: THREE.Group;

  private chaseGates: ChaseGateActor[] = [];
  private chaseHazards: ChaseHazardActor[] = [];
  private stiltHouses: StiltHouseActor[] = [];
  private act1Buoys: { mesh: THREE.Group; x: number; z: number; reached: boolean }[] = [];
  private beacons: {
    rig: BeaconRig;
    x: number;
    y: number;
    z: number;
    name: string;
    activateDist: number;
    autoDelay: number;
  }[] = [];
  private pearls: PearlActor[] = [];
  private gulls: SeagullActor[] = [];
  private rings: WaveRing[] = [];
  private embersMesh: THREE.Points;

  // Pooled particles
  private readonly maxParticles = 260;
  private particles: Particle[] = [];
  private particleGeo: THREE.BufferGeometry;
  private particlePositions: Float32Array;
  private particleColors: Float32Array;
  private particleMat: THREE.PointsMaterial;

  // Core game state
  private phase: GamePhase = 'title';
  private timePreset: TimePreset = 'senja';
  private prevOpenPreset: TimePreset = 'siang';
  private freeExplore = false;
  private elapsedSec = 0;
  private simTime = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;

  // Act 1 (0-2m) + Intro Twist + Act 2 (2-5m) Chase State
  private act1Flags = { line2: false, line3: false, bellDone: false };
  private introTime = 0;
  private introFlags = {
    beaconLit: false,
    sunFreeze: false,
    bataraRise: false,
    dragKakek: false,
    bellSpeak: false,
  };
  private chaseElapsed = 0;
  private checkpointId = 0;
  private tideX = -26;
  private hullHp = 3;
  private readonly maxHullHp = 3;
  private hitInvuln = 0;
  private bellFlags = { warn1: false, lie: false, reveal: false };
  private bellLieActive = false;
  private parryWindowActive = false;
  private parryCount = 0;
  private epilogueTimer = 0;
  private epilogueStep = 0;
  private gameoverReason = '';
  private controlHint: string | null = null;

  // Boat physics state
  private boatX = 12;
  private boatY = 0;
  private boatZ = 40;
  private boatVy = 0;
  private boatHeading = -1.18; // Facing south-east toward Rock Arch escape channel
  private boatSpeed = 0;
  private boatTurnVel = 0;
  private boatRoll = 0;
  private boatPitch = 0;
  private energy = 100;
  private wakeTimer = 0;
  private hornCooldown = 0;

  // Camera state
  private camYawOffset = 0;
  private camPos = new THREE.Vector3(24, 15, 62);
  private camLook = new THREE.Vector3(8, 6, 20);
  private isDraggingCam = false;
  private lastPointerX = 0;

  // Subtitles & Toasts
  private subtitle: StorySubtitle | null = null;
  private subtitleTimer = 0;
  private toast: ToastNotice | null = null;
  private toastTimer = 0;
  private toastSeq = 1;

  // Input handling
  private held = new Set<string>();
  private justPressed = new Set<string>();
  private touchSteer = 0;
  private touchThrottle = 0;
  private touchBoost = false;

  // Smooth atmosphere buffers
  private curSkyTop = new THREE.Color();
  private curSkyHorizon = new THREE.Color();
  private curFog = new THREE.Color();
  private curSunColor = new THREE.Color();
  private curHemiSky = new THREE.Color();
  private curHemiGround = new THREE.Color();
  private curOceanDeep = new THREE.Color();
  private curOceanShallow = new THREE.Color();
  private curFoam = new THREE.Color();

  // Loop & teardown
  private frameId = 0;
  private lastFrameMs = 0;
  private hudEmitTimer = 0;
  private disposed = false;

  constructor(container: HTMLElement, onHudUpdate: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    // Software WebGL guard (only adjusts rendering cost)
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = ATMOSPHERES.senja.exposure;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight
    );
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const a0 = ATMOSPHERES.senja;
    this.fog = new THREE.FogExp2(a0.fogColor, a0.fogDensity);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(a0.fogColor);

    const aspect =
      (container.clientWidth || window.innerWidth) /
      Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(56, aspect, 0.5, 980);

    // 3-point warm/cool outdoor rig
    this.hemiLight = new THREE.HemisphereLight(a0.hemiSky, a0.hemiGround, a0.hemiIntensity);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(a0.sunColor, a0.sunIntensity);
    this.sunLight.position.set(...a0.sunPos);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 20;
    this.sunLight.shadow.camera.far = 380;
    const d = 115;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x9bd2f5, 0.55);
    this.rimLight.position.set(-80, 42, 95);
    this.scene.add(this.rimLight);

    this.textures = createProceduralTextures(this.renderer);

    this.curSkyTop.setHex(a0.skyTop);
    this.curSkyHorizon.setHex(a0.skyHorizon);
    this.curFog.setHex(a0.fogColor);
    this.curSunColor.setHex(a0.sunColor);
    this.curHemiSky.setHex(a0.hemiSky);
    this.curHemiGround.setHex(a0.hemiGround);
    this.curOceanDeep.setHex(a0.oceanDeep);
    this.curOceanShallow.setHex(a0.oceanShallow);
    this.curFoam.setHex(a0.foamColor);

    const { skyMat, skyMesh } = this.createSkyDome();
    this.skyMat = skyMat;
    this.scene.add(skyMesh);

    const { oceanMat, oceanMesh } = this.createOcean();
    this.oceanMat = oceanMat;
    this.scene.add(oceanMesh);

    this.buildTerrainMesh();
    this.buildSeaStacks();
    this.scene.add(buildRockArch(this.textures));
    this.buildHarbor();
    this.buildFoliage();
    this.buildBeacons();
    this.buildPearls();
    this.buildSeagulls();
    this.buildAcousticRings();
    this.embersMesh = this.buildFloatingLanterns();
    this.scene.add(this.embersMesh);

    // ===== Story Actors for Opening & Babak 1 =====
    this.boat = buildOutriggerBoat(this.textures);
    this.scene.add(this.boat.root);

    this.kakek = buildKakekFigure();
    this.kakek.group.position.set(10.6, 1.62, 34.4);
    this.kakek.group.rotation.y = 0.35;
    this.scene.add(this.kakek.group);

    this.batara = buildBataraKelam(this.textures);
    // Lurks beneath the sea behind the harbor until the sun freezes
    this.batara.group.position.set(-22, -48, 56);
    this.batara.group.rotation.y = Math.atan2(10.6 - -22, 34.4 - 56);
    this.batara.group.visible = false;
    this.scene.add(this.batara.group);

    this.kakekBell = buildKakekBell(this.textures);
    this.kakekBell.group.visible = false;
    this.scene.add(this.kakekBell.group);

    this.tideWall = buildBlackTideWall();
    this.tideWall.mesh.rotation.y = Math.PI / 2 - 0.1; // Faces +X sweeping down escape corridor
    this.tideWall.mesh.position.set(this.tideX, 14, 24);
    this.tideWall.mesh.visible = false;
    this.scene.add(this.tideWall.mesh);

    this.safeHavenBeacon = this.buildSafeHavenDock();
    this.safeHavenBeacon.visible = false;
    this.scene.add(this.safeHavenBeacon);

    this.villagerShadow = this.buildVillagerSilhouette();
    this.villagerShadow.position.set(SAFE_HAVEN.x + 8, 1.65, SAFE_HAVEN.z + 2);
    this.villagerShadow.rotation.y = -Math.PI / 2;
    this.villagerShadow.visible = false;
    this.scene.add(this.villagerShadow);

    this.buildChaseProps();

    // Pooled particle system
    this.particlePositions = new Float32Array(this.maxParticles * 3);
    this.particleColors = new Float32Array(this.maxParticles * 3);
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0,
        age: 0, life: 1, size: 1, r: 1, g: 1, b: 1, active: false,
      });
      this.particlePositions[i * 3 + 1] = -999;
    }
    this.particleGeo = new THREE.BufferGeometry();
    this.particleGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    this.particleGeo.setAttribute('color', new THREE.BufferAttribute(this.particleColors, 3));
    this.particleMat = new THREE.PointsMaterial({
      map: this.textures.foamSprite,
      size: 1.55,
      sizeAttenuation: true,
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      opacity: 0.92,
    });
    const points = new THREE.Points(this.particleGeo, this.particleMat);
    points.frustumCulled = false;
    this.scene.add(points);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud();

    this.lastFrameMs = performance.now();
    this.tick();
  }

  private buildSafeHavenDock(): THREE.Group {
    const group = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6c4629, roughness: 0.85 });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xffefb8,
      emissive: 0xffb347,
      emissiveIntensity: 2.2,
    });
    const plat = new THREE.Mesh(new THREE.BoxGeometry(10, 0.4, 16), woodMat);
    plat.position.set(SAFE_HAVEN.x + 10, 1.4, SAFE_HAVEN.z);
    group.add(plat);

    for (const sz of [-6, 6]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 6.5, 6), woodMat);
      post.position.set(SAFE_HAVEN.x + 6, 3.0, SAFE_HAVEN.z + sz);
      group.add(post);

      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), glowMat);
      lamp.position.set(SAFE_HAVEN.x + 6, 6.4, SAFE_HAVEN.z + sz);
      group.add(lamp);

      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.softGlow,
          color: 0xffd570,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          opacity: 0.88,
        })
      );
      sprite.scale.set(9, 9, 1);
      sprite.position.copy(lamp.position);
      group.add(sprite);
    }

    // Guiding safe zone ring floating on water
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(11, 13.5, 48),
      new THREE.MeshBasicMaterial({
        color: 0xffd978,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(SAFE_HAVEN.x, 0.65, SAFE_HAVEN.z);
    group.add(ring);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 6.0, 95, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffde88,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    beam.position.set(SAFE_HAVEN.x, 48, SAFE_HAVEN.z);
    group.add(beam);

    return group;
  }

  private buildVillagerSilhouette(): THREE.Group {
    const g = new THREE.Group();
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.9 });
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.52, 2.0, 8), darkMat);
    robe.position.y = 1.0;
    g.add(robe);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 10), darkMat);
    head.position.y = 2.25;
    g.add(head);
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xffe4a0, emissive: 0xffa638, emissiveIntensity: 2.0 })
    );
    lamp.position.set(0.55, 1.45, 0.2);
    g.add(lamp);
    return g;
  }

  private buildChaseProps(): void {
    // Wind-current boost gates along true nature route
    for (const gd of CHASE_GATES_DEF) {
      const gate = buildCurrentGate(this.textures);
      gate.position.set(gd.x, 0, gd.z);
      gate.rotation.y = gd.rotY;
      gate.visible = false;
      this.scene.add(gate);
      this.chaseGates.push({ mesh: gate, x: gd.x, z: gd.z, used: false });
    }

    // Dark wet volcanic trap reef boulders (punishing blindly following the Bell's lie!)
    const rockMat = new THREE.MeshStandardMaterial({
      map: this.textures.rockAlbedo,
      bumpMap: this.textures.rockBump,
      bumpScale: 0.52,
      color: 0x3b353c,
      emissive: 0x4b1815,
      emissiveIntensity: 0.22,
      roughness: 0.45, // Wet storm-slick basalt
      metalness: 0.16,
    });
    for (const h of CHASE_HAZARDS_DEF) {
      const geo = new THREE.SphereGeometry(1, 20, 14);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        const n = 0.78 + fbm(vx * 1.6 + h.x * 0.1, vy * 1.8 + vz * 1.6, 3) * 0.42;
        const strata = Math.sin(vy * 5.2 + h.z) * 0.06;
        const taper = vy > 0 ? 1 - vy * 0.28 : 1.08;
        pos.setXYZ(i, vx * taper * (n + strata), (vy + 0.35) * n * 1.25, vz * taper * (n + strata));
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, rockMat);
      mesh.scale.set(h.radius * 0.92, h.radius * 1.2, h.radius * 0.88);
      mesh.position.set(h.x, -0.8, h.z);
      mesh.rotation.y = h.x * 0.4;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = false;
      this.scene.add(mesh);
      this.chaseHazards.push({ mesh, x: h.x, z: h.z, radius: h.radius * 0.78, hitCooldown: 0 });
    }

    // Coastal Nusantara stilt houses (rumah panggung) that groan & collapse during Air Pasang Hitam
    for (const sh of STILT_HOUSES_DEF) {
      const rig = buildStiltHouse(this.textures);
      rig.root.position.set(sh.x, 0, sh.z);
      rig.root.rotation.y = sh.rotY;
      rig.root.visible = false;
      this.scene.add(rig.root);
      this.stiltHouses.push({
        rig,
        x: sh.x,
        z: sh.z,
        tiltDir: sh.tiltDir,
        state: 'idle',
        timer: 0,
        hitDone: false,
      });
    }

    // Act 1 warm floating lantern guide markers leading Arka to Kakek's pier
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffdc82,
      transparent: true,
      opacity: 0.58,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (const ab of ACT1_BUOYS_DEF) {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.3, 32), ringMat.clone());
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.55;
      g.add(ring);

      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.softGlow,
          color: 0xffd570,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          opacity: 0.65,
        })
      );
      glow.scale.set(5.2, 5.2, 1);
      glow.position.y = 2.4;
      g.add(glow);

      g.position.set(ab.x, 0, ab.z);
      g.visible = false;
      this.scene.add(g);
      this.act1Buoys.push({ mesh: g, x: ab.x, z: ab.z, reached: false });
    }
  }

  private createSkyDome(): { skyMat: THREE.ShaderMaterial; skyMesh: THREE.Mesh } {
    const skyGeo = new THREE.SphereGeometry(680, 40, 28);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: this.curSkyTop.clone() },
        uHorizonColor: { value: this.curSkyHorizon.clone() },
        uSunDir: { value: new THREE.Vector3(...ATMOSPHERES.senja.sunPos).normalize() },
        uSunColor: { value: new THREE.Color(0xfff0c8) },
        uTime: { value: 0 },
        uStarAlpha: { value: 0.35 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uTime;
        uniform float uStarAlpha;
        varying vec3 vWorldDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.52;
          mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p = rot * p * 2.08;
            a *= 0.48;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          vec3 sunDir = normalize(uSunDir);
          float h = clamp(dir.y, 0.0, 1.0);
          float sunDot = max(dot(dir, sunDir), 0.0);

          // Rayleigh vertical atmospheric gradient with warm horizon band
          vec3 zenith = uTopColor;
          vec3 midSky = mix(uHorizonColor, uTopColor, 0.42);
          vec3 col = mix(uHorizonColor, midSky, smoothstep(0.0, 0.28, h));
          col = mix(col, zenith, smoothstep(0.18, 0.86, h));

          // Mie forward solar glow along the horizon
          float horizonBand = exp(-abs(dir.y) * 5.2);
          col += uSunColor * horizonBand * (0.28 + 0.52 * pow(sunDot, 3.0));

          // Crisp night starfield + faint Milky Way shimmer
          if (uStarAlpha > 0.01 && dir.y > 0.06) {
            vec2 sp = floor(dir.xz / (dir.y + 0.14) * 165.0);
            float s = hash(sp);
            if (s > 0.992) {
              float tw = 0.6 + 0.4 * sin(uTime * 2.2 + s * 45.0);
              float mag = smoothstep(0.992, 0.999, s);
              col += mix(vec3(0.85, 0.92, 1.0), vec3(1.0, 0.95, 0.84), hash(sp + 9.2)) * tw * (0.45 + mag * 0.95) * uStarAlpha * smoothstep(0.06, 0.34, dir.y);
            }
          }

          // Multi-layered volumetric-style sunlit clouds
          if (dir.y > 0.025) {
            float skyScale = 1.0 / (dir.y + 0.16);
            vec2 uv1 = dir.xz * skyScale * 1.1 + vec2(uTime * 0.009, uTime * 0.003);
            vec2 uv2 = dir.xz * skyScale * 2.2 + vec2(uTime * 0.015, -uTime * 0.005);

            float cBase = fbm(uv1);
            float cDetail = fbm(uv2 + cBase * 0.45);
            float density = smoothstep(0.42, 0.78, cBase * 0.72 + cDetail * 0.36);

            // Directional light sampling toward the sun for sunlit cloud rims & dark bellies
            vec2 sunStep = sunDir.xz * 0.085;
            float cLitSample = fbm(uv1 + sunStep);
            float rimLight = clamp((cBase - cLitSample) * 3.8 + 0.45, 0.0, 1.0);
            float silverLining = pow(sunDot, 7.0) * (1.0 - density * 0.55) * smoothstep(0.18, 0.65, cBase);

            vec3 cloudShadow = mix(uTopColor * 0.72, uHorizonColor * 0.48, 0.45);
            vec3 cloudWarm = mix(uHorizonColor * 1.18, uSunColor * 1.12, 0.55);
            vec3 cloudCol = mix(cloudShadow, cloudWarm, rimLight * 0.82);
            cloudCol += uSunColor * silverLining * 0.78;

            float cloudMask = density * smoothstep(0.025, 0.16, dir.y) * smoothstep(0.98, 0.25, dir.y);
            col = mix(col, cloudCol, cloudMask * (0.72 - uStarAlpha * 0.32));

            // High wispy cirrus layer
            float cirrus = smoothstep(0.58, 0.85, fbm(dir.xz * skyScale * 0.55 + vec2(uTime * 0.005, 3.1)));
            col = mix(col, mix(uHorizonColor, vec3(1.0, 0.94, 0.86), 0.55), cirrus * 0.22 * smoothstep(0.08, 0.35, dir.y));
          }

          // Solar corona & crisp disk
          col += uSunColor * pow(sunDot, 16.0) * 0.55;
          col += uSunColor * pow(sunDot, 128.0) * 0.85;
          col += vec3(1.0, 0.96, 0.86) * smoothstep(0.9965, 0.9988, sunDot) * 1.85;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    return { skyMat, skyMesh: new THREE.Mesh(skyGeo, skyMat) };
  }

  private createOcean(): { oceanMat: THREE.ShaderMaterial; oceanMesh: THREE.Mesh } {
    const segs = this.isSoftwareGl ? 68 : 112;
    const geo = new THREE.PlaneGeometry(960, 960, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const islVecs = ISLANDS.map((i) => new THREE.Vector4(i.x, i.z, i.radius, i.height));

    const oceanMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uDeepColor: { value: this.curOceanDeep.clone() },
        uShallowColor: { value: this.curOceanShallow.clone() },
        uFoamColor: { value: this.curFoam.clone() },
        uSkyTop: { value: this.curSkyTop.clone() },
        uSkyHorizon: { value: this.curSkyHorizon.clone() },
        uSunDir: { value: new THREE.Vector3(...ATMOSPHERES.senja.sunPos).normalize() },
        uSunColor: { value: this.curSunColor.clone() },
        uFogColor: { value: this.curFog.clone() },
        uFogDensity: { value: ATMOSPHERES.senja.fogDensity },
        uIslands: { value: islVecs },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vWorldPos;
        varying float vWaveH;

        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float w1 = sin(wp.x * 0.055 + wp.z * 0.032 + uTime * 1.15) * 0.32;
          float w2 = sin(-wp.x * 0.038 + wp.z * 0.068 + uTime * 0.88 + 1.4) * 0.24;
          float w3 = cos(wp.x * 0.11 - wp.z * 0.09 + uTime * 1.55 + 0.7) * 0.11;
          float wh = w1 + w2 + w3;
          wp.y += wh;
          vWorldPos = wp.xyz;
          vWaveH = wh;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uFoamColor;
        uniform vec3 uSkyTop;
        uniform vec3 uSkyHorizon;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform vec4 uIslands[5];

        varying vec3 vWorldPos;
        varying float vWaveH;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float waveDetail(vec2 p, float t) {
          float d1 = vnoise(p * 0.34 + vec2(t * 0.55, -t * 0.38));
          float d2 = vnoise(p * 0.82 - vec2(t * 0.72, t * 0.44));
          float d3 = vnoise(p * 1.75 + vec2(-t * 0.35, t * 0.92));
          return d1 * 0.52 + d2 * 0.32 + d3 * 0.16;
        }

        void main() {
          vec2 p = vWorldPos.xz;
          float dist = length(cameraPosition - vWorldPos);
          float detailFade = 1.0 - smoothstep(45.0, 220.0, dist);

          // Analytical primary swell normal
          float nx = cos(p.x * 0.055 + p.y * 0.032 + uTime * 1.15) * 0.055 * 0.32
                   - cos(-p.x * 0.038 + p.y * 0.068 + uTime * 0.88 + 1.4) * 0.038 * 0.24
                   - sin(p.x * 0.11 - p.y * 0.09 + uTime * 1.55 + 0.7) * 0.11 * 0.11;
          float nz = cos(p.x * 0.055 + p.y * 0.032 + uTime * 1.15) * 0.032 * 0.32
                   + cos(-p.x * 0.038 + p.y * 0.068 + uTime * 0.88 + 1.4) * 0.068 * 0.24
                   + sin(p.x * 0.11 - p.y * 0.09 + uTime * 1.55 + 0.7) * 0.09 * 0.11;

          // Multi-octave FBM wind-ripple micro-normal perturbation
          float eps = 0.42;
          float h0 = waveDetail(p, uTime);
          float hx = waveDetail(p + vec2(eps, 0.0), uTime);
          float hz = waveDetail(p + vec2(0.0, eps), uTime);
          vec2 micro = (vec2(h0 - hx, h0 - hz) / eps) * (0.28 + detailFade * 0.42);

          vec3 N = normalize(vec3(-nx * 3.1 + micro.x, 1.0, -nz * 3.1 + micro.y));
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uSunDir);

          // Coastal bathymetry & depth color
          float minEdge = 999.0;
          for (int i = 0; i < 5; i++) {
            vec4 isl = uIslands[i];
            float d = length(p - isl.xy) - isl.z * 0.96;
            minEdge = min(minEdge, d);
          }

          float shallow = smoothstep(28.0, -2.0, minEdge);
          vec3 waterCol = mix(uDeepColor, uShallowColor, shallow);

          // Subsurface crest scattering (turquoise-emerald backlit glow)
          float sss = pow(max(dot(V, -L + N * 0.35), 0.0), 3.0) * smoothstep(0.08, 0.55, vWaveH);
          waterCol += uShallowColor * (smoothstep(0.14, 0.56, vWaveH) * 0.36 + sss * 0.45);

          // Physically inspired Schlick Fresnel sky reflection
          float ndotv = clamp(dot(N, V), 0.0, 1.0);
          float fresnel = 0.04 + 0.96 * pow(1.0 - ndotv, 4.2);
          vec3 R = reflect(-V, N);
          float rElev = clamp(R.y, 0.0, 1.0);
          vec3 reflSky = mix(uSkyHorizon, uSkyTop, pow(rElev, 0.55));
          reflSky += uSunColor * pow(max(dot(R, L), 0.0), 8.0) * 0.42;
          waterCol = mix(waterCol, reflSky, clamp(fresnel * 0.78, 0.0, 0.76));

          // Animated lacy shoreline foam & wind whitecaps
          float foamNoise = waveDetail(p * 1.15, uTime * 1.2);
          float shoreWave = minEdge - 1.2 + sin(uTime * 1.55 + p.x * 0.09 + foamNoise * 2.2) * 1.2;
          float foamBand = smoothstep(6.2, 0.2, abs(shoreWave)) * smoothstep(0.32, 0.75, foamNoise);
          float crestCap = smoothstep(0.42, 0.68, vWaveH + (foamNoise - 0.5) * 0.22) * 0.46;
          float foam = clamp(foamBand * 0.85 + crestCap, 0.0, 0.88);
          waterCol = mix(waterCol, uFoamColor, foam);

          // Dual-lobe solar specular shimmer path
          vec3 H = normalize(L + V);
          float specSharp = pow(max(dot(N, H), 0.0), 190.0);
          float specMid = pow(max(dot(N, H), 0.0), 36.0) * 0.32;
          float specBroad = pow(max(dot(N, H), 0.0), 9.0) * 0.14;
          waterCol += uSunColor * (specSharp * 2.2 + specMid + specBroad);

          // Subtle atmospheric perspective matching sky dome horizon
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
          waterCol = mix(waterCol, uFogColor, clamp(fogFactor, 0.0, 1.0));

          gl_FragColor = vec4(waterCol, 1.0);
        }
      `,
    });

    const oceanMesh = new THREE.Mesh(geo, oceanMat);
    oceanMesh.receiveShadow = true;
    return { oceanMat, oceanMesh };
  }

  private buildTerrainMesh(): void {
    const segs = this.isSoftwareGl ? 112 : 148;
    const size = 340;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const h = groundHeightAt(vx, vz);
      pos.setY(i, h);

      let near = ISLANDS[0];
      let nd = Infinity;
      for (let j = 0; j < ISLANDS.length; j++) {
        const d = Math.hypot(vx - ISLANDS[j].x, vz - ISLANDS[j].z) - ISLANDS[j].radius;
        if (d < nd) {
          nd = d;
          near = ISLANDS[j];
        }
      }

      const n = fbm(vx * 0.09, vz * 0.09, 2);
      if (h < -0.9) c.setHex(0x1f565d);
      else if (h < 0.72) c.setHex(0x7c694b).lerp(new THREE.Color(0x9b8158), n); // Wet dark shoreline sand
      else if (h < 1.85) c.setHex(0xdcb984).lerp(new THREE.Color(0xc29860), n);
      else if (near.biome === 'volcano') {
        if (h > 14 && Math.hypot(vx - near.x, vz - near.z) < 12) {
          c.setHex(0xc84b26).lerp(new THREE.Color(0xff9a38), Math.max(0, (22 - h) * 0.1));
        } else if (h < 5.5) c.setHex(0x4b4440);
        else c.setHex(0x3a3435).lerp(new THREE.Color(0x5e4a44), n);
      } else if (h < 4.8) c.setHex(0x457f49).lerp(new THREE.Color(0x6e9851), n);
      else if (h < 12) c.setHex(near.colorTint).lerp(new THREE.Color(0x33653b), n * 0.75);
      else c.setHex(0x716f64).lerp(new THREE.Color(0xa69f8f), Math.min(1, (h - 12) / 10));

      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const terrain = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: this.textures.terrainMicroAlbedo,
        bumpMap: this.textures.terrainMicroBump,
        bumpScale: 0.36,
        roughness: 0.9,
        metalness: 0.03,
      })
    );
    terrain.receiveShadow = true;
    terrain.castShadow = true;
    this.scene.add(terrain);
  }

  private buildSeaStacks(): void {
    const baseGeo = new THREE.SphereGeometry(1, 20, 14);
    const pos = baseGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const taper = vy > 0 ? 1 - vy * 0.38 : 1.08;
      const strata = Math.sin(vy * 6.0) * 0.055;
      const noise = 0.8 + fbm(vx * 1.45 + 2.3, vy * 1.5 + vz * 1.45, 3) * 0.38;
      pos.setXYZ(i, vx * taper * (noise + strata), (vy + 0.32) * noise * 1.08, vz * taper * (noise + strata));
    }
    baseGeo.computeVertexNormals();

    const mesh = new THREE.InstancedMesh(
      baseGeo,
      new THREE.MeshStandardMaterial({
        map: this.textures.rockAlbedo,
        bumpMap: this.textures.rockBump,
        bumpScale: 0.42,
        color: 0xffffff,
        roughness: 0.56,
        metalness: 0.14,
      }),
      SEA_STACKS.length
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    for (let i = 0; i < SEA_STACKS.length; i++) {
      const s = SEA_STACKS[i];
      dummy.position.set(s.x, -1.5, s.z);
      dummy.rotation.set(0, s.seed * 0.7, 0);
      dummy.scale.set(s.radius * 0.92, s.height * 0.86, s.radius * 0.9);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      col.setHSL(0.09 + (i % 4) * 0.015, 0.1, 0.34 + (i % 3) * 0.06);
      mesh.setColorAt(i, col);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    this.scene.add(mesh);
  }

  private buildHarbor(): void {
    const dock = buildHarborDock(this.textures);
    dock.position.set(6, 0, 17);
    dock.rotation.y = 0.28;
    this.scene.add(dock);
  }

  private buildFoliage(): void {
    const palms: { x: number; y: number; z: number; scale: number; rotY: number; tilt: number }[] = [];
    const canopies: { x: number; y: number; z: number; scale: number; rotY: number; dark?: boolean }[] = [];

    for (const isl of ISLANDS) {
      const bx = isl.x + isl.beaconOffset[0];
      const bz = isl.z + isl.beaconOffset[1];
      const count = isl.biome === 'volcano' ? 8 : 22;

      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + Math.sin(i * 3.7 + isl.x) * 0.35;
        const r = isl.radius * (0.28 + ((i * 37) % 100) / 170);
        const tx = isl.x + Math.cos(a) * r;
        const tz = isl.z + Math.sin(a) * r;
        const ty = groundHeightAt(tx, tz);
        if (ty < 1.2 || Math.hypot(tx - bx, tz - bz) < 9.5) continue;
        if (isl.biome === 'harbor' && tz > 10 && Math.abs(tx - 6) < 8) continue;

        const scale = 0.85 + Math.abs(Math.sin(i * 2.13 + isl.z)) * 0.42;
        if (ty < 5.5 && isl.biome !== 'volcano') {
          palms.push({ x: tx, y: ty - 0.15, z: tz, scale, rotY: a * 1.9, tilt: 0.12 + (i % 3) * 0.08 });
        } else if (isl.biome !== 'volcano' || ty < 8) {
          canopies.push({
            x: tx,
            y: ty,
            z: tz,
            scale: scale * 1.05,
            rotY: a,
            dark: isl.biome === 'volcano' || isl.biome === 'highland',
          });
        }
      }
    }

    if (palms.length > 0) {
      const pParts = buildPalmInstancedParts(palms, this.textures);
      this.scene.add(pParts.trunks, pParts.fronds);
    }
    if (canopies.length > 0) {
      const cParts = buildCanopyTrees(canopies, this.textures);
      this.scene.add(cParts.trunks, cParts.crowns);
    }
  }

  private buildBeacons(): void {
    const anchors = getBeaconAnchors();
    for (const anc of anchors) {
      const rig = buildCandiBeacon(this.textures);
      rig.group.position.set(anc.x, anc.y, anc.z);
      this.scene.add(rig.group);
      this.beacons.push({
        rig,
        x: anc.x,
        y: anc.y,
        z: anc.z,
        name: anc.island.beaconTitle,
        activateDist: anc.activateDist,
        autoDelay: 0,
      });
    }
  }

  private buildPearls(): void {
    const orbGeo = new THREE.SphereGeometry(0.85, 24, 24);
    const ringGeo = new THREE.TorusGeometry(1.42, 0.055, 10, 36);
    const orbMat = new THREE.MeshStandardMaterial({
      color: 0xfff5d4,
      emissive: 0x3ad6cb,
      emissiveIntensity: 1.15,
      roughness: 0.08,
      metalness: 0.45,
    });
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xe6a842,
      emissive: 0x996018,
      emissiveIntensity: 0.55,
      roughness: 0.22,
      metalness: 0.92,
    });

    PEARL_SPAWNS.forEach((sp, idx) => {
      const group = new THREE.Group();
      group.add(new THREE.Mesh(orbGeo, orbMat));
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 3;
      group.add(ring);
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.softGlow,
          color: 0x7ef7ec,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          opacity: 0.75,
        })
      );
      glow.scale.set(5.4, 5.4, 1);
      group.add(glow);

      group.position.set(sp.x, 3.0, sp.z);
      this.scene.add(group);
      this.pearls.push({
        id: sp.id,
        x: sp.x,
        z: sp.z,
        mesh: group,
        collected: false,
        phase: idx * 0.9,
      });
    });
  }

  private buildSeagulls(): void {
    for (let i = 0; i < 14; i++) {
      const isl = ISLANDS[i % ISLANDS.length];
      const { group, wingL, wingR } = buildSeagull();
      group.scale.setScalar(0.85 + (i % 3) * 0.28);
      this.scene.add(group);
      this.gulls.push({
        group,
        wingL,
        wingR,
        centerX: isl.x,
        centerZ: isl.z,
        radius: 18 + (i % 4) * 9,
        height: 18 + (i % 5) * 4.5,
        speed: 0.22 + (i % 3) * 0.08,
        angle: (i / 14) * Math.PI * 2,
        flapOffset: i * 1.4,
      });
    }
  }

  private buildAcousticRings(): void {
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd578,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.0, 48), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.scene.add(mesh);
      this.rings.push({ mesh, age: 0, maxAge: 1.8, maxScale: 45, active: false });
    }
  }

  private buildFloatingLanterns(): THREE.Points {
    const count = 90;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 16 + Math.random() * 145;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = 2 + Math.random() * 24;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        map: this.textures.softGlow,
        color: 0xffd98a,
        size: 1.8,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
  }

  private spawnWaveRing(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    maxScale = 45,
    maxAge = 1.65
  ): void {
    const ring = this.rings.find((r) => !r.active) ?? this.rings[0];
    ring.active = true;
    ring.age = 0;
    ring.maxAge = maxAge;
    ring.maxScale = maxScale;
    ring.mesh.position.set(x, y + 0.55, z);
    ring.mesh.scale.setScalar(1);
    ring.mesh.visible = true;
    const mat = ring.mesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(colorHex);
    mat.opacity = 0.85;
  }

  private spawnParticle(
    x: number, y: number, z: number,
    vx: number, vy: number, vz: number,
    life: number, r: number, g: number, b: number
  ): void {
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.x = x; p.y = y; p.z = z;
        p.vx = vx; p.vy = vy; p.vz = vz;
        p.age = 0; p.life = life;
        p.r = r; p.g = g; p.b = b;
        return;
      }
    }
  }

  private pushToast(title: string, subtitle: string): void {
    this.toast = { id: this.toastSeq++, title, subtitle };
    this.toastTimer = 3.2;
    this.emitHud();
  }

  private showSubtitle(sub: StorySubtitle, duration = 4.6): void {
    this.subtitle = sub;
    this.subtitleTimer = duration;
    this.emitHud();
  }

  // ===== Public Control API =====

  /** Starts Menit 0–5: Playable Act 1 sailing intro (Matahari Berhenti) -> Twist -> Air Pasang Hitam */
  public startStory(): void {
    this.audio.unlock();
    this.resetWorldEntities();
    this.phase = 'act1_follow';
    this.timePreset = 'senja';
    this.checkpointId = 0;
    this.parryCount = 0;
    this.parryWindowActive = false;
    this.act1Flags = { line2: false, line3: false, bellDone: false };
    this.introTime = 0;
    this.introFlags = {
      beaconLit: false,
      sunFreeze: false,
      bataraRise: false,
      dragKakek: false,
      bellSpeak: false,
    };

    // Start Arka sailing right toward Kakek's golden pier lantern
    this.boatX = -28;
    this.boatZ = 54;
    this.boatHeading = -1.165;
    this.boatSpeed = 6;
    this.boatTurnVel = 0;
    this.camYawOffset = 0;
    this.controlHint = 'WASD Kemudi · Shift Angin Cepat · Ikuti Suar Kakek';

    this.kakek.group.visible = true;
    this.kakek.group.position.set(10.6, 1.62, 34.4);
    this.kakek.group.rotation.z = 0;
    this.kakek.rightArm.rotation.x = -0.35;
    this.batara.group.visible = false;
    this.batara.group.position.set(-22, -48, 56);
    this.kakekBell.group.visible = false;
    this.tideWall.mesh.visible = false;
    this.safeHavenBeacon.visible = false;
    this.villagerShadow.visible = false;
    this.chaseGates.forEach((g) => { g.mesh.visible = false; g.used = false; });
    this.chaseHazards.forEach((h) => { h.mesh.visible = false; h.hitCooldown = 0; });
    this.resetStiltHouses(false);
    this.act1Buoys.forEach((b) => { b.mesh.visible = true; b.reached = false; });

    this.showSubtitle(
      {
        speaker: 'kakek',
        speakerLabel: 'Kakek',
        text: 'Arka! Layar senja sudah naik—kemudikan perahumu ke dermaga sebelum matahari berhenti!',
      },
      5.2
    );
    this.audio.setMusicState(true, 0.08);
    this.pushToast('Menit 0–2 · Matahari Berhenti', 'Ikuti cahaya suar Kakek menuju dermaga');
    this.emitHud();
  }

  private beginIntroTwist(): void {
    this.phase = 'intro';
    this.timePreset = 'senja';
    this.introTime = 0;
    this.controlHint = null;
    this.boatX = 12;
    this.boatZ = 40;
    this.boatHeading = -1.18;
    this.boatSpeed = 0;
    this.boatTurnVel = 0;
    this.act1Buoys.forEach((b) => (b.mesh.visible = false));
    this.audio.setMusicState(true, 0.52);
    this.showSubtitle(
      {
        speaker: 'kakek',
        speakerLabel: 'Kakek',
        text: 'Bagus, Arka… pegang loncengku baik-baik. Suar terakhir akan menyala!',
      },
      2.8
    );
    this.emitHud();
  }

  /** Skip straight from Act 1 / Intro Twist into Air Pasang Hitam escape */
  public skipIntroToChase(): void {
    if (this.phase === 'intro' || this.phase === 'act1_follow') {
      this.audio.unlock();
      this.checkpointId = 0;
      this.enterChasePhase(false);
    }
  }

  /** Enter free open-world exploration directly (skipping prologue) */
  public enterFreeExplore(): void {
    this.audio.unlock();
    if (this.phase === 'chapter_clear' || this.phase === 'victory') {
      this.freeExplore = true;
    }
    this.phase = 'playing';
    this.timePreset = 'siang';
    this.controlHint = null;
    this.kakek.group.visible = false;
    this.batara.group.visible = false;
    this.tideWall.mesh.visible = false;
    this.safeHavenBeacon.visible = false;
    this.villagerShadow.visible = false;
    this.kakekBell.group.visible = true;
    this.chaseGates.forEach((g) => (g.mesh.visible = false));
    this.chaseHazards.forEach((h) => (h.mesh.visible = false));
    this.resetStiltHouses(false);
    this.act1Buoys.forEach((b) => (b.mesh.visible = false));
    this.audio.updateTideThreat(0);
    this.audio.setMusicState(true, 0.12);
    this.subtitle = null;
    this.bellLieActive = false;
    this.parryWindowActive = false;
    this.pushToast('Jelajah Kepulauan', 'Nyalakan 5 Suar Kuno & kumpulkan 12 Mutiara Surya');
    this.emitHud();
  }

  /** Retry Air Pasang Hitam from the latest checkpoint (only a few seconds back!) */
  public retryChase(): void {
    this.audio.unlock();
    this.enterChasePhase(true);
  }

  private resetStiltHouses(visible: boolean): void {
    for (const sh of this.stiltHouses) {
      sh.rig.root.visible = visible;
      sh.rig.cabin.position.set(0, 0, 0);
      sh.rig.cabin.rotation.set(0, 0, 0);
      (sh.rig.warningRing.material as THREE.MeshBasicMaterial).opacity = 0;
      (sh.rig.lanternGlow.material as THREE.SpriteMaterial).opacity = 0.72;
      sh.state = 'idle';
      sh.timer = 0;
      sh.hitDone = false;
    }
  }

  private enterChasePhase(fromCheckpoint = false): void {
    const cp = CHECKPOINTS[fromCheckpoint ? this.checkpointId : 0];
    this.phase = 'chase';
    this.timePreset = 'kelam';
    this.chaseElapsed = 0;
    this.hullHp = this.maxHullHp;
    this.hitInvuln = 0.8;
    this.energy = 100;
    this.boatX = cp.x;
    this.boatZ = cp.z;
    this.boatHeading = cp.heading;
    this.boatSpeed = 14;
    this.boatTurnVel = 0;
    this.camYawOffset = 0;
    this.tideX = cp.tideX;
    this.bellFlags = {
      warn1: this.checkpointId >= 1 && fromCheckpoint,
      lie: false,
      reveal: false,
    };
    this.bellLieActive = false;
    this.parryWindowActive = false;
    this.epilogueTimer = 0;
    this.epilogueStep = 0;
    this.controlHint = 'E Lonceng: Tangkis Gelombang & Ungkap Arus';

    this.kakek.group.visible = false;
    this.batara.group.visible = true;
    this.batara.group.position.set(this.tideX - 24, -4, 48);
    this.kakekBell.group.visible = true;
    this.tideWall.mesh.visible = true;
    this.tideWall.mesh.position.set(this.tideX, 14, 24);
    this.safeHavenBeacon.visible = true;
    this.villagerShadow.visible = true;
    this.act1Buoys.forEach((b) => (b.mesh.visible = false));

    this.chaseGates.forEach((g) => {
      g.mesh.visible = true;
      g.used = fromCheckpoint && g.x < cp.x - 4;
    });
    this.chaseHazards.forEach((h) => {
      h.mesh.visible = true;
      h.hitCooldown = 0;
    });
    this.resetStiltHouses(true);
    if (fromCheckpoint && this.checkpointId >= 1) {
      for (const sh of this.stiltHouses) {
        if (sh.x < cp.x - 6) {
          sh.state = 'fallen';
          sh.rig.cabin.position.y = -4.2;
          sh.rig.cabin.rotation.z = sh.tiltDir * 1.15;
          (sh.rig.lanternGlow.material as THREE.SpriteMaterial).opacity = 0;
        }
      }
    }

    this.beacons[0].rig.lit = true; // Kakek lit the harbor beacon!
    this.showSubtitle(
      fromCheckpoint
        ? {
            speaker: 'arka',
            speakerLabel: 'Arka',
            text: `Kembali di ${cp.label}—aku harus cepat melewati reruntuhan!`,
          }
        : {
            speaker: 'arka',
            speakerLabel: 'Arka',
            text: 'Kakek—! Ombak hitam merobohkan rumah panggung! Aku harus ke Desa Tanpa Bayangan!',
          },
      4.4
    );
    this.audio.setMusicState(true, 0.42);
    this.audio.playBellWhisper(false);
    this.pushToast(
      fromCheckpoint ? cp.label : 'Menit 2–5 · Air Pasang Hitam',
      'Hindari rumah runtuh & tekan E untuk menangkis gelombang!'
    );
    this.emitHud();
  }

  public resumeGame(): void {
    this.audio.unlock();
    if (this.phase === 'paused') {
      this.phase = this.tideWall.mesh.visible
        ? 'chase'
        : this.act1Buoys.some((b) => b.mesh.visible)
        ? 'act1_follow'
        : 'playing';
      this.audio.setMusicState(true, this.phase === 'chase' ? 0.5 : 0.14);
      this.emitHud();
    } else if (this.phase === 'victory' || this.phase === 'chapter_clear') {
      this.enterFreeExplore();
    }
  }

  public togglePause(): void {
    if (this.phase === 'playing' || this.phase === 'chase' || this.phase === 'act1_follow') {
      this.prevOpenPreset = this.timePreset;
      this.phase = 'paused';
      this.held.clear();
      this.touchBoost = false;
      this.touchSteer = 0;
      this.touchThrottle = 0;
      this.audio.updateTideThreat(0);
      this.audio.setMusicState(false, 0);
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.timePreset = this.prevOpenPreset;
      this.phase = this.tideWall.mesh.visible
        ? 'chase'
        : this.act1Buoys.some((b) => b.mesh.visible)
        ? 'act1_follow'
        : 'playing';
      this.audio.setMusicState(true, this.phase === 'chase' ? 0.5 : 0.14);
      this.emitHud();
    }
  }

  public restartGame(): void {
    this.startStory();
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.timePreset = 'senja';
    this.controlHint = null;
    this.held.clear();
    this.audio.updateTideThreat(0);
    this.audio.setMusicState(false, 0);
    this.resetWorldEntities();
    this.kakek.group.visible = true;
    this.kakek.group.position.set(10.6, 1.62, 34.4);
    this.kakek.group.rotation.z = 0;
    this.batara.group.visible = false;
    this.tideWall.mesh.visible = false;
    this.safeHavenBeacon.visible = false;
    this.villagerShadow.visible = false;
    this.kakekBell.group.visible = false;
    this.chaseGates.forEach((g) => (g.mesh.visible = false));
    this.chaseHazards.forEach((h) => (h.mesh.visible = false));
    this.resetStiltHouses(false);
    this.act1Buoys.forEach((b) => (b.mesh.visible = false));
    this.subtitle = null;
    this.bellLieActive = false;
    this.parryWindowActive = false;
    this.emitHud();
  }

  public cycleTimePreset(): void {
    const order: TimePreset[] = ['siang', 'senja', 'malam'];
    const curIdx = order.indexOf(this.timePreset === 'kelam' ? 'senja' : this.timePreset);
    this.timePreset = order[(curIdx + 1) % order.length];
    const labels: Record<TimePreset, string> = {
      siang: 'Siang Emas',
      senja: 'Senja Nusantara',
      malam: 'Malam Bintang',
      kelam: 'Senja Terhenti',
    };
    this.pushToast(labels[this.timePreset], 'Atmosfer samudra berubah');
    this.emitHud();
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.emitHud();
  }

  public triggerHornAction(): void {
    this.audio.unlock();
    this.justPressed.add('horn');
  }

  public triggerHopAction(): void {
    this.audio.unlock();
    this.justPressed.add('hop');
  }

  public setTouchInput(steer: number, throttle: number, boost: boolean): void {
    this.touchSteer = steer;
    this.touchThrottle = throttle;
    this.touchBoost = boost;
  }

  private resetWorldEntities(): void {
    this.boatX = 12;
    this.boatZ = 40;
    this.boatY = seaWaveHeightAt(this.boatX, this.boatZ, this.simTime);
    this.boatVy = 0;
    this.boatHeading = -1.18;
    this.boatSpeed = 0;
    this.boatTurnVel = 0;
    this.boatRoll = 0;
    this.boatPitch = 0;
    this.energy = 100;
    this.hullHp = this.maxHullHp;
    this.hitInvuln = 0;
    this.elapsedSec = 0;
    this.freeExplore = false;
    this.camYawOffset = 0;
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.subtitle = null;
    this.bellLieActive = false;

    for (const b of this.beacons) {
      b.rig.lit = false;
      b.rig.lightLerp = 0;
      b.autoDelay = 0;
    }
    for (const p of this.pearls) {
      p.collected = false;
      p.mesh.visible = true;
    }
    for (const r of this.rings) {
      r.active = false;
      r.mesh.visible = false;
    }
    this.toast = null;
    this.toastTimer = 0;
  }

  // ===== Event Binding =====

  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }

    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') this.startStory();
      return;
    }

    if (this.phase === 'intro') {
      if (code === 'Space' || code === 'Enter' || code === 'Escape') {
        this.skipIntroToChase();
      }
      return;
    }

    if (this.phase === 'gameover') {
      if (code === 'Enter' || code === 'Space' || code === 'KeyR') {
        this.retryChase();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (
        this.phase === 'playing' ||
        this.phase === 'chase' ||
        this.phase === 'act1_follow' ||
        this.phase === 'paused'
      ) {
        this.togglePause();
      }
      return;
    }

    if (code === 'KeyT' && !e.repeat && this.phase === 'playing') {
      this.cycleTimePreset();
      return;
    }
    if (code === 'KeyM' && !e.repeat) {
      this.toggleMute();
      return;
    }

    if (this.phase === 'playing' || this.phase === 'chase' || this.phase === 'act1_follow') {
      this.audio.unlock();
      if (!this.held.has(code)) {
        if (code === 'KeyE' || code === 'KeyF') this.justPressed.add('horn');
        if (code === 'Space') this.justPressed.add('hop');
      }
      this.held.add(code);
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.held.delete(e.code);
  };

  private onBlur = () => {
    this.held.clear();
    this.touchSteer = 0;
    this.touchThrottle = 0;
    this.touchBoost = false;
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.phase !== 'playing' && this.phase !== 'chase') return;
    if (e.target !== this.renderer.domElement) return;
    this.isDraggingCam = true;
    this.lastPointerX = e.clientX;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.isDraggingCam) return;
    const dx = e.clientX - this.lastPointerX;
    this.lastPointerX = e.clientX;
    this.camYawOffset = THREE.MathUtils.clamp(this.camYawOffset - dx * 0.006, -1.65, 1.65);
  };

  private onPointerUp = () => {
    this.isDraggingCam = false;
  };

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onResize);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
  }

  // ===== Main Loop =====

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastFrameMs) / 1000);
    this.lastFrameMs = now;
    const dt = Math.min(rawDt, 0.05);

    this.stepSimulation(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepSimulation(dt: number): void {
    this.simTime += dt;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateCamera(dt);
      return;
    }

    // Atmosphere smooth transition
    const atm = ATMOSPHERES[this.timePreset];
    const lam = this.phase === 'intro' ? 1.8 : 2.6;
    this.curSkyTop.lerp(_colorTmp.setHex(atm.skyTop), 1 - Math.exp(-lam * dt));
    this.curSkyHorizon.lerp(_colorTmp.setHex(atm.skyHorizon), 1 - Math.exp(-lam * dt));
    this.curFog.lerp(_colorTmp.setHex(atm.fogColor), 1 - Math.exp(-lam * dt));
    this.curSunColor.lerp(_colorTmp.setHex(atm.sunColor), 1 - Math.exp(-lam * dt));
    this.curHemiSky.lerp(_colorTmp.setHex(atm.hemiSky), 1 - Math.exp(-lam * dt));
    this.curHemiGround.lerp(_colorTmp.setHex(atm.hemiGround), 1 - Math.exp(-lam * dt));
    this.curOceanDeep.lerp(_colorTmp.setHex(atm.oceanDeep), 1 - Math.exp(-lam * dt));
    this.curOceanShallow.lerp(_colorTmp.setHex(atm.oceanShallow), 1 - Math.exp(-lam * dt));
    this.curFoam.lerp(_colorTmp.setHex(atm.foamColor), 1 - Math.exp(-lam * dt));

    this.fog.color.copy(this.curFog);
    this.fog.density = THREE.MathUtils.damp(this.fog.density, atm.fogDensity, lam, dt);
    (this.scene.background as THREE.Color).copy(this.curFog);

    this.sunLight.color.copy(this.curSunColor);
    this.sunLight.intensity = THREE.MathUtils.damp(this.sunLight.intensity, atm.sunIntensity, lam, dt);
    this.sunLight.position.set(
      THREE.MathUtils.damp(this.sunLight.position.x, atm.sunPos[0], lam, dt),
      THREE.MathUtils.damp(this.sunLight.position.y, atm.sunPos[1], lam, dt),
      THREE.MathUtils.damp(this.sunLight.position.z, atm.sunPos[2], lam, dt)
    );
    this.hemiLight.color.copy(this.curHemiSky);
    this.hemiLight.groundColor.copy(this.curHemiGround);
    this.hemiLight.intensity = THREE.MathUtils.damp(this.hemiLight.intensity, atm.hemiIntensity, lam, dt);
    this.renderer.toneMappingExposure = THREE.MathUtils.damp(this.renderer.toneMappingExposure, atm.exposure, lam, dt);

    this.skyMat.uniforms.uTopColor.value.copy(this.curSkyTop);
    this.skyMat.uniforms.uHorizonColor.value.copy(this.curSkyHorizon);
    this.skyMat.uniforms.uSunDir.value.copy(this.sunLight.position).normalize();
    this.skyMat.uniforms.uSunColor.value.copy(this.curSunColor);
    this.skyMat.uniforms.uTime.value = this.simTime;
    this.skyMat.uniforms.uStarAlpha.value = THREE.MathUtils.damp(
      this.skyMat.uniforms.uStarAlpha.value,
      atm.starAlpha,
      lam,
      dt
    );

    this.oceanMat.uniforms.uTime.value = this.simTime;
    this.oceanMat.uniforms.uDeepColor.value.copy(this.curOceanDeep);
    this.oceanMat.uniforms.uShallowColor.value.copy(this.curOceanShallow);
    this.oceanMat.uniforms.uFoamColor.value.copy(this.curFoam);
    this.oceanMat.uniforms.uSkyTop.value.copy(this.curSkyTop);
    this.oceanMat.uniforms.uSkyHorizon.value.copy(this.curSkyHorizon);
    this.oceanMat.uniforms.uSunDir.value.copy(this.sunLight.position).normalize();
    this.oceanMat.uniforms.uSunColor.value.copy(this.curSunColor);
    this.oceanMat.uniforms.uFogColor.value.copy(this.curFog);
    this.oceanMat.uniforms.uFogDensity.value = this.fog.density;

    this.boat.lanternLight.intensity = 2.2 * atm.lanternMult;
    (this.boat.bowGlow.material as THREE.SpriteMaterial).opacity = Math.min(1, 0.35 + atm.lanternMult * 0.32);

    // Floating sky lanterns / embers
    const emp = this.embersMesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < emp.count; i++) {
      let ey = emp.getY(i) + dt * (0.45 + (i % 4) * 0.14);
      if (ey > 28) ey = 2;
      emp.setY(i, ey);
    }
    emp.needsUpdate = true;
    (this.embersMesh.material as THREE.PointsMaterial).opacity =
      this.timePreset === 'siang' ? 0.25 : this.timePreset === 'senja' ? 0.65 : 0.9;

    // Phase-specific simulation
    if (this.phase === 'act1_follow') {
      this.elapsedSec += dt;
      this.hornCooldown = Math.max(0, this.hornCooldown - dt);
      this.stepBoatPhysics(dt, false);
      this.stepAct1Follow(dt);
    } else if (this.phase === 'intro') {
      this.stepIntroCinematic(dt);
    } else if (this.phase === 'chase') {
      this.chaseElapsed += dt;
      this.elapsedSec += dt;
      this.hornCooldown = Math.max(0, this.hornCooldown - dt);
      this.hitInvuln = Math.max(0, this.hitInvuln - dt);
      this.stepBoatPhysics(dt, true);
      this.stepChaseLogic(dt);
    } else if (this.phase === 'playing') {
      this.elapsedSec += dt;
      this.hornCooldown = Math.max(0, this.hornCooldown - dt);
      this.stepBoatPhysics(dt, false);
      this.checkOpenWorldInteractions(dt);
    } else {
      const waveY = seaWaveHeightAt(this.boatX, this.boatZ, this.simTime);
      const wn = seaWaveNormalAt(this.boatX, this.boatZ, this.simTime);
      this.boat.root.position.set(this.boatX, waveY + 0.15, this.boatZ);
      this.boat.root.rotation.set(
        wn.nz * 0.28,
        this.boatHeading + Math.sin(this.simTime * 0.35) * 0.04,
        -wn.nx * 0.3
      );
      this.boat.sailPivot.rotation.y = Math.sin(this.simTime * 0.9) * 0.08;
      this.audio.updateSailing(0.05, false);

      // Gentle epilogue beat in Desa Tanpa Bayangan
      if (this.phase === 'chapter_clear') {
        this.epilogueTimer += dt;
        if (this.epilogueStep === 0 && this.epilogueTimer > 3.8) {
          this.epilogueStep = 1;
          this.showSubtitle(
            {
              speaker: 'warga',
              speakerLabel: 'Warga Desa Tanpa Bayangan',
              text: '“Syukurlah kau selamat, Arka… tapi aneh, siapa nama kakek yang menyalakan suar tadi?”',
            },
            5.0
          );
        }
      }
    }

    // Float speaking Bell cleanly starboard of sail whenever visible (except during intro snatch pose)
    if (this.kakekBell.group.visible && this.phase !== 'intro') {
      const bx = this.boatX + Math.sin(this.boatHeading + Math.PI * 0.44) * 3.9;
      const bz = this.boatZ + Math.cos(this.boatHeading + Math.PI * 0.44) * 3.9;
      this.kakekBell.group.position.set(bx, this.boatY + 3.8 + Math.sin(this.simTime * 2.8) * 0.28, bz);
      this.kakekBell.group.rotation.y += dt * 1.4;
      this.kakekBell.group.rotation.z = Math.sin(this.simTime * 3.2) * (this.bellLieActive ? 0.35 : 0.12);
      const mat = this.kakekBell.halo.material as THREE.SpriteMaterial;
      mat.color.setHex(this.bellLieActive ? 0xff6247 : 0xffd268);
      const sc = this.bellLieActive ? 4.8 + Math.sin(this.simTime * 9) * 0.6 : 3.2;
      this.kakekBell.halo.scale.set(sc, sc, 1);
    }

    // Animate pennant flutter
    const penPos = this.boat.pennant.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < penPos.count; i++) {
      const px = penPos.getX(i);
      const amp = (px / 1.75) * (0.12 + Math.abs(this.boatSpeed) * 0.008);
      penPos.setZ(i, Math.sin(this.simTime * 7.5 - px * 3.8) * amp);
    }
    penPos.needsUpdate = true;

    this.updateBeacons(dt, atm.lanternMult);
    this.updatePearls(dt);
    this.updateSeagulls(dt);
    this.updateRings(dt);
    this.updateParticles(dt);

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toast = null;
    }
    if (this.subtitleTimer > 0 && this.phase !== 'intro') {
      this.subtitleTimer -= dt;
      if (this.subtitleTimer <= 0) this.subtitle = null;
    }

    this.sunLight.target.position.set(this.boatX, 0, this.boatZ);
    this.sunLight.position.set(
      this.boatX + atm.sunPos[0],
      atm.sunPos[1],
      this.boatZ + atm.sunPos[2]
    );

    this.updateCamera(dt);
    this.justPressed.clear();

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.07) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  /** Menit 0–2: Playable sailing tutorial & live dialogue toward Kakek's glowing pier */
  private stepAct1Follow(dt: number): void {
    this.kakek.rightArm.rotation.x = -0.35 + Math.sin(this.simTime * 2.4) * 0.14;

    for (const ab of this.act1Buoys) {
      if (ab.reached) continue;
      ab.mesh.position.y = seaWaveHeightAt(ab.x, ab.z, this.simTime) * 0.5;
      if (Math.hypot(this.boatX - ab.x, this.boatZ - ab.z) < 7.2) {
        ab.reached = true;
        ab.mesh.visible = false;
        this.energy = Math.min(100, this.energy + 30);
        this.audio.playPearlChime(this.act1Buoys.filter((x) => x.reached).length);
        this.spawnWaveRing(ab.x, 0.6, ab.z, 0xffd978, 18, 0.85);
      }
    }

    if (!this.act1Flags.line2 && this.boatX > -16) {
      this.act1Flags.line2 = true;
      this.showSubtitle(
        {
          speaker: 'arka',
          speakerLabel: 'Arka',
          text: 'Kakek! Angin laut terasa aneh… seperti menahan napas.',
        },
        3.8
      );
      this.controlHint = 'Tahan Shift · Dorongan Angin ke Dermaga';
    }

    if (!this.act1Flags.line3 && this.boatX > -4) {
      this.act1Flags.line3 = true;
      this.showSubtitle(
        {
          speaker: 'kakek',
          speakerLabel: 'Kakek',
          text: 'Bunyikan loncengmu sekali, Nak—biar langit tahu kita masih berjaga!',
        },
        4.2
      );
      this.controlHint = 'Tekan E · Bunyikan Lonceng';
    }

    if (this.justPressed.has('horn') && this.hornCooldown <= 0) {
      this.hornCooldown = 1.0;
      this.act1Flags.bellDone = true;
      this.audio.playBellWhisper(false);
      this.spawnWaveRing(this.boatX, 0.6, this.boatZ, 0xffd268, 42, 1.35);
      this.spawnWaveRing(10.6, 1.8, 34.4, 0xffdf78, 22, 1.2);
      this.controlHint = 'Lurus menuju Dermaga Kakek';
    }

    // Trigger the <=13.5s Batara Kelam twist right as Arka arrives near Kakek!
    const distToPier = Math.hypot(this.boatX - 10.6, this.boatZ - 34.4);
    if (distToPier < 9.8 || this.boatX > 9.5) {
      this.beginIntroTwist();
    }
  }

  /** Tight 13.2-second dramatic twist cutscene (strictly under the 20s limit!) */
  private stepIntroCinematic(dt: number): void {
    this.introTime += dt;
    const t = this.introTime;

    const waveY = seaWaveHeightAt(this.boatX, this.boatZ, this.simTime);
    const wn = seaWaveNormalAt(this.boatX, this.boatZ, this.simTime);
    this.boat.root.position.set(this.boatX, waveY + 0.15, this.boatZ);
    this.boat.root.rotation.set(wn.nz * 0.25, this.boatHeading, -wn.nx * 0.28);

    // Beat 1: Kakek lights the beacon & the sun freezes crimson (t = 1.6s)
    if (t < 3.2) {
      this.kakek.rightArm.rotation.x = THREE.MathUtils.damp(this.kakek.rightArm.rotation.x, -0.9, 3.6, dt);
    }
    if (t >= 1.6 && !this.introFlags.beaconLit) {
      this.introFlags.beaconLit = true;
      this.beacons[0].rig.lit = true;
      this.audio.playBeaconLit();
      this.spawnWaveRing(this.beacons[0].x, this.beacons[0].y + 8, this.beacons[0].z, 0xffd56a, 54, 1.6);
    }
    if (t >= 2.6 && !this.introFlags.sunFreeze) {
      this.introFlags.sunFreeze = true;
      this.timePreset = 'kelam';
      this.shakeIntensity = 0.45;
      this.audio.playHorn();
      this.showSubtitle(
        {
          speaker: 'narator',
          speakerLabel: 'Matahari Berhenti',
          text: 'Matahari membeku di ufuk… angin mendadak padam!',
        },
        2.4
      );
    }

    // Beat 2: Colossal Batara Kelam erupts from the sea (t = 4.5s)
    if (t >= 4.5 && !this.introFlags.bataraRise) {
      this.introFlags.bataraRise = true;
      this.batara.group.visible = true;
      this.audio.playBataraRoar();
      this.audio.setMusicState(true, 0.78);
      this.shakeIntensity = 1.05;
      this.spawnWaveRing(-22, 0.5, 56, 0xff5a26, 70, 1.8);
      this.showSubtitle(
        {
          speaker: 'narator',
          speakerLabel: 'Batara Kelam',
          text: 'Dari dasar ombak bangkit raksasa bermata satu—Batara Kelam!',
        },
        3.2
      );
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        this.spawnParticle(
          -22 + Math.cos(a) * 14, 1.2, 56 + Math.sin(a) * 14,
          Math.cos(a) * (6 + Math.random() * 10),
          6 + Math.random() * 16,
          Math.sin(a) * (6 + Math.random() * 10),
          1.4, 0.25, 0.16, 0.22
        );
      }
    }

    if (this.batara.group.visible) {
      const targetY = t < 8.4 ? -2 : -5;
      this.batara.group.position.y = THREE.MathUtils.damp(this.batara.group.position.y, targetY, 2.2, dt);
      this.batara.eyeGlow.scale.setScalar(21 + Math.sin(t * 7) * 2.8);
      const lunge = t >= 7.2 ? 0.62 : Math.sin(t * 1.8) * 0.12;
      this.batara.leftArm.rotation.x = THREE.MathUtils.damp(this.batara.leftArm.rotation.x, -lunge, 3.8, dt);
      this.batara.rightArm.rotation.x = THREE.MathUtils.damp(this.batara.rightArm.rotation.x, -lunge * 1.15, 3.8, dt);
    }

    // Beat 3: Batara Kelam drags Kakek under; only the brass bell remains (t = 7.8s)
    if (t >= 7.8 && !this.introFlags.dragKakek) {
      this.introFlags.dragKakek = true;
      this.audio.playHitCrash();
      this.shakeIntensity = 1.15;
      this.spawnWaveRing(10.6, 0.5, 34.4, 0xff5a26, 42, 1.5);
      this.kakekBell.group.visible = true;
      this.kakekBell.group.position.set(10.6, 4.2, 34.4);
      this.showSubtitle(
        {
          speaker: 'arka',
          speakerLabel: 'Arka',
          text: 'KAKEK! Tidak…!',
        },
        2.6
      );
    }

    if (this.introFlags.dragKakek) {
      this.kakek.group.position.y = THREE.MathUtils.damp(this.kakek.group.position.y, -9.5, 2.8, dt);
      this.kakek.group.rotation.z = THREE.MathUtils.damp(this.kakek.group.rotation.z, 0.72, 2.8, dt);

      const destX = this.boatX + 1.8;
      const destZ = this.boatZ - 1.4;
      this.kakekBell.group.position.x = THREE.MathUtils.damp(this.kakekBell.group.position.x, destX, 2.6, dt);
      this.kakekBell.group.position.y = THREE.MathUtils.damp(this.kakekBell.group.position.y, 4.0 + Math.sin(t * 4) * 0.3, 2.6, dt);
      this.kakekBell.group.position.z = THREE.MathUtils.damp(this.kakekBell.group.position.z, destZ, 2.6, dt);
      this.kakekBell.group.rotation.y += dt * 3.4;
    }

    // Beat 4: Urgent chime launches Air Pasang Hitam (t = 10.6s -> 13.2s)
    if (t >= 10.6 && !this.introFlags.bellSpeak) {
      this.introFlags.bellSpeak = true;
      this.audio.playBellWhisper(true);
      this.spawnWaveRing(this.boatX, 2.0, this.boatZ, 0xffd268, 34, 1.3);
      this.showSubtitle(
        {
          speaker: 'narator',
          speakerLabel: 'Air Pasang Hitam',
          text: 'Hanya lonceng perunggu Kakek yang tersisa… dan dinding ombak hitam mulai menerjang!',
        },
        2.6
      );
    }

    if (t >= 13.2) {
      this.checkpointId = 0;
      this.enterChasePhase(false);
    }
  }

  /** Menit 2–5: Air Pasang Hitam escape with collapsing stilt houses, bell parry/reveal & checkpoints */
  private stepChaseLogic(dt: number): void {
    // Advance Black Tide Wall relentlessly eastward (+X)
    const tideBaseSpeed = 13.6 + Math.min(4.8, this.chaseElapsed * 0.12);
    this.tideX += tideBaseSpeed * dt;
    this.tideWall.mesh.position.set(this.tideX, 14, this.boatZ * 0.45 + 16);
    this.tideWall.mat.uniforms.uTime.value = this.simTime;

    // Batara Kelam looms behind the Black Tide staring straight at Arka
    this.batara.group.position.x = this.tideX - 24;
    this.batara.group.position.z = THREE.MathUtils.damp(this.batara.group.position.z, this.boatZ, 1.2, dt);
    this.batara.group.position.y = -4 + Math.sin(this.simTime * 1.4) * 2.5;
    this.batara.group.lookAt(this.boatX, 14, this.boatZ);

    const gap = this.boatX - this.tideX;
    const threat = THREE.MathUtils.clamp(1 - gap / 65, 0, 1);
    this.audio.updateTideThreat(0.22 + threat * 0.78);
    this.audio.setMusicState(true, 0.35 + threat * 0.65);
    if (threat > 0.6) {
      this.shakeIntensity = Math.max(this.shakeIntensity, (threat - 0.55) * 0.4);
    }

    // Unlock Checkpoint 2 cleanly right after clearing the Rock Arch!
    if (this.checkpointId === 0 && this.boatX > 52) {
      this.checkpointId = 1;
      this.pushToast('Checkpoint Tercapai', 'Gapura Karang tersimpan');
    }

    // Narrative & Lonceng Pembohong beats triggered by progress
    if (!this.bellFlags.warn1 && this.boatX > 36) {
      this.bellFlags.warn1 = true;
      this.audio.playBoostGate();
      this.showSubtitle(
        {
          speaker: 'lonceng',
          speakerLabel: 'Lonceng Kakek',
          text: 'Terus lurus menembus Gapura Karang! Rumah panggung di samping mulai roboh!',
        },
        3.6
      );
    }

    if (!this.bellFlags.lie && this.boatX > 56) {
      this.bellFlags.lie = true;
      this.bellLieActive = true;
      this.audio.playBellWhisper(true);
      this.showSubtitle(
        {
          speaker: 'lonceng',
          speakerLabel: 'Lonceng Kakek (?)',
          text: 'BELOK KIRI sekarang! Ada jalan pintas di balik batu gelap!',
          isLieHint: true,
        },
        5.2
      );
    }

    if (!this.bellFlags.reveal && this.boatX > 98) {
      this.bellFlags.reveal = true;
      this.bellLieActive = false;
      this.audio.playBellWhisper(false);
      this.showSubtitle(
        {
          speaker: 'narator',
          speakerLabel: 'Alam Berbisik',
          text: 'Bagus! Burung laut dan arus biru tadi menyelamatkanmu dari jebakan karang.',
        },
        3.6
      );
    }

    // Update collapsing stilt houses (rumah panggung yang runtuh) & detect active parry window!
    let parryTarget: StiltHouseActor | null = null;
    for (const sh of this.stiltHouses) {
      if (sh.state === 'fallen') continue;
      const dist = Math.hypot(this.boatX - sh.x, this.boatZ - sh.z);

      if (sh.state === 'idle' && (dist < 30 || this.tideX > sh.x - 16)) {
        sh.state = 'warning';
        sh.timer = 0;
        this.audio.playHouseCollapse();
      } else if (sh.state === 'warning') {
        sh.timer += dt;
        const p = Math.min(1, sh.timer / 1.45);
        sh.rig.cabin.rotation.z = sh.tiltDir * (Math.sin(sh.timer * 24) * 0.04 + p * 0.28);
        sh.rig.warningRing.scale.setScalar(1 + p * 1.45);
        (sh.rig.warningRing.material as THREE.MeshBasicMaterial).opacity = (0.35 + Math.sin(sh.timer * 18) * 0.22);
        if (dist < 28) {
          parryTarget = sh;
        }
        if (sh.timer >= 1.45) {
          sh.state = 'collapsing';
          sh.timer = 0;
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.55);
          this.spawnWaveRing(sh.x, 0.7, sh.z, 0xff8052, 22, 1.0);
          for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2;
            this.spawnParticle(
              sh.x + Math.cos(a) * 2.5, 2.2, sh.z + Math.sin(a) * 2.5,
              Math.cos(a) * (4 + Math.random() * 6),
              4 + Math.random() * 9,
              Math.sin(a) * (4 + Math.random() * 6),
              0.9, 0.85, 0.72, 0.58
            );
          }
        }
      } else if (sh.state === 'parried' || sh.state === 'collapsing') {
        sh.timer += dt;
        const fall = Math.min(1, sh.timer / 1.05);
        sh.rig.cabin.rotation.z = sh.tiltDir * (0.28 + fall * 0.92);
        sh.rig.cabin.position.y = -fall * 4.5;
        (sh.rig.warningRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.45 * (1 - fall));
        (sh.rig.lanternGlow.material as THREE.SpriteMaterial).opacity = Math.max(0, 0.72 * (1 - fall));

        // Splash impact damage only if unparried and Arka sails right inside the collapse zone!
        if (sh.state === 'collapsing' && !sh.hitDone && dist < 13.5 && this.hitInvuln <= 0) {
          sh.hitDone = true;
          this.damageHull(1, 'Reruntuhan rumah panggung menghantam perahu!');
        }
        if (fall >= 1) sh.state = 'fallen';
      }
    }

    this.parryWindowActive = parryTarget !== null;
    this.controlHint = this.parryWindowActive
      ? 'Tekan E · TANGKIS Gelombang Runtuhan!'
      : 'E Lonceng: Tangkis & Ungkap Arus · Shift Angin';

    // Current Boost Gates along the true nature-guided escape path
    for (const g of this.chaseGates) {
      g.mesh.position.y = seaWaveHeightAt(g.x, g.z, this.simTime) * 0.55;
      if (!g.used && Math.hypot(this.boatX - g.x, this.boatZ - g.z) < 9.5) {
        g.used = true;
        this.boatSpeed = Math.max(this.boatSpeed + 9, 30);
        this.energy = Math.min(100, this.energy + 45);
        this.audio.playBoostGate();
        this.spawnWaveRing(g.x, 0.8, g.z, 0x62f2e4, 24, 0.9);
        this.pushToast('Arus Ombak!', 'Laju perahu meningkat tajam');
      }
    }

    // Trap / Hazard Reef collisions
    for (const h of this.chaseHazards) {
      h.hitCooldown = Math.max(0, h.hitCooldown - dt);
      const dx = this.boatX - h.x;
      const dz = this.boatZ - h.z;
      const d = Math.hypot(dx, dz);
      const minD = h.radius + 1.55;
      if (d < minD) {
        const nx = d > 0.01 ? dx / d : 1;
        const nz = d > 0.01 ? dz / d : 0;
        this.boatX = h.x + nx * minD;
        this.boatZ = h.z + nz * minD;
        const dirX = -Math.sin(this.boatHeading);
        const dirZ = -Math.cos(this.boatHeading);
        const inward = -(dirX * nx + dirZ * nz);
        if (inward > 0.15) {
          this.boatSpeed *= Math.max(0.45, 1 - inward * 0.55);
        }
        if (this.hitInvuln <= 0 && h.hitCooldown <= 0 && inward > 0.1) {
          this.damageHull(1, 'Karang gelap menghantam lunas perahu!');
          h.hitCooldown = 1.4;
        }
      }
    }

    // Bell action: PARRY collapsing house wave OR REVEAL safe harbor current!
    if (this.justPressed.has('horn') && this.hornCooldown <= 0) {
      this.hornCooldown = 0.85;
      if (parryTarget) {
        parryTarget.state = 'parried';
        parryTarget.timer = 0;
        this.parryCount++;
        this.energy = Math.min(100, this.energy + 38);
        this.boatSpeed = Math.max(this.boatSpeed + 8, 28);
        this.hitstopTimer = 0.045;
        this.shakeIntensity = 0.35;
        this.audio.playBellParry();
        this.spawnWaveRing(this.boatX, 0.7, this.boatZ, 0xffe488, 34, 0.95);
        this.spawnWaveRing(parryTarget.x, 0.9, parryTarget.z, 0x62f2e4, 24, 0.8);
        this.pushToast('Tangkisan Lonceng!', 'Gelombang runtuhan terhalau · +Angin');
      } else {
        this.audio.playBellWhisper(false);
        this.spawnWaveRing(this.boatX, 0.6, this.boatZ, 0xffd268, 48, 1.3);
        this.spawnWaveRing(SAFE_HAVEN.x, 1.0, SAFE_HAVEN.z, 0xffdf78, 36, 1.4);
      }
    }

    // Check if swallowed by the Black Tide!
    if (gap <= 2.2) {
      this.gameoverReason = 'Air pasang hitam menelan perahumu sebelum mencapai teluk aman.';
      this.triggerGameOver();
      return;
    }

    // Check victory arrival at Desa Tanpa Bayangan cove!
    if (
      Math.hypot(this.boatX - SAFE_HAVEN.x, this.boatZ - SAFE_HAVEN.z) <= SAFE_HAVEN.radius ||
      this.boatX >= SAFE_HAVEN.x + 2
    ) {
      this.completeChapterOne();
    }
  }

  private damageHull(amount: number, reason: string): void {
    this.hullHp = Math.max(0, this.hullHp - amount);
    this.hitInvuln = 1.5;
    this.hitstopTimer = 0.05;
    this.shakeIntensity = 0.85;
    this.audio.playHitCrash();
    this.spawnWaveRing(this.boatX, 0.5, this.boatZ, 0xff5a38, 18, 0.8);
    this.pushToast('Perahu Terbentur!', `${reason} (${this.hullHp}/${this.maxHullHp})`);
    if (this.hullHp <= 0) {
      this.gameoverReason = 'Lunas perahu pecah di antara reruntuhan dan karang gelap.';
      this.triggerGameOver();
    }
    this.emitHud();
  }

  private triggerGameOver(): void {
    this.audio.playBataraRoar();
    this.audio.updateTideThreat(0);
    this.audio.setMusicState(false, 0);
    this.held.clear();
    this.parryWindowActive = false;
    this.phase = 'gameover';
    this.emitHud();
  }

  private completeChapterOne(): void {
    this.audio.playBeaconLit();
    this.audio.playBellWhisper(true);
    this.audio.updateTideThreat(0);
    this.audio.setMusicState(true, 0.14);
    this.held.clear();
    this.phase = 'chapter_clear';
    this.timePreset = 'senja';
    this.epilogueTimer = 0;
    this.epilogueStep = 0;
    this.controlHint = null;
    this.tideWall.mesh.visible = false;
    this.batara.group.visible = false;
    this.bellLieActive = false;
    this.parryWindowActive = false;
    this.chaseGates.forEach((g) => (g.mesh.visible = false));
    this.chaseHazards.forEach((h) => (h.mesh.visible = false));
    this.resetStiltHouses(false);
    this.spawnWaveRing(SAFE_HAVEN.x, 1.0, SAFE_HAVEN.z, 0xffdf78, 52, 1.9);

    // Twist ending of Menit 2–5: The Bell speaks in Kakek's voice!
    this.showSubtitle(
      {
        speaker: 'lonceng',
        speakerLabel: 'Lonceng (Suara Kakek)',
        text: '“Arka… jangan percaya para penjaga.”',
        isLieHint: true,
      },
      4.2
    );
    this.emitHud();
  }

  private stepBoatPhysics(dt: number, inChase: boolean): void {
    const forwardInput =
      (this.held.has('KeyW') || this.held.has('ArrowUp') ? 1 : 0) -
      (this.held.has('KeyS') || this.held.has('ArrowDown') ? 1 : 0) +
      this.touchThrottle +
      (inChase && this.held.size === 0 && this.touchThrottle === 0 ? 0.45 : 0); // gentle auto-momentum so escape starts thrillingly!
    const steerInput =
      (this.held.has('KeyA') || this.held.has('ArrowLeft') ? 1 : 0) -
      (this.held.has('KeyD') || this.held.has('ArrowRight') ? 1 : 0) +
      this.touchSteer;

    const wantBoost =
      (this.held.has('ShiftLeft') || this.held.has('ShiftRight') || this.touchBoost) && forwardInput >= 0;
    const boosting = wantBoost && this.energy > 6;

    if (boosting) this.energy = Math.max(0, this.energy - dt * 24);
    else this.energy = Math.min(100, this.energy + dt * (inChase ? 13 : 11.5));

    const maxSpeed = boosting ? 34 : inChase ? 24 : 21;
    const targetSpeed = THREE.MathUtils.clamp(forwardInput, -0.5, 1) * maxSpeed;
    const accelRate = forwardInput !== 0 ? (boosting ? 3.4 : 2.1) : 1.0;
    this.boatSpeed = THREE.MathUtils.damp(this.boatSpeed, targetSpeed, accelRate, dt);

    const turnAuthority = 0.62 + Math.min(1, Math.abs(this.boatSpeed) / 10) * 0.68;
    const reverseSign = this.boatSpeed < -1.5 ? -1 : 1;
    const targetTurn = steerInput * 1.72 * turnAuthority * reverseSign;
    this.boatTurnVel = THREE.MathUtils.damp(this.boatTurnVel, targetTurn, 5.4, dt);
    this.boatHeading += this.boatTurnVel * dt;

    const dirX = -Math.sin(this.boatHeading);
    const dirZ = -Math.cos(this.boatHeading);
    this.boatX += dirX * this.boatSpeed * dt;
    this.boatZ += dirZ * this.boatSpeed * dt;

    const res = resolveBoatObstacles(this.boatX, this.boatZ, 1.55);
    this.boatX = res.x;
    this.boatZ = res.z;
    if (res.hit) {
      // Tangential velocity sliding: only slow down the component heading directly into the rock
      const inward = -(dirX * res.nx + dirZ * res.nz);
      if (inward > 0.15) {
        this.boatSpeed *= 1 - Math.min(0.62, inward * 0.65);
        this.shakeIntensity = Math.max(this.shakeIntensity, inward * 0.22);
      }
    }

    const waveY = seaWaveHeightAt(this.boatX, this.boatZ, this.simTime);
    const onWater = this.boatY <= waveY + 0.35;

    if (this.justPressed.has('hop') && onWater) {
      this.boatVy = 11.8;
      this.audio.playHopSplash();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        this.spawnParticle(
          this.boatX + Math.cos(a) * 1.8, waveY + 0.3, this.boatZ + Math.sin(a) * 1.8,
          Math.cos(a) * 4.5, 3.2 + Math.random() * 2.5, Math.sin(a) * 4.5,
          0.65, 0.92, 0.98, 1.0
        );
      }
    }

    if (!onWater || this.boatVy > 0) {
      this.boatVy -= 24 * dt;
      this.boatY += this.boatVy * dt;
      if (this.boatY <= waveY + 0.12 && this.boatVy < 0) {
        this.boatY = waveY + 0.12;
        this.boatVy = 0;
        this.spawnWaveRing(this.boatX, waveY, this.boatZ, 0xd8f8fa, 11, 0.7);
      }
    } else {
      this.boatY = THREE.MathUtils.damp(this.boatY, waveY + 0.15, 7.5, dt);
    }

    const wn = seaWaveNormalAt(this.boatX, this.boatZ, this.simTime);
    const localPitchWave = (wn.nx * dirX + wn.nz * dirZ) * -0.45;
    const localRollWave = (wn.nx * dirZ - wn.nz * dirX) * 0.45;
    this.boatRoll = THREE.MathUtils.damp(this.boatRoll, localRollWave + this.boatTurnVel * 0.11, 5.5, dt);
    this.boatPitch = THREE.MathUtils.damp(
      this.boatPitch,
      localPitchWave + (boosting ? 0.08 : 0) + THREE.MathUtils.clamp(this.boatVy * 0.025, -0.2, 0.24),
      5.5,
      dt
    );

    this.boat.root.position.set(this.boatX, this.boatY, this.boatZ);
    this.boat.root.rotation.order = 'YXZ';
    this.boat.root.rotation.y = this.boatHeading;
    this.boat.root.rotation.x = this.boatPitch;
    this.boat.root.rotation.z = this.boatRoll;

    this.boat.sailPivot.rotation.y = THREE.MathUtils.damp(this.boat.sailPivot.rotation.y, -steerInput * 0.28, 4.5, dt);
    this.boat.sailPivot.scale.z = THREE.MathUtils.damp(
      this.boat.sailPivot.scale.z,
      boosting ? 1.48 : 1.0 + Math.abs(this.boatSpeed) * 0.012,
      5.0,
      dt
    );

    if (!this.isDraggingCam && Math.abs(this.boatSpeed) > 3) {
      this.camYawOffset = THREE.MathUtils.damp(this.camYawOffset, 0, 1.4, dt);
    }

    this.wakeTimer -= dt;
    if (this.wakeTimer <= 0 && Math.abs(this.boatSpeed) > 3.5 && onWater) {
      this.wakeTimer = boosting ? 0.03 : 0.065;
      const sternX = this.boatX - dirX * 3.1;
      const sternZ = this.boatZ - dirZ * 3.1;
      const perpX = -dirZ;
      const perpZ = dirX;
      for (const s of [-1, 1]) {
        const j = (Math.random() - 0.5) * 0.6;
        this.spawnParticle(
          sternX + perpX * s * (0.9 + Math.abs(j)),
          waveY + 0.25,
          sternZ + perpZ * s * (0.9 + Math.abs(j)),
          perpX * s * (1.2 + Math.random()),
          0.9 + (boosting ? 1.2 : 0),
          perpZ * s * (1.2 + Math.random()),
          boosting ? 0.85 : 0.65,
          boosting ? 0.98 : 0.88,
          boosting ? 0.95 : 0.97,
          boosting ? 0.78 : 1.0
        );
      }
    }

    this.audio.updateSailing(Math.abs(this.boatSpeed) / 26, boosting);
  }

  private checkOpenWorldInteractions(dt: number): void {
    for (const p of this.pearls) {
      if (p.collected) continue;
      if (Math.hypot(this.boatX - p.x, this.boatZ - p.z) < 5.6) {
        p.collected = true;
        p.mesh.visible = false;
        this.energy = Math.min(100, this.energy + 38);
        const count = this.pearls.filter((x) => x.collected).length;
        this.audio.playPearlChime(count - 1);
        this.spawnWaveRing(p.x, 0.5, p.z, 0x6ff5ea, 16, 0.9);
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * Math.PI * 2;
          this.spawnParticle(
            p.x, 2.5, p.z,
            Math.cos(a) * (3 + Math.random() * 4),
            2 + Math.random() * 6,
            Math.sin(a) * (3 + Math.random() * 4),
            0.95, 0.45, 0.98, 0.92
          );
        }
        this.pushToast('Mutiara Surya', `${count} / ${this.pearls.length} terkumpul · Energi angin terisi`);
      }
    }

    const hornTriggered = this.justPressed.has('horn') && this.hornCooldown <= 0;
    if (hornTriggered) {
      this.hornCooldown = 1.1;
      this.audio.playHorn();
      this.spawnWaveRing(
        this.boatX,
        seaWaveHeightAt(this.boatX, this.boatZ, this.simTime),
        this.boatZ,
        0xffcf6e,
        58,
        1.55
      );
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.22);
    }

    for (const b of this.beacons) {
      if (b.rig.lit) continue;
      const d = Math.hypot(this.boatX - b.x, this.boatZ - b.z);
      if (d <= b.activateDist) {
        b.autoDelay += dt;
        if (hornTriggered || b.autoDelay >= 0.45) this.igniteBeacon(b);
      } else {
        b.autoDelay = 0;
      }
    }
  }

  private igniteBeacon(b: (typeof this.beacons)[number]): void {
    b.rig.lit = true;
    this.hitstopTimer = 0.055;
    this.shakeIntensity = 0.65;
    this.energy = 100;
    this.audio.playBeaconLit();

    this.spawnWaveRing(b.x, b.y + 8, b.z, 0xffd56a, 64, 1.85);
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      this.spawnParticle(
        b.x, b.y + 9.5, b.z,
        Math.cos(a) * (4 + Math.random() * 8),
        3 + Math.random() * 10,
        Math.sin(a) * (4 + Math.random() * 8),
        1.35, 1.0, 0.85, 0.35
      );
    }

    const litCount = this.beacons.filter((x) => x.rig.lit).length;
    if (litCount === this.beacons.length) {
      this.pushToast('Seluruh Suar Menyala!', 'Samudra Nusantara kembali bersinar');
      window.setTimeout(() => {
        if (!this.disposed && this.phase === 'playing') {
          this.audio.playVictoryFanfare();
          this.phase = 'victory';
          this.emitHud();
        }
      }, 1100);
    } else {
      this.pushToast(`${b.name} Menyala`, `${litCount} / ${this.beacons.length} Suar Kuno aktif`);
    }
    this.emitHud();
  }

  private updateBeacons(dt: number, lanternMult: number): void {
    for (const b of this.beacons) {
      b.rig.lightLerp = THREE.MathUtils.damp(b.rig.lightLerp, b.rig.lit ? 1 : 0, 2.4, dt);
      b.rig.core.rotation.y += dt * (b.rig.lit ? 1.8 : 0.45);
      b.rig.core.position.y = 9.6 + Math.sin(this.simTime * 1.9 + b.x) * 0.38;

      const coreMat = b.rig.core.material as THREE.MeshStandardMaterial;
      coreMat.emissiveIntensity = THREE.MathUtils.lerp(0.65, 3.8, b.rig.lightLerp);

      const beamMat = b.rig.beam.material as THREE.MeshBasicMaterial;
      const pulse = 0.9 + Math.sin(this.simTime * 2.5 + b.z) * 0.1;
      beamMat.opacity = THREE.MathUtils.lerp(0.08 * lanternMult, 0.42, b.rig.lightLerp) * pulse;
      beamMat.color.setHex(b.rig.lit ? 0xffd36e : 0xffe4bd);

      const haloMat = b.rig.halo.material as THREE.SpriteMaterial;
      haloMat.opacity = THREE.MathUtils.lerp(0.35, 0.95, b.rig.lightLerp);
      const hs = THREE.MathUtils.lerp(7.5, 19, b.rig.lightLerp) * pulse;
      b.rig.halo.scale.set(hs, hs, 1);

      b.rig.pointLight.intensity = THREE.MathUtils.lerp(1.2, 6.5 * lanternMult, b.rig.lightLerp);

      b.rig.smokeRing.visible = !b.rig.lit;
      if (!b.rig.lit) {
        const t = (this.simTime * 0.45 + b.x * 0.1) % 1;
        b.rig.smokeRing.position.y = 14 + t * 24;
        b.rig.smokeRing.scale.setScalar(0.8 + t * 1.6);
        (b.rig.smokeRing.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.35;
      }
    }
  }

  private updatePearls(dt: number): void {
    for (const p of this.pearls) {
      if (p.collected) continue;
      p.mesh.rotation.y += dt * 1.4;
      p.mesh.position.y = 3.0 + Math.sin(this.simTime * 2.2 + p.phase) * 0.55;
    }
  }

  private updateSeagulls(dt: number): void {
    for (const g of this.gulls) {
      if (this.phase === 'chase' && g === this.gulls[0]) {
        // Lead seabird flies steadily straight through the Rock Arch toward Safe Haven!
        const loop = (this.simTime * 0.14) % 1;
        g.group.position.set(22 + loop * 108, 13 + Math.sin(this.simTime * 2) * 1.5, 32 - Math.sin(loop * Math.PI) * 16);
        g.group.rotation.y = Math.PI * 0.52;
      } else {
        g.angle += g.speed * dt;
        const gx = g.centerX + Math.cos(g.angle) * g.radius;
        const gz = g.centerZ + Math.sin(g.angle) * g.radius;
        const gy = g.height + Math.sin(this.simTime * 0.9 + g.flapOffset) * 1.8;
        g.group.position.set(gx, gy, gz);
        g.group.rotation.y = -g.angle;
      }
      const flap = Math.sin(this.simTime * 5.2 + g.flapOffset) * 0.48;
      g.wingL.rotation.z = flap;
      g.wingR.rotation.z = -flap;
    }
  }

  private updateRings(dt: number): void {
    for (const r of this.rings) {
      if (!r.active) continue;
      r.age += dt;
      const t = r.age / r.maxAge;
      if (t >= 1) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const ease = 1 - Math.pow(1 - t, 3);
      r.mesh.scale.setScalar(1 + ease * r.maxScale);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.78;
    }
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this.particlePositions[i * 3 + 1] = -999;
        continue;
      }
      p.vy -= 9.8 * dt * 0.65;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const fade = 1 - p.age / p.life;
      this.particlePositions[i * 3] = p.x;
      this.particlePositions[i * 3 + 1] = p.y;
      this.particlePositions[i * 3 + 2] = p.z;
      this.particleColors[i * 3] = p.r * fade;
      this.particleColors[i * 3 + 1] = p.g * fade;
      this.particleColors[i * 3 + 2] = p.b * fade;
    }
    (this.particleGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.particleGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }

  private updateCamera(dt: number): void {
    if (this.phase === 'title') {
      const orbit = this.simTime * 0.085;
      _vec3A.set(26 + Math.sin(orbit) * 18, 12.5 + Math.sin(orbit * 0.7) * 1.8, 56 + Math.cos(orbit) * 10);
      _vec3B.set(8, 7.5, 22);
      this.camPos.lerp(_vec3A, 1 - Math.exp(-2.2 * dt));
      this.camLook.lerp(_vec3B, 1 - Math.exp(-2.2 * dt));
    } else if (this.phase === 'intro') {
      const t = this.introTime;
      if (t < 3.0) {
        _vec3A.set(24, 9.2, 46);
        _vec3B.set(8, 4.5, 31);
      } else if (t < 4.8) {
        _vec3A.set(26, 13, 52);
        _vec3B.set(-14, 15, 48);
      } else if (t < 10.2) {
        _vec3A.set(32, 10.5, 34);
        _vec3B.set(-18, 22, 54);
      } else {
        _vec3A.set(2.5, 8.8, 46);
        _vec3B.set(26, 4.5, 34);
      }
      this.camPos.lerp(_vec3A, 1 - Math.exp(-2.2 * dt));
      this.camLook.lerp(_vec3B, 1 - Math.exp(-2.5 * dt));
    } else if (this.phase === 'chapter_clear') {
      _vec3A.set(SAFE_HAVEN.x - 16, 11, SAFE_HAVEN.z + 22);
      _vec3B.set(SAFE_HAVEN.x + 8, 4.5, SAFE_HAVEN.z + 1);
      this.camPos.lerp(_vec3A, 1 - Math.exp(-1.8 * dt));
      this.camLook.lerp(_vec3B, 1 - Math.exp(-1.8 * dt));
    } else {
      const camYaw = this.boatHeading + this.camYawOffset;
      const speedExtra = Math.min(5.0, Math.abs(this.boatSpeed) * 0.15);
      const dist = (this.phase === 'chase' ? 21.5 : 19.5) + speedExtra;
      const height = 8.4 + speedExtra * 0.3;

      _vec3A.set(
        this.boatX + Math.sin(camYaw) * dist,
        Math.max(3.2, this.boatY + height),
        this.boatZ + Math.cos(camYaw) * dist
      );
      _vec3B.set(
        this.boatX - Math.sin(this.boatHeading) * 7.2,
        this.boatY + 3.2,
        this.boatZ - Math.cos(this.boatHeading) * 7.2
      );

      this.camPos.x = THREE.MathUtils.damp(this.camPos.x, _vec3A.x, 4.8, dt);
      this.camPos.y = THREE.MathUtils.damp(this.camPos.y, _vec3A.y, 4.8, dt);
      this.camPos.z = THREE.MathUtils.damp(this.camPos.z, _vec3A.z, 4.8, dt);

      this.camLook.x = THREE.MathUtils.damp(this.camLook.x, _vec3B.x, 6.2, dt);
      this.camLook.y = THREE.MathUtils.damp(this.camLook.y, _vec3B.y, 6.2, dt);
      this.camLook.z = THREE.MathUtils.damp(this.camLook.z, _vec3B.z, 6.2, dt);
    }

    let sx = 0;
    let sy = 0;
    if (this.shakeIntensity > 0.01) {
      sx = (Math.random() - 0.5) * this.shakeIntensity;
      sy = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.0);
    }

    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
    this.camera.lookAt(this.camLook);
  }

  private emitHud(): void {
    const beaconsLit = this.beacons.filter((b) => b.rig.lit).length;
    const pearlsCollected = this.pearls.filter((p) => p.collected).length;

    let nearBeaconName: string | null = null;
    if (this.phase === 'playing') {
      for (const b of this.beacons) {
        if (!b.rig.lit && Math.hypot(this.boatX - b.x, this.boatZ - b.z) <= b.activateDist + 14) {
          nearBeaconName = b.name;
          break;
        }
      }
    }

    const camFwdX = this.camLook.x - this.camPos.x;
    const camFwdZ = this.camLook.z - this.camPos.z;
    const camAngle = Math.atan2(camFwdX, -camFwdZ);

    const wrapAngle = (a: number) => {
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      return a;
    };

    const markers: CompassMarker[] = [];
    if (this.phase === 'act1_follow') {
      const dx = 10.6 - this.boatX;
      const dz = 34.4 - this.boatZ;
      markers.push({
        id: 'kakek-pier',
        type: 'safe',
        label: 'Dermaga Kakek',
        relAngle: wrapAngle(Math.atan2(dx, -dz) - camAngle),
        distance: Math.round(Math.hypot(dx, dz)),
      });
    } else if (this.phase === 'chase') {
      const dx = SAFE_HAVEN.x - this.boatX;
      const dz = SAFE_HAVEN.z - this.boatZ;
      markers.push({
        id: 'safe-haven',
        type: 'safe',
        label: 'Desa Tanpa Bayangan',
        relAngle: wrapAngle(Math.atan2(dx, -dz) - camAngle),
        distance: Math.round(Math.hypot(dx, dz)),
      });
    } else {
      for (const b of this.beacons) {
        const dx = b.x - this.boatX;
        const dz = b.z - this.boatZ;
        markers.push({
          id: b.name,
          type: 'beacon',
          lit: b.rig.lit,
          label: b.name,
          relAngle: wrapAngle(Math.atan2(dx, -dz) - camAngle),
          distance: Math.round(Math.hypot(dx, dz)),
        });
      }
      let nearestPearl: PearlActor | null = null;
      let nearestPearlD = Infinity;
      for (const p of this.pearls) {
        if (p.collected) continue;
        const d = Math.hypot(p.x - this.boatX, p.z - this.boatZ);
        if (d < nearestPearlD) {
          nearestPearlD = d;
          nearestPearl = p;
        }
      }
      if (nearestPearl && nearestPearlD < 130) {
        markers.push({
          id: nearestPearl.id,
          type: 'pearl',
          relAngle: wrapAngle(
            Math.atan2(nearestPearl.x - this.boatX, -(nearestPearl.z - this.boatZ)) - camAngle
          ),
          distance: Math.round(nearestPearlD),
        });
      }
    }

    const headingDeg = (((-this.boatHeading * 180) / Math.PI) % 360 + 360) % 360;
    const act1Progress = THREE.MathUtils.clamp((this.boatX + 28) / 38, 0, 1);
    const chaseProgress = THREE.MathUtils.clamp((this.boatX - 14) / (SAFE_HAVEN.x - 14), 0, 1);

    this.onHudUpdate({
      phase: this.phase,
      timePreset: this.timePreset,
      beaconsLit,
      totalBeacons: this.beacons.length,
      pearlsCollected,
      totalPearls: this.pearls.length,
      elapsedSec: Math.floor(this.elapsedSec),
      energy: Math.round(this.energy),
      hullHp: this.hullHp,
      maxHullHp: this.maxHullHp,
      speedKnots: Math.round(Math.abs(this.boatSpeed) * 0.85),
      headingDeg: Math.round(headingDeg),
      nearBeaconName,
      activeRegion:
        this.phase === 'act1_follow'
          ? 'Menit 0–2 · Matahari Berhenti'
          : this.phase === 'chase' || this.phase === 'chapter_clear'
          ? 'Menit 2–5 · Air Pasang Hitam'
          : nearestIslandName(this.boatX, this.boatZ),
      muted: this.audio.isMuted(),
      freeExplore: this.freeExplore,
      markers,
      toast: this.toast,
      subtitle: this.subtitle,
      act1Progress,
      chaseProgress,
      tideGapMeters: Math.max(0, Math.round(this.boatX - this.tideX)),
      bellLieActive: this.bellLieActive,
      parryReady: this.hornCooldown <= 0.02,
      parryWindowActive: this.parryWindowActive,
      parryCount: this.parryCount,
      checkpointLabel: CHECKPOINTS[this.checkpointId].label,
      chapterTitle: 'Matahari yang Dicuri',
      gameoverReason: this.gameoverReason,
      controlHint: this.controlHint,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.onResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);

    this.audio.dispose();
    this.textures.dispose();
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
      const mat = (obj as THREE.Mesh).material;
      if (mat) {
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat.dispose();
      }
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
