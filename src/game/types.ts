export type GamePhase = 'title' | 'playing' | 'paused' | 'soaked' | 'victory';

export type CameraView = 'street' | 'angled' | 'topdown';

export type WeaponId = 'slingshot' | 'watergun' | 'nerf';

export type VehicleType = 'bike' | 'scooter' | 'skateboard';

export type NpcRole = 'civilian' | 'scout' | 'rocket' | 'captain' | 'monitor' | 'parent' | 'zombie';

export type HatStyle = 'none' | 'cap' | 'backcap' | 'bucket' | 'beanie';
export type GlassesStyle = 'none' | 'classic' | 'aviator' | 'sport' | 'retro';
export type TopStyle = 'jersey' | 'polo' | 'tshirt';
export type BottomStyle = 'jeans' | 'shorts';

export type CardRarity = 'common' | 'rare' | 'epic' | 'legendary';

export type StoreKind = 'weapons' | 'clothes' | 'cards' | 'treehouse';

export interface StoreSpot {
  id: string;
  kind: StoreKind;
  label: string;
  x: number;
  y: number;
  r: number;
  color: string;
}

export interface TradeOffer {
  id: string;
  label: string;
  note: string;
  giveCash?: number;
  giveCardRarity?: CardRarity;
  giveCardCount?: number;
  getCardId?: string;
  getRandomRarity?: CardRarity;
  getWeapon?: WeaponId;
  getCash?: number;
  getAmmoRefill?: boolean;
  getEnergyFull?: boolean;
}

export interface TraderNpc {
  id: string;
  name: string;
  title: string;
  blockName: string;
  x: number;
  y: number;
  r: number;
  skinColor: string;
  shirtColor: string;
  hairColor: string;
  hatColor?: string;
  angle: number;
  offers: TradeOffer[];
}

export interface PlayerAppearance {
  skinColor: string;
  hatStyle: HatStyle;
  hatColor: string;
  glassesStyle: GlassesStyle;
  topStyle: TopStyle;
  topColor: string;
  bottomStyle: BottomStyle;
  bottomColor: string;
  sneakerColor: string;
  sneakerSoleColor: string;
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Building extends Rect {
  id: string;
  kind:
    | 'house'
    | 'school'
    | 'market'
    | 'scoop'
    | 'fort_wall'
    | 'fort_tower'
    | 'greenhouse'
    | 'treehouse'
    | 'garage'
    | 'ice_cream_truck'
    | 'shed';
  roofColor: string;
  trimColor: string;
  wallColor: string;
  label?: string;
  awningColor?: string;
  chimney?: boolean;
  skylight?: boolean;
  roofRidge?: 'h' | 'v' | 'flat';
  blocksBullets?: boolean;
  destructible?: boolean;
  hp?: number;
  maxHp?: number;
}

export interface GroundFeature {
  x: number;
  y: number;
  w: number;
  h: number;
  kind:
    | 'pool'
    | 'pond'
    | 'court'
    | 'skatebowl'
    | 'ramp'
    | 'sand'
    | 'garden'
    | 'patio'
    | 'gravel'
    | 'driveway'
    | 'hopscotch'
    | 'flowerbed'
    | 'turf_patch'
    | 'plaza'
    | 'rail';
  color?: string;
  angle?: number;
  dir?: 'n' | 's' | 'e' | 'w';
  label?: string;
}

export interface Tree {
  x: number;
  y: number;
  r: number;
  color: string;
  variant: 'maple' | 'oak' | 'bush' | 'pine';
}

export interface Sprinkler {
  x: number;
  y: number;
  r: number;
  angle: number;
  active: boolean;
}

export interface Prop {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  angle: number;
  spin: number;
  kind: 'cone' | 'trashcan' | 'box' | 'crate' | 'sodacan' | 'mailbox' | 'bench' | 'hydrant' | 'tire';
  color: string;
  knocked: boolean;
  broken: boolean;
  hp: number;
  maxHp: number;
  solid?: boolean;
  missionId?: string;
  delivered?: boolean;
}

export interface Pickup {
  id: string;
  x: number;
  y: number;
  r: number;
  kind: 'coin' | 'water' | 'darts' | 'acorns' | 'juice' | 'cooler' | 'crown' | 'card';
  value: number;
  bobPhase: number;
  collected: boolean;
  respawnTimer: number;
  missionId?: string;
  cardId?: string;
  rarity?: CardRarity;
}

export interface Vehicle {
  id: string;
  type: VehicleType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  speed: number;
  color: string;
  accent: string;
  airZ: number;
  airVz: number;
  spinOffset: number;
  wheelPhase: number;
  riderId: string | null; // 'player' or npc id or null
  boostTimer: number;
  boostCooldown: number;
  bellPulse: number;
}

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  aimAngle: number;
  r: number;
  hp: number;
  maxHp: number;
  vehicleId: string | null;
  weapon: WeaponId;
  ammo: Record<WeaponId, number>;
  maxAmmo: Record<WeaponId, number>;
  fireCooldown: number;
  walkCycle: number;
  hitFlash: number;
  invulnTimer: number;
  soakedLevel: number;
  squashX: number;
  squashY: number;
  airZ: number;
  airVz: number;
  recoil: number;
  dashTimer: number;
  carryingCooler: boolean;
}

