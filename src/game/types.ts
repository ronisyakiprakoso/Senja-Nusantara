export type GamePhase =
  | 'title'
  | 'act1_follow'
  | 'intro'
  | 'chase'
  | 'chapter_clear'
  | 'gameover'
  | 'playing'
  | 'paused'
  | 'victory';

export type TimePreset = 'siang' | 'senja' | 'malam' | 'kelam';

export interface IslandDef {
  id: string;
  name: string;
  biome: 'harbor' | 'candi' | 'volcano' | 'lagoon' | 'highland';
  x: number;
  z: number;
  radius: number;
  height: number;
  roughness: number;
  ridgeAngle: number;
  beaconOffset: [number, number];
  beaconTitle: string;
  colorTint: number;
}

export interface CompassMarker {
  id: string;
  type: 'beacon' | 'pearl' | 'safe';
  lit?: boolean;
  label?: string;
  /** Signed relative angle in radians (-PI..PI) from camera forward */
  relAngle: number;
  distance: number;
}

export interface ToastNotice {
  id: number;
  title: string;
  subtitle: string;
}

export interface StorySubtitle {
  speaker: 'arka' | 'kakek' | 'lonceng' | 'sekar' | 'warga' | 'narator';
  speakerLabel: string;
  text: string;
  isLieHint?: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  timePreset: TimePreset;
  beaconsLit: number;
  totalBeacons: number;
  pearlsCollected: number;
  totalPearls: number;
  elapsedSec: number;
  energy: number; // 0..100
  hullHp: number; // 1..3
  maxHullHp: number;
  speedKnots: number;
  headingDeg: number;
  nearBeaconName: string | null;
  activeRegion: string;
  muted: boolean;
  freeExplore: boolean;
  markers: CompassMarker[];
  toast: ToastNotice | null;
  subtitle: StorySubtitle | null;
  // Vertical slice 0–5 minute telemetry
  act1Progress: number; // 0..1 toward Kakek's pier beacon
  chaseProgress: number; // 0..1 toward safe village harbor
  tideGapMeters: number; // meters between Black Tide and boat
  bellLieActive: boolean;
  parryReady: boolean;
  parryWindowActive: boolean;
  parryCount: number;
  checkpointLabel: string;
  chapterTitle: string;
  gameoverReason: string;
  controlHint: string | null;
}

export interface OpenWorldIdea {
  id: string;
  title: string;
  genre: string;
  tagline: string;
  world: string;
  coreLoop: string;
  signatureMechanic: string;
  playableHere?: boolean;
  accent: string;
}

export const OPEN_WORLD_IDEAS: OpenWorldIdea[] = [
  {
    id: 'senja-nusantara',
    title: 'Senja Nusantara',
    genre: 'Eksplorasi Bahari · Misteri',
    tagline: 'Matahari berhenti di ufuk saat Batara Kelam menyeret Kakek—hanya loncengnya yang tersisa.',
    world: 'Desa Tanpa Bayangan, penyu raksasa, kawah pengkhianat, badai seribu layar, hingga lautan terbalik.',
    coreLoop: 'Berlayar menghindari bahaya, cocokkan petunjuk Lonceng Pembohong dengan tanda alam, dan nyalakan 5 suar.',
    signatureMechanic: 'Lonceng bersuara Kakek yang kadang menyesatkan pemain—hanya burung laut dan arus alam yang selalu jujur.',
    playableHere: true,
    accent: '#e8a84a',
  },
  {
    id: 'pasar-terapung-2088',
    title: 'Pasar Apung 2088',
    genre: 'Cyberpunk Tropis · Kurir',
    tagline: 'Jadi kurir perahu hover di megakota terapung yang digerakkan pasang surut.',
    world: 'Kanal neon berlapis, pasar malam bambu-baja, dan menara turbin angin di atas laut yang naik.',
    coreLoop: 'Antar paket lintas distrik, perbaiki kapal dari barang rongsokan, dan bangun reputasi di tiga serikat.',
    signatureMechanic: 'Peta berubah setiap jam karena pasang surut membuka terowongan bawah air dan menenggelamkan dermaga.',
    accent: '#3ec7c1',
  },
  {
    id: 'rimba-akar',
    title: 'Penjaga Rimba Akar',
    genre: 'Aksi-Petualangan Vertikal',
    tagline: 'Panjat pohon purba setinggi awan dan pulihkan sungai yang mengering.',
    world: 'Hutan hujan raksasa tanpa batas datar—semua desa, gua, dan jembatan berada di dahan dan akar.',
    coreLoop: 'Bersihkan sumber kabut gelap, bebaskan satwa penjaga, dan buka jalur layang menggunakan benang liana.',
    signatureMechanic: 'Kombinasi kait akar dan selendang luncur yang memanfaatkan arah angin panas dari dasar hutan.',
    accent: '#6cc47d',
  },
  {
    id: 'jejak-rempah',
    title: 'Jejak Rempah',
    genre: 'Dagang · Diplomasi',
    tagline: 'Pimpin karavan kapal kayu menelusuri jalur perdagangan kepulauan abad ke-16.',
    world: 'Puluhan pelabuhan hidup dengan harga pasar dinamis, cuaca monsun, dan rumor bajak laut.',
    coreLoop: 'Beli rempah di pulau penghasil, baca arah angin musim, tukar info rahasia, dan perluas armada.',
    signatureMechanic: 'Angin monsun nyata berganti arah tiap musim sehingga rute tercepat terus berubah.',
    accent: '#df7b54',
  },
  {
    id: 'gema-bawah-kawah',
    title: 'Gema Bawah Kawah',
    genre: 'Misteri · Arkeologi',
    tagline: 'Turuni kaldera luas dengan lentera suara untuk mengungkap kota yang tertidur.',
    world: 'Ngariung tebing basalt, danau belerang, dan reruntuhan kuil tersembunyi di balik kabut hangat.',
    coreLoop: 'Gunakan denting gamelan mini untuk memantulkan gema, memetakan ruang tersembunyi, dan memecahkan segel.',
    signatureMechanic: 'Suara dan cahaya menjadi kompas utama di dunia yang nyaris tanpa antarmuka penunjuk.',
    accent: '#a997e6',
  },
];