export interface Npc {
  id: string;
  role: NpcRole;
  x: number;
  y: number;
  vx: number;
  vy: number;
  homeX: number;
  homeY: number;
  angle: number;
  r: number;
  hp: number;
  maxHp: number;
  color: string;
  skinColor?: string;
  hairColor: string;
  hatColor?: string;
  weapon?: WeaponId;
  speed: number;
  state: 'idle' | 'patrol' | 'chase' | 'windup' | 'flee' | 'soaked_out';
  stateTimer: number;
  patrolTarget: Vec2;
  fireCooldown: number;
  windupTimer: number;
  windupDuration: number;
  aimAngle: number;
  hitFlash: number;
  soakedLevel: number;
  walkCycle: number;
  respawnTimer: number;
  missionId?: string;
  vehicleId?: string | null;
  alertIconTimer: number;
}

export interface Projectile {
  active: boolean;
  fromPlayer: boolean;
  ownerId: string;
  weapon: WeaponId | 'balloon' | 'paper';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  damage: number;
  life: number;
  maxLife: number;
  color: string;
  bounces: number;
  stuck: boolean;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'circle' | 'ring' | 'spark' | 'drop' | 'confetti' | 'dart_stick' | 'puddle';
  angle: number;
  spin: number;
}

export interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface BlockInfo {
  col: number;
  row: number;
  name: string;
  subtitle: string;
  x: number;
  y: number;
  w: number;
  h: number;
  lawnColor: string;
  stripeColor: string;
}

export type MissionId =
  | 'paper_route'
  | 'park_splash'
  | 'skate_tricks'
  | 'scoop_heist'
  | 'slingshot_jam'
  | 'fort_showdown'
  | 'soccer_sprint'
  | 'drivein_cleanup'
  | 'library_delivery'
  | 'creek_watch';

export interface MissionCheckpoint {
  id: string;
  x: number;
  y: number;
  r: number;
  done: boolean;
  label?: string;
}

export interface MissionDef {
  id: MissionId;
  title: string;
  shortGoal: string;
  howTo: string;
  blockName: string;
  startX: number;
  startY: number;
  rewardCash: number;
  rewardScore: number;
  recommendedWeapon?: WeaponId;
  recommendedVehicle?: VehicleType;
  timeLimit: number; // 0 = no limit
  color: string;
  icon: 'bike' | 'drop' | 'star' | 'icecream' | 'target' | 'crown';
}

export interface ActiveMissionState {
  id: MissionId;
  progress: number;
  target: number;
  timer: number;
  timeLimit: number;
  phase: number; // e.g., scoop_heist step 0=collect coolers, 1=return to truck
  checkpoints: MissionCheckpoint[];
}

export interface ShopStation {
  x: number;
  y: number;
  r: number;
  id: string;
}

export interface SafeZone {
  x: number;
  y: number;
  r: number;
  label: string;
}

export interface Upgrades {
  superTank: boolean;
  turboPedals: boolean;
  tripleSling: boolean;
  slingshotLvl: number; // 1..3
  watergunLvl: number; // 1..3
  nerfLvl: number; // 1..3
}

export interface MissionToast {
  title: string;
  subtitle: string;
  reward?: string;
  tone: 'success' | 'info' | 'warn';
  timer: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  blockName: string;
  hp: number;
  maxHp: number;
  cash: number;
  score: number;
  bestScore: number;
  troubleLevel: number; // 0..5
  troubleProgress: number; // 0..1 cooldown or buildup
  weapon: WeaponId;
  ammo: Record<WeaponId, number>;
  maxAmmo: Record<WeaponId, number>;
  vehicleType: VehicleType | null;
  vehicleSpeedKmh: number;
  boostReady: boolean;
  activeMission: {
    id: MissionId;
    title: string;
    goal: string;
    howTo: string;
    progress: number;
    target: number;
    timer: number;
    color: string;
  } | null;
  trackedMissionId: MissionId | null;
  missionList: Array<{
    id: MissionId;
    title: string;
    shortGoal: string;
    howTo: string;
    blockName: string;
    rewardCash: number;
    recommendedWeapon?: WeaponId;
    recommendedVehicle?: VehicleType;
    completed: boolean;
    active: boolean;
    color: string;
  }>;
  completedMissions: MissionId[];
  totalMissions: number;
  nextMissionName: string | null;
  prompt: { key: string; label: string } | null;
  toast: MissionToast | null;
  upgrades: Upgrades;
  muted: boolean;
  comboCount: number;
  carryingCooler: boolean;
  soakedBy: string | null;
  cameraView: CameraView;
  isNight: boolean;
  dayProgress: number; // 0..1 full cycle
  totalBlocks: number;
  zombiesCount: number;
  appearance: PlayerAppearance;
  ownedWeapons: WeaponId[];
  unlockedClothes: string[];
  collectedCards: Record<string, number>;
  totalCards: number;
  traders: TraderNpc[];
  nearbyPromptKind: 'weapons' | 'clothes' | 'cards' | 'treehouse' | 'trader' | null;
  nearbyTraderId: string | null;
  pendingPanel: { kind: 'weapons' | 'clothes' | 'cards' | 'treehouse' | 'trader'; traderId?: string; seq: number } | null;
}

export interface SavedProgress {
  bestScore: number;
  cash: number;
  completedMissions: MissionId[];
  upgrades: Upgrades;
  appearance?: PlayerAppearance;
  ownedWeapons?: WeaponId[];
  unlockedClothes?: string[];
  collectedCards?: Record<string, number>;
}
