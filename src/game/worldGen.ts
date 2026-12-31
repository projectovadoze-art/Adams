import { SKIN_TONES, SPORTS_CARDS_BY_ID } from './catalog';
import type {
  BlockInfo,
  Building,
  GroundFeature,
  MissionDef,
  Npc,
  Pickup,
  Prop,
  SafeZone,
  ShopStation,
  Sprinkler,
  StoreSpot,
  TraderNpc,
  Tree,
  Vehicle,
} from './types';

export const ROAD_W = 168;
export const BLOCK_SIZE = 920;
export const SIDEWALK_W = 36;
export const GRID_COUNT = 4;
export const WORLD_SIZE = ROAD_W * (GRID_COUNT + 1) + BLOCK_SIZE * GRID_COUNT; // 4520

export const ROAD_CENTERS = [
  ROAD_W / 2,
  ROAD_W + BLOCK_SIZE + ROAD_W / 2,
  ROAD_W * 2 + BLOCK_SIZE * 2 + ROAD_W / 2,
  ROAD_W * 3 + BLOCK_SIZE * 3 + ROAD_W / 2,
  ROAD_W * 4 + BLOCK_SIZE * 4 + ROAD_W / 2,
];

export function blockOrigin(col: number, row: number): { x: number; y: number } {
  return {
    x: ROAD_W + col * (BLOCK_SIZE + ROAD_W),
    y: ROAD_W + row * (BLOCK_SIZE + ROAD_W),
  };
}

export interface WorldData {
  blocks: BlockInfo[];
  buildings: Building[];
  features: GroundFeature[];
  trees: Tree[];
  sprinklers: Sprinkler[];
  props: Prop[];
  pickups: Pickup[];
  vehicles: Vehicle[];
  npcs: Npc[];
  missions: MissionDef[];
  safeZones: SafeZone[];
  shopStation: ShopStation;
  stores: StoreSpot[];
  traders: TraderNpc[];
  treehousePos: { x: number; y: number };
  spawnPoint: { x: number; y: number };
}

export function createWorld(): WorldData {
  const blocks: BlockInfo[] = [];
  const buildings: Building[] = [];
  const features: GroundFeature[] = [];
  const trees: Tree[] = [];
  const sprinklers: Sprinkler[] = [];
  const props: Prop[] = [];
  const pickups: Pickup[] = [];
  const vehicles: Vehicle[] = [];
  const npcs: Npc[] = [];

  let idCounter = 0;
  const uid = (prefix: string) => `${prefix}_${++idCounter}`;

  const blockMeta: Array<{ name: string; subtitle: string; lawn: string; stripe: string }> = [
    // row 0
    { name: 'Oak Grove Schoolyard', subtitle: 'Playground & hoops', lawn: '#72AE44', stripe: '#68A23C' },
    { name: 'North Park & Splash Pad', subtitle: 'Sprinklers & duck pond', lawn: '#6CAE47', stripe: '#62A13E' },
    { name: 'Briarwood Cul-de-Sac', subtitle: 'Blue Jay turf', lawn: '#75B043', stripe: '#6BA33B' },
    { name: 'Firehouse & Splash Lot', subtitle: 'Hydrants & red trucks', lawn: '#76A647', stripe: '#6C9B3F' },
    // row 1
    { name: 'Corner Market Plaza', subtitle: 'Comics & upgrades', lawn: '#72A848', stripe: '#689C40' },
    { name: 'Adams Block Home', subtitle: 'Your home base', lawn: '#77B345', stripe: '#6CA63C' },
    { name: 'Concrete Skatepark', subtitle: 'Bowls, rails & ramps', lawn: '#78AD46', stripe: '#6DA13E' },
    { name: 'Sunset Soccer Field', subtitle: 'Goals & bleachers', lawn: '#5DA643', stripe: '#53993A' },
    // row 2
    { name: 'Ice Cream Plaza', subtitle: 'Scoop Shop & truck', lawn: '#75AF48', stripe: '#6BA340' },
    { name: 'Meadow Lane Gardens', subtitle: 'Hedges & backyards', lawn: '#6AA945', stripe: '#609D3C' },
    { name: 'Cardboard Fort HQ', subtitle: 'Red Rocket castle', lawn: '#82A648', stripe: '#779A3F' },
    { name: 'Drive-In Movie Lot', subtitle: 'Big screen & snack bar', lawn: '#709E46', stripe: '#65913D' },
    // row 3
    { name: 'Library & Bike Depot', subtitle: 'Books & BMX racks', lawn: '#73AC49', stripe: '#68A040' },
    { name: 'Old Water Tower Yard', subtitle: 'Sprinklers & scrap', lawn: '#7FA345', stripe: '#74963D' },
    { name: 'Arcade & Bowling Strip', subtitle: 'Token alley & fun', lawn: '#74A148', stripe: '#69943F' },
    { name: 'Haunted Creek Woods', subtitle: 'Zombie hotspot at night', lawn: '#557D3B', stripe: '#4B7034' },
  ];

  for (let row = 0; row < GRID_COUNT; row++) {
    for (let col = 0; col < GRID_COUNT; col++) {
      const { x, y } = blockOrigin(col, row);
      const m = blockMeta[row * GRID_COUNT + col];
      blocks.push({
        col,
        row,
        name: m.name,
        subtitle: m.subtitle,
        x,
        y,
        w: BLOCK_SIZE,
        h: BLOCK_SIZE,
        lawnColor: m.lawn,
        stripeColor: m.stripe,
      });
    }
  }

  // Helper to add a mailbox next to road edge
  const addMailbox = (x: number, y: number, color = '#2F6690', missionId?: string) => {
    props.push({
      id: uid('mb'),
      x,
      y,
      vx: 0,
      vy: 0,
      r: 13,
      angle: 0,
      spin: 0,
      kind: 'mailbox',
      color,
      knocked: false,
      broken: false,
      hp: 40,
      maxHp: 40,
      solid: true,
      missionId,
    });
  };

  const addCone = (x: number, y: number) => {
    props.push({
      id: uid('cone'),
      x,
      y,
      vx: 0,
      vy: 0,
      r: 10,
      angle: 0,
      spin: 0,
      kind: 'cone',
      color: '#F97316',
      knocked: false,
      broken: false,
      hp: 15,
      maxHp: 15,
    });
  };

  const addCan = (x: number, y: number, color = '#E11D48', missionId?: string) => {
    props.push({
      id: uid('can'),
      x,
      y,
      vx: 0,
      vy: 0,
      r: 11,
      angle: Math.random() * Math.PI * 2,
      spin: 0,
      kind: 'sodacan',
      color,
      knocked: false,
      broken: false,
      hp: 20,
      maxHp: 20,
      missionId,
    });
  };

  const addTrash = (x: number, y: number) => {
    props.push({
      id: uid('trash'),
      x,
      y,
      vx: 0,
      vy: 0,
      r: 16,
      angle: 0,
      spin: 0,
      kind: 'trashcan',
      color: '#5C6773',
      knocked: false,
      broken: false,
      hp: 30,
      maxHp: 30,
      solid: true,
    });
  };

  const addCrate = (x: number, y: number, color = '#C89254') => {
    props.push({
      id: uid('crate'),
      x,
      y,
      vx: 0,
      vy: 0,
      r: 17,
      angle: (Math.random() - 0.5) * 0.2,
      spin: 0,
      kind: 'crate',
      color,
      knocked: false,
      broken: false,
      hp: 32,
      maxHp: 32,
      solid: true,
    });
  };

  const addCoin = (x: number, y: number, value = 5) => {
    pickups.push({
      id: uid('coin'),
      x,
      y,
      r: 12,
      kind: 'coin',
      value,
      bobPhase: Math.random() * Math.PI * 2,
      collected: false,
      respawnTimer: 0,
    });
  };

  const addPickup = (
    x: number,
    y: number,
    kind: Pickup['kind'],
    value: number,
    missionId?: string
  ) => {
    pickups.push({
      id: uid(kind),
      x,
      y,
      r: kind === 'cooler' || kind === 'crown' ? 18 : 14,
      kind,
      value,
      bobPhase: Math.random() * Math.PI * 2,
      collected: false,
      respawnTimer: 0,
      missionId,
    });
  };

  const addVehicle = (
    type: Vehicle['type'],
    x: number,
    y: number,
    angle: number,
    color: string,
    accent: string
  ) => {
    vehicles.push({
      id: uid(type),
      type,
      x,
      y,
      vx: 0,
      vy: 0,
      angle,
      speed: 0,
      color,
      accent,
      airZ: 0,
      airVz: 0,
      spinOffset: 0,
      wheelPhase: 0,
      riderId: null,
      boostTimer: 0,
      boostCooldown: 0,
      bellPulse: 0,
    });
  };

  const addNpc = (
    role: Npc['role'],
    x: number,
    y: number,
    opts?: {
      color?: string;
      hatColor?: string;
      weapon?: Npc['weapon'];
      missionId?: string;
      hp?: number;
      speed?: number;
    }
  ) => {
    const hairPalette = ['#1F1B18', '#3B2F2F', '#7C4D25', '#C89B3C', '#242124', '#8B3A2B', '#0F172A'];
    const roleDefaults: Record<Npc['role'], { color: string; hp: number; speed: number; hat?: string }> = {
      civilian: { color: '#38BDF8', hp: 110, speed: 98 },
      scout: { color: '#2563EB', hp: 215, speed: 132, hat: '#1D4ED8' },
      rocket: { color: '#DC2626', hp: 265, speed: 142, hat: '#991B1B' },
      captain: { color: '#991B1B', hp: 620, speed: 155, hat: '#F59E0B' },
      monitor: { color: '#F59E0B', hp: 255, speed: 168, hat: '#1E293B' },
      parent: { color: '#6D28D9', hp: 325, speed: 174, hat: '#E2E8F0' },
      zombie: { color: '#4D7C0F', hp: 250, speed: 128 },
    };
    const def = roleDefaults[role];
    const skin = SKIN_TONES[Math.floor(Math.random() * SKIN_TONES.length)].color;
    npcs.push({
      id: uid(role),
      role,
      x,
      y,
      vx: 0,
      vy: 0,
      homeX: x,
      homeY: y,
      angle: Math.random() * Math.PI * 2,
      r: role === 'captain' ? 20 : role === 'parent' ? 18 : 15,
      hp: opts?.hp ?? def.hp,
      maxHp: opts?.hp ?? def.hp,
      color: opts?.color ?? def.color,
      skinColor: skin,
      hairColor: hairPalette[Math.floor(Math.random() * hairPalette.length)],
      hatColor: opts?.hatColor ?? def.hat,
      weapon: opts?.weapon ?? (role === 'civilian' ? undefined : role === 'monitor' || role === 'parent' ? 'watergun' : role === 'captain' ? 'nerf' : 'watergun'),
      speed: opts?.speed ?? def.speed,
      state: 'patrol',
      stateTimer: 1 + Math.random() * 2,
      patrolTarget: { x: x + (Math.random() - 0.5) * 140, y: y + (Math.random() - 0.5) * 140 },
      fireCooldown: 1 + Math.random() * 1.5,
      windupTimer: 0,
      windupDuration: role === 'captain' ? 0.65 : 0.45,
      aimAngle: 0,
      hitFlash: 0,
      soakedLevel: 0,
      walkCycle: Math.random() * Math.PI * 2,
      respawnTimer: 0,
      missionId: opts?.missionId,
      vehicleId: null,
      alertIconTimer: 0,
    });
  };

  // =========================================================================
  // BLOCK (0, 0): OAK GROVE SCHOOLYARD
  // =========================================================================
  {
    const { x, y } = blockOrigin(0, 0);
    // Main brick school building
    buildings.push({
      id: uid('b'),
      kind: 'school',
      x: x + 90,
      y: y + 80,
      w: 440,
      h: 210,
      roofColor: '#8B4A3B',
      trimColor: '#EFE6D5',
      wallColor: '#B55D47',
      label: 'OAK GROVE SCHOOL',
      skylight: true,
      roofRidge: 'h',
      blocksBullets: true,
    });
    // Sandbox & playground
    features.push({ x: x + 590, y: y + 95, w: 230, h: 190, kind: 'sand' });
    features.push({ x: x + 95, y: y + 360, w: 340, h: 240, kind: 'court', color: '#3978A8', label: 'HOOPS' });
    features.push({ x: x + 510, y: y + 380, w: 280, h: 160, kind: 'plaza' });
    features.push({ x: x + 550, y: y + 415, w: 180, h: 64, kind: 'hopscotch' });
    // School walkway
    features.push({ x: x + 220, y: y + 610, w: 460, h: 210, kind: 'driveway' });
    // Trees
    trees.push(
      { x: x + 90, y: y + 730, r: 46, color: '#4E8C34', variant: 'oak' },
      { x: x + 780, y: y + 670, r: 44, color: '#58943A', variant: 'maple' },
      { x: x + 770, y: y + 800, r: 32, color: '#C8762C', variant: 'maple' }
    );
    // Schoolyard rides
    addVehicle('bike', x + 500, y + 660, 0, '#EF4444', '#FDE047');
    addVehicle('scooter', x + 550, y + 690, 0.3, '#0EA5E9', '#FFFFFF');
    // Pickups & ammo
    addPickup(x + 680, y + 240, 'acorns', 12);
    addPickup(x + 140, y + 640, 'juice', 35);
    addCoin(x + 260, y + 480, 10);
    addCoin(x + 650, y + 450, 5);
    addCoin(x + 710, y + 180, 5);
    // Slingshot mission soda cans (6 golden cans!)
    addCan(x + 125, y + 320, '#F59E0B', 'slingshot_jam');
    addCan(x + 415, y + 320, '#F59E0B', 'slingshot_jam');
    addCan(x + 560, y + 315, '#F59E0B', 'slingshot_jam');
    addCan(x + 810, y + 320, '#F59E0B', 'slingshot_jam');
    addCan(x + 465, y + 575, '#F59E0B', 'slingshot_jam');
    addCan(x + 810, y + 560, '#F59E0B', 'slingshot_jam');
    // Extras
    addCrate(x + 740, y + 520);
    addTrash(x + 545, y + 570);
    addNpc('civilian', x + 280, y + 520);
    addNpc('monitor', x + 620, y + 600);
  }

  // =========================================================================
  // BLOCK (1, 0): NORTH PARK & SPLASH PAD
  // =========================================================================
  {
    const { x, y } = blockOrigin(1, 0);
    // Winding gravel paths
    features.push({ x: x + 410, y: y + 40, w: 100, h: 840, kind: 'gravel' });
    features.push({ x: x + 40, y: y + 410, w: 840, h: 100, kind: 'gravel' });
    // Splash pad plaza
    features.push({ x: x + 120, y: y + 120, w: 260, h: 260, kind: 'plaza' });
    // Duck pond
    features.push({ x: x + 530, y: y + 120, w: 290, h: 250, kind: 'pond' });
    // Flower beds
    features.push({ x: x + 110, y: y + 570, w: 240, h: 110, kind: 'flowerbed' });
    features.push({ x: x + 560, y: y + 600, w: 240, h: 130, kind: 'flowerbed' });
    // Spinning sprinklers (instant water refill!)
    sprinklers.push(
      { x: x + 200, y: y + 200, r: 95, angle: 0, active: true },
      { x: x + 310, y: y + 300, r: 95, angle: 1.5, active: true }
    );
    // Park gazebo / shed
    buildings.push({
      id: uid('b'),
      kind: 'shed',
      x: x + 600,
      y: y + 760,
      w: 140,
      h: 90,
      roofColor: '#4F772D',
      trimColor: '#F3E9D2',
      wallColor: '#C29A6C',
      roofRidge: 'h',
      blocksBullets: true,
    });
    // Lush park trees
    trees.push(
      { x: x + 110, y: y + 760, r: 48, color: '#478A32', variant: 'oak' },
      { x: x + 240, y: y + 790, r: 40, color: '#C66D28', variant: 'maple' },
      { x: x + 800, y: y + 780, r: 44, color: '#3F7D2E', variant: 'pine' },
      { x: x + 120, y: y + 480, r: 30, color: '#589D3D', variant: 'bush' },
      { x: x + 810, y: y + 110, r: 42, color: '#518F38', variant: 'oak' },
      { x: x + 460, y: y + 760, r: 36, color: '#D47F2F', variant: 'maple' }
    );
    // Park Blue Jay Scouts (mission targets for park_splash!)
    addNpc('scout', x + 190, y + 310, { missionId: 'park_splash', weapon: 'watergun' });
    addNpc('scout', x + 320, y + 180, { missionId: 'park_splash', weapon: 'watergun' });
    addNpc('scout', x + 520, y + 440, { missionId: 'park_splash', weapon: 'watergun' });
    addNpc('scout', x + 680, y + 490, { missionId: 'park_splash', weapon: 'nerf' });
    addNpc('scout', x + 340, y + 650, { missionId: 'park_splash', weapon: 'watergun' });
    // Park extras
    addPickup(x + 255, y + 255, 'water', 60);
    addPickup(x + 690, y + 430, 'darts', 20);
    addPickup(x + 170, y + 720, 'juice', 35);
    addCoin(x + 460, y + 200, 5);
    addCoin(x + 460, y + 620, 5);
    addCoin(x + 710, y + 580, 10);
    addVehicle('scooter', x + 495, y + 700, -Math.PI / 2, '#10B981', '#FDE047');
    addTrash(x + 390, y + 540);
  }

  // =========================================================================
  // BLOCK (2, 0): BRIARWOOD CUL-DE-SAC (Blue Jay Turf)
  // =========================================================================
  {
    const { x, y } = blockOrigin(2, 0);
    // Driveway loop
    features.push({ x: x + 280, y: y + 260, w: 360, h: 360, kind: 'plaza' });
    // Suburban houses
    buildings.push(
      {
        id: uid('b'),
        kind: 'house',
        x: x + 90,
        y: y + 90,
        w: 230,
        h: 160,
        roofColor: '#4A6B82',
        trimColor: '#F6F3EC',
        wallColor: '#DDE3E8',
        chimney: true,
        roofRidge: 'h',
        blocksBullets: true,
      },
      {
        id: uid('b'),
        kind: 'house',
        x: x + 560,
        y: y + 90,
        w: 250,
        h: 170,
        roofColor: '#6C584C',
        trimColor: '#FAF5EE',
        wallColor: '#EAE0D5',
        chimney: true,
        roofRidge: 'v',
        blocksBullets: true,
      },
      {
        id: uid('b'),
        kind: 'treehouse',
        x: x + 120,
        y: y + 620,
        w: 170,
        h: 150,
        roofColor: '#8A603A',
        trimColor: '#EBD3A9',
        wallColor: '#B58352',
        label: 'TREEHOUSE',
        roofRidge: 'flat',
        blocksBullets: true,
      },
      {
        id: uid('b'),
        kind: 'house',
        x: x + 560,
        y: y + 630,
        w: 240,
        h: 160,
        roofColor: '#5B7C67',
        trimColor: '#F5F2EA',
        wallColor: '#E6E4D8',
        chimney: true,
        roofRidge: 'h',
        blocksBullets: true,
      }
    );
    // Backyard pool!
    features.push({ x: x + 630, y: y + 320, w: 210, h: 160, kind: 'patio' });
    features.push({ x: x + 650, y: y + 340, w: 170, h: 120, kind: 'pool' });
    // Trees
    trees.push(
      { x: x + 440, y: y + 120, r: 44, color: '#4E8C34', variant: 'oak' },
      { x: x + 130, y: y + 430, r: 46, color: '#C66D28', variant: 'maple' },
      { x: x + 420, y: y + 770, r: 42, color: '#58943A', variant: 'maple' }
    );
    // Rides & loot
    addVehicle('bike', x + 360, y + 580, 0.4, '#3B82F6', '#FFFFFF');
    addVehicle('skateboard', x + 480, y + 340, -0.3, '#F97316', '#1E293B');
    addCoin(x + 440, y + 430, 10);
    addCoin(x + 690, y + 520, 5);
    addCoin(x + 210, y + 320, 5);
    addPickup(x + 250, y + 790, 'darts', 24);
    addPickup(x + 730, y + 490, 'water', 60);
    addMailbox(x + 40, y + 230);
    addMailbox(x + 870, y + 230);
    addNpc('scout', x + 350, y + 410);
    addNpc('scout', x + 470, y + 520);
  }

  // =========================================================================
  // BLOCK (0, 1): CORNER MARKET & COMIC SHOP (Upgrades!)
  // =========================================================================
  {
    const { x, y } = blockOrigin(0, 1);
    // Parking & plaza
    features.push({ x: x + 50, y: y + 450, w: 820, h: 390, kind: 'plaza' });
    // Strip mall buildings
    buildings.push(
      {
        id: uid('b'),
        kind: 'market',
        x: x + 85,
        y: y + 95,
        w: 360,
        h: 220,
        roofColor: '#5B6270',
        trimColor: '#F7F3E9',
        wallColor: '#F0E4CE',
        awningColor: '#E11D48',
        label: 'BLASTER GEAR',
        skylight: true,
        roofRidge: 'flat',
        blocksBullets: true,
      },
      {
        id: uid('b'),
        kind: 'market',
        x: x + 475,
        y: y + 95,
        w: 350,
        h: 220,
        roofColor: '#525B6B',
        trimColor: '#F7F3E9',
        wallColor: '#FCE7F3',
        awningColor: '#EC4899',
        label: 'FRESH THREADS',
        roofRidge: 'flat',
        blocksBullets: true,
      }
    );
    // Cones & trash & crates
    addCone(x + 210, y + 540);
    addCone(x + 250, y + 540);
    addCone(x + 290, y + 540);
    addTrash(x + 445, y + 345);
    addTrash(x + 810, y + 345);
    addCrate(x + 120, y + 660);
    addCrate(x + 165, y + 660);
    addCrate(x + 760, y + 680);
    // Mission cooler #1 for scoop_heist
    addPickup(x + 780, y + 580, 'cooler', 1, 'scoop_heist');
    // Pickups & vehicles
    addPickup(x + 260, y + 370, 'juice', 40);
    addPickup(x + 620, y + 370, 'darts', 25);
    addCoin(x + 560, y + 660, 10);
    addCoin(x + 360, y + 720, 5);
    addVehicle('bike', x + 360, y + 580, -Math.PI / 2, '#F59E0B', '#111827');
    addVehicle('scooter', x + 650, y + 740, Math.PI, '#EC4899', '#FFFFFF');
    // Trees
    trees.push(
      { x: x + 100, y: y + 790, r: 34, color: '#58943A', variant: 'maple' },
      { x: x + 820, y: y + 790, r: 34, color: '#D17A2F', variant: 'maple' }
    );
    addNpc('civilian', x + 320, y + 400);
    addNpc('civilian', x + 640, y + 560);
    addNpc('rocket', x + 760, y + 530, { missionId: 'scoop_heist' });
  }

  // =========================================================================
  // BLOCK (1, 1): MAPLE BLOCK HOME (Player Base & Paper Route Start!)
  // =========================================================================
  {
    const { x, y } = blockOrigin(1, 1);
    // Center driveways & walkways
    features.push({ x: x + 340, y: y + 340, w: 240, h: 240, kind: 'plaza' });
    features.push({ x: x + 190, y: y + 250, w: 110, h: 170, kind: 'driveway' });
    features.push({ x: x + 620, y: y + 250, w: 110, h: 170, kind: 'driveway' });
    features.push({ x: x + 190, y: y + 500, w: 110, h: 170, kind: 'driveway' });
    features.push({ x: x + 620, y: y + 500, w: 110, h: 170, kind: 'driveway' });
    // 4 Cozy neighborhood houses around the center court
    buildings.push(
      {
        id: uid('b'),
        kind: 'house',
        x: x + 85,
        y: y + 85,
        w: 225,
        h: 165,
        roofColor: '#A8533F', // Player's home!
        trimColor: '#FBF7EE',
        wallColor: '#F2E7D3',
        label: 'YOUR HOUSE',
        chimney: true,
        roofRidge: 'h',
        blocksBullets: true,
      },
      {
        id: uid('b'),
        kind: 'house',
        x: x + 610,
        y: y + 85,
        w: 225,
        h: 165,
        roofColor: '#4B6B7A',
        trimColor: '#F8F5EE',
        wallColor: '#E3EAF0',
        chimney: true,
        roofRidge: 'h',
        blocksBullets: true,
      },
      {
        id: uid('b'),
        kind: 'house',
        x: x + 85,
        y: y + 665,
        w: 225,
        h: 165,
        roofColor: '#5D7B57',
        trimColor: '#F8F5EE',
        wallColor: '#EAE8DC',
        chimney: true,
        roofRidge: 'h',
        blocksBullets: true,
      },
      {
        id: uid('b'),
        kind: 'house',
        x: x + 610,
        y: y + 665,
        w: 225,
        h: 165,
        roofColor: '#9C7248',
        trimColor: '#FAF5EC',
        wallColor: '#F0E3CE',
        chimney: true,
        roofRidge: 'h',
        blocksBullets: true,
      }
    );
    // YOUR CLUBHOUSE TREEHOUSE (keeps all your Sports Cards, Weapons & Outfits!)
    buildings.push({
      id: 'home_treehouse',
      kind: 'treehouse',
      x: x + 382,
      y: y + 68,
      w: 156,
      h: 126,
      roofColor: '#1F6F4A',
      trimColor: '#FDE047',
      wallColor: '#B58352',
      label: 'YOUR TREEHOUSE',
      roofRidge: 'flat',
      blocksBullets: true,
    });
    // Home yard sprinkler (off to the side of the driveway)
    sprinklers.push({ x: x + 210, y: y + 575, r: 78, angle: 0.7, active: true });
    // Mailboxes for Paper Route mission (5 around Home Block edges!)
    addMailbox(x + 35, y + 165, '#DC2626', 'paper_route');
    addMailbox(x + 885, y + 165, '#2563EB', 'paper_route');
    addMailbox(x + 35, y + 745, '#16A34A', 'paper_route');
    addMailbox(x + 885, y + 745, '#F59E0B', 'paper_route');
    addMailbox(x + 460, y + 885, '#9333EA', 'paper_route');
    // Starter driveway rides! Right next to spawn so player can hop on immediately!
    addVehicle('bike', x + 390, y + 360, 0, '#E11D48', '#FDE047'); // Red BMX
    addVehicle('scooter', x + 460, y + 355, 0.25, '#06B6D4', '#FFFFFF'); // Cyan Scooter
    addVehicle('skateboard', x + 530, y + 360, -0.2, '#F59E0B', '#1F2937'); // Gold Skateboard
    // Maple trees framing the block
    trees.push(
      { x: x + 78, y: y + 460, r: 44, color: '#D47F2A', variant: 'maple' },
      { x: x + 840, y: y + 460, r: 44, color: '#4E8C34', variant: 'oak' },
      { x: x + 355, y: y + 755, r: 32, color: '#5D9B3D', variant: 'bush' },
      { x: x + 565, y: y + 755, r: 32, color: '#C66D28', variant: 'maple' }
    );
    // Starter coins & ammo trail leading outwards
    addCoin(x + 460, y + 575, 5);
    addCoin(x + 460, y + 635, 5);
    addCoin(x + 310, y + 460, 5);
    addCoin(x + 610, y + 460, 5);
    addPickup(x + 380, y + 600, 'acorns', 10);
    addPickup(x + 540, y + 600, 'darts', 15);
    addTrash(x + 335, y + 235);
    addCone(x + 575, y + 235);
    addNpc('civilian', x + 260, y + 460);
    addNpc('civilian', x + 660, y + 460);
  }

  // =========================================================================
  // BLOCK (2, 1): CONCRETE SKATEPARK
  // =========================================================================
  {
    const { x, y } = blockOrigin(2, 1);
    // Full concrete slab
    features.push({ x: x + 50, y: y + 50, w: 820, h: 820, kind: 'plaza' });
    // Deep sunken skatebowl
    features.push({ x: x + 115, y: y + 115, w: 300, h: 260, kind: 'skatebowl' });
    // Boost Ramps! (launches bikes/scooters/skateboards!)
    features.push({ x: x + 500, y: y + 130, w: 120, h: 170, kind: 'ramp', dir: 'e', label: 'BOOST' });
    features.push({ x: x + 640, y: y + 360, w: 170, h: 120, kind: 'ramp', dir: 's', label: 'AIR' });
    features.push({ x: x + 290, y: y + 600, w: 120, h: 170, kind: 'ramp', dir: 'w', label: 'BOOST' });
    features.push({ x: x + 120, y: y + 450, w: 160, h: 110, kind: 'ramp', dir: 'n', label: 'AIR' });
    // Grind rails
    features.push({ x: x + 460, y: y + 440, w: 130, h: 14, kind: 'rail' });
    features.push({ x: x + 520, y: y + 640, w: 180, h: 14, kind: 'rail' });
    // Mural / shack wall
    buildings.push({
      id: uid('b'),
      kind: 'shed',
      x: x + 700,
      y: y + 90,
      w: 130,
      h: 95,
      roofColor: '#374151',
      trimColor: '#FDE047',
      wallColor: '#4B5563',
      label: 'SKATE',
      roofRidge: 'flat',
      blocksBullets: true,
    });
    // Rides!
    addVehicle('skateboard', x + 420, y + 520, 0, '#A855F7', '#FDE047');
    addVehicle('skateboard', x + 480, y + 520, 0.5, '#14B8A6', '#FFFFFF');
    addVehicle('bike', x + 680, y + 260, Math.PI, '#F97316', '#FFFFFF');
    addVehicle('scooter', x + 190, y + 690, -0.5, '#3B82F6', '#FDE047');
    // Coins on lines
    addCoin(x + 265, y + 245, 10);
    addCoin(x + 660, y + 215, 10);
    addCoin(x + 725, y + 520, 10);
    addCoin(x + 220, y + 685, 10);
    addPickup(x + 560, y + 510, 'juice', 35);
    addCone(x + 440, y + 200);
    addCone(x + 440, y + 240);
    addCone(x + 440, y + 280);
    addNpc('civilian', x + 360, y + 400);
  }

  // =========================================================================
  // BLOCK (0, 2): ICE CREAM PLAZA
  // =========================================================================
  {
    const { x, y } = blockOrigin(0, 2);
    features.push({ x: x + 60, y: y + 60, w: 800, h: 800, kind: 'plaza' });
    // Scoop Shop
    buildings.push({
      id: uid('b'),
      kind: 'scoop',
      x: x + 95,
      y: y + 95,
      w: 360,
      h: 210,
      roofColor: '#EC8FB0',
      trimColor: '#FFF9F2',
      wallColor: '#FCEBF0',
      awningColor: '#0EA5E9',
      label: 'SCOOP SHOP',
      skylight: true,
      roofRidge: 'flat',
      blocksBullets: true,
    });
    // Parked Iconic Ice Cream Truck!
    buildings.push({
      id: uid('b'),
      kind: 'ice_cream_truck',
      x: x + 550,
      y: y + 185,
      w: 220,
      h: 105,
      roofColor: '#FFF7ED',
      trimColor: '#FB7185',
      wallColor: '#FED7AA',
      awningColor: '#10B981',
      label: 'SCOOPS',
      roofRidge: 'flat',
      blocksBullets: true,
    });
    // Plaza splash fountain
    features.push({ x: x + 360, y: y + 490, w: 180, h: 180, kind: 'pool' });
    sprinklers.push({ x: x + 450, y: y + 580, r: 105, angle: 2.1, active: true });
    // Trees
    trees.push(
      { x: x + 130, y: y + 760, r: 44, color: '#58943A', variant: 'maple' },
      { x: x + 780, y: y + 760, r: 44, color: '#D47F2F', variant: 'maple' },
      { x: x + 780, y: y + 430, r: 36, color: '#4F8D35', variant: 'oak' }
    );
    // Pickups & rides
    addPickup(x + 260, y + 390, 'juice', 50);
    addPickup(x + 650, y + 360, 'water', 60);
    addCoin(x + 170, y + 580, 10);
    addCoin(x + 710, y + 580, 10);
    addCoin(x + 450, y + 770, 5);
    addVehicle('bike', x + 220, y + 480, 0.8, '#EC4899', '#FFFFFF');
    addVehicle('scooter', x + 680, y + 660, -0.8, '#FACC15', '#1F2937');
    addNpc('civilian', x + 330, y + 370);
    addNpc('civilian', x + 590, y + 420);
  }

  // =========================================================================
  // BLOCK (1, 2): MEADOW LANE GARDENS
  // =========================================================================
  {
    const { x, y } = blockOrigin(1, 2);
    // Garden beds & patio
    features.push({ x: x + 100, y: y + 100, w: 280, h: 170, kind: 'garden' });
    features.push({ x: x + 520, y: y + 100, w: 280, h: 170, kind: 'garden' });
    features.push({ x: x + 320, y: y + 340, w: 280, h: 240, kind: 'patio' });
    features.push({ x: x + 370, y: y + 390, w: 180, h: 140, kind: 'pool' });
    features.push({ x: x + 100, y: y + 650, w: 260, h: 150, kind: 'flowerbed' });
    features.push({ x: x + 560, y: y + 650, w: 260, h: 150, kind: 'flowerbed' });
    // Greenhouse
    buildings.push({
      id: uid('b'),
      kind: 'greenhouse',
      x: x + 95,
      y: y + 380,
      w: 165,
      h: 160,
      roofColor: '#A7E3DC',
      trimColor: '#F3F7F6',
      wallColor: '#76C7BE',
      label: 'GREENHOUSE',
      skylight: true,
      roofRidge: 'v',
      blocksBullets: true,
    });
    // Hedge bushes creating cool sneaky alleys
    trees.push(
      { x: x + 460, y: y + 185, r: 34, color: '#3F7E2E', variant: 'bush' },
      { x: x + 730, y: y + 460, r: 44, color: '#4E8C34', variant: 'oak' },
      { x: x + 460, y: y + 735, r: 46, color: '#C66D28', variant: 'maple' },
      { x: x + 170, y: y + 600, r: 30, color: '#589D3D', variant: 'bush' },
      { x: x + 760, y: y + 600, r: 30, color: '#589D3D', variant: 'bush' }
    );
    // Scoop heist cooler #2 & #3
    addPickup(x + 210, y + 190, 'cooler', 1, 'scoop_heist');
    addPickup(x + 710, y + 730, 'cooler', 1, 'scoop_heist');
    // Guards
    addNpc('rocket', x + 280, y + 210, { missionId: 'scoop_heist' });
    addNpc('rocket', x + 650, y + 680, { missionId: 'scoop_heist' });
    // Extras
    addPickup(x + 690, y + 200, 'acorns', 14);
    addPickup(x + 460, y + 610, 'water', 60);
    addCoin(x + 210, y + 720, 10);
    addCoin(x + 700, y + 320, 5);
    addVehicle('bike', x + 460, y + 280, 0, '#10B981', '#FFFFFF');
    addCrate(x + 650, y + 460);
  }

  // =========================================================================
  // BLOCK (2, 2): CARDBOARD FORT HQ (Red Rocket Turf & Finale!)
  // =========================================================================
  {
    const { x, y } = blockOrigin(2, 2);
    // Dirt lot base
    features.push({ x: x + 70, y: y + 70, w: 780, h: 780, kind: 'sand', color: '#C9AE82' });
    features.push({ x: x + 240, y: y + 240, w: 440, h: 440, kind: 'gravel' });
    // Giant Cardboard Castle Walls (with gates to enter!)
    buildings.push(
      // North wall split
      {
        id: uid('b'),
        kind: 'fort_wall',
        x: x + 150,
        y: y + 150,
        w: 220,
        h: 48,
        roofColor: '#C5935A',
        trimColor: '#8B5E34',
        wallColor: '#B58149',
        roofRidge: 'flat',
        blocksBullets: true,
      },
      {
        id: uid('b'),
        kind: 'fort_wall',
        x: x + 540,
        y: y + 150,
        w: 220,
        h: 48,
        roofColor: '#C5935A',
        trimColor: '#8B5E34',
        wallColor: '#B58149',
        roofRidge: 'flat',
        blocksBullets: true,
      },
      // South wall split
      {
        id: uid('b'),
        kind: 'fort_wall',
        x: x + 150,
        y: y + 710,
        w: 220,
        h: 48,
        roofColor: '#C5935A',
        trimColor: '#8B5E34',
        wallColor: '#B58149',
        roofRidge: 'flat',
        blocksBullets: true,
      },
      {
        id: uid('b'),
        kind: 'fort_wall',
        x: x + 540,
        y: y + 710,
        w: 220,
        h: 48,
        roofColor: '#C5935A',
        trimColor: '#8B5E34',
        wallColor: '#B58149',
        roofRidge: 'flat',
        blocksBullets: true,
      },
      // West wall
      {
        id: uid('b'),
        kind: 'fort_wall',
        x: x + 150,
        y: y + 198,
        w: 48,
        h: 210,
        roofColor: '#BE8C52',
        trimColor: '#8B5E34',
        wallColor: '#AD7B43',
        roofRidge: 'flat',
        blocksBullets: true,
      },
      {
        id: uid('b'),
        kind: 'fort_wall',
        x: x + 150,
        y: y + 510,
        w: 48,
        h: 200,
        roofColor: '#BE8C52',
        trimColor: '#8B5E34',
        wallColor: '#AD7B43',
        roofRidge: 'flat',
        blocksBullets: true,
      },
      // East wall
      {
        id: uid('b'),
        kind: 'fort_wall',
        x: x + 712,
        y: y + 198,
        w: 48,
        h: 512,
        roofColor: '#BE8C52',
        trimColor: '#8B5E34',
        wallColor: '#AD7B43',
        roofRidge: 'flat',
        blocksBullets: true,
      },
      // Center Watchtower Keep
      {
        id: uid('b'),
        kind: 'fort_tower',
        x: x + 400,
        y: y + 390,
        w: 120,
        h: 120,
        roofColor: '#DC2626',
        trimColor: '#FDE047',
        wallColor: '#B58149',
        label: 'FORT HQ',
        roofRidge: 'flat',
        blocksBullets: true,
      }
    );
    // Crates & barricades inside
    addCrate(x + 280, y + 300);
    addCrate(x + 620, y + 300);
    addCrate(x + 280, y + 600);
    addCrate(x + 620, y + 600);
    addCone(x + 420, y + 115);
    addCone(x + 490, y + 115);
    // Red Rocket Defenders + Boss Captain!
    addNpc('rocket', x + 310, y + 260, { missionId: 'fort_showdown', weapon: 'nerf' });
    addNpc('rocket', x + 590, y + 260, { missionId: 'fort_showdown', weapon: 'watergun' });
    addNpc('rocket', x + 280, y + 520, { missionId: 'fort_showdown', weapon: 'slingshot' });
    addNpc('rocket', x + 630, y + 520, { missionId: 'fort_showdown', weapon: 'nerf' });
    addNpc('rocket', x + 460, y + 640, { missionId: 'fort_showdown', weapon: 'watergun' });
    addNpc('captain', x + 460, y + 265, { missionId: 'fort_showdown', weapon: 'nerf' });
    // Crown pickup inside courtyard (spawns active during mission or collectible at end!)
    addPickup(x + 460, y + 560, 'crown', 1, 'fort_showdown');
    // Ammo around fort perimeter
    addPickup(x + 110, y + 460, 'darts', 30);
    addPickup(x + 810, y + 460, 'juice', 50);
    addPickup(x + 455, y + 815, 'acorns', 16);
    addCoin(x + 240, y + 240, 15);
    addCoin(x + 670, y + 670, 15);
    addVehicle('skateboard', x + 100, y + 100, 0.7, '#DC2626', '#FDE047');
  }

  // =========================================================================
  // NEW EXPANSION BLOCKS (Col 3 & Row 3 -> 16 TOTAL BLOCKS!)
  // =========================================================================

  // BLOCK (3, 0): FIREHOUSE & SPLASH LOT
  {
    const { x, y } = blockOrigin(3, 0);
    features.push({ x: x + 60, y: y + 360, w: 800, h: 480, kind: 'plaza' });
    buildings.push({
      id: uid('b'),
      kind: 'school',
      x: x + 100,
      y: y + 85,
      w: 390,
      h: 210,
      roofColor: '#991B1B',
      trimColor: '#FFFDF8',
      wallColor: '#DC2626',
      label: 'FIREHOUSE 4',
      roofRidge: 'flat',
      blocksBullets: true,
    });
    sprinklers.push(
      { x: x + 660, y: y + 220, r: 105, angle: 0.4, active: true },
      { x: x + 660, y: y + 600, r: 95, angle: 1.9, active: true }
    );
    addVehicle('bike', x + 260, y + 520, 0, '#EF4444', '#FFFFFF');
    addVehicle('scooter', x + 390, y + 620, 0.5, '#FACC15', '#1E293B');
    addPickup(x + 660, y + 220, 'water', 60);
    addPickup(x + 200, y + 660, 'juice', 45);
    addCoin(x + 520, y + 480, 15);
    addCoin(x + 760, y + 720, 10);
    addCrate(x + 140, y + 460);
    addCrate(x + 190, y + 460);
    addNpc('scout', x + 560, y + 460);
    addNpc('monitor', x + 320, y + 430);
    trees.push({ x: x + 780, y: y + 120, r: 42, color: '#4E8C34', variant: 'oak' });
  }

  // BLOCK (3, 1): SUNSET SOCCER FIELD
  {
    const { x, y } = blockOrigin(3, 1);
    features.push({ x: x + 100, y: y + 120, w: 720, h: 680, kind: 'court', color: '#2F855A', label: 'SOCCER' });
    buildings.push({
      id: uid('b'),
      kind: 'shed',
      x: x + 670,
      y: y + 65,
      w: 150,
      h: 70,
      roofColor: '#374151',
      trimColor: '#FDE047',
      wallColor: '#64748B',
      label: 'SNACK BAR',
      roofRidge: 'flat',
      blocksBullets: true,
    });
    addVehicle('bike', x + 180, y + 460, 0, '#10B981', '#FDE047');
    addVehicle('skateboard', x + 720, y + 460, Math.PI, '#F97316', '#FFFFFF');
    addCoin(x + 460, y + 460, 15);
    addCoin(x + 460, y + 260, 10);
    addCoin(x + 460, y + 660, 10);
    addPickup(x + 460, y + 180, 'darts', 25);
    addPickup(x + 460, y + 740, 'juice', 40);
    addNpc('scout', x + 340, y + 360);
    addNpc('rocket', x + 590, y + 540);
    addNpc('civilian', x + 460, y + 520);
  }

  // BLOCK (3, 2): DRIVE-IN MOVIE LOT
  {
    const { x, y } = blockOrigin(3, 2);
    features.push({ x: x + 55, y: y + 55, w: 810, h: 810, kind: 'plaza' });
    buildings.push({
      id: uid('b'),
      kind: 'market',
      x: x + 180,
      y: y + 90,
      w: 560,
      h: 120,
      roofColor: '#1E293B',
      trimColor: '#FDE047',
      wallColor: '#334155',
      label: 'STARLIGHT DRIVE-IN',
      roofRidge: 'flat',
      blocksBullets: true,
    });
    addCrate(x + 260, y + 380);
    addCrate(x + 620, y + 380);
    addCone(x + 360, y + 580);
    addCone(x + 420, y + 580);
    addCone(x + 480, y + 580);
    addVehicle('scooter', x + 460, y + 710, -Math.PI / 2, '#A855F7', '#FDE047');
    addVehicle('bike', x + 220, y + 690, -0.4, '#38BDF8', '#FFFFFF');
    addCoin(x + 460, y + 430, 15);
    addCoin(x + 710, y + 680, 10);
    addPickup(x + 170, y + 350, 'acorns', 15);
    addPickup(x + 750, y + 350, 'darts', 25);
    addNpc('rocket', x + 360, y + 320);
    addNpc('rocket', x + 560, y + 320);
    addNpc('civilian', x + 460, y + 610);
  }

  // BLOCK (0, 3): LIBRARY & BIKE DEPOT
  {
    const { x, y } = blockOrigin(0, 3);
    features.push({ x: x + 70, y: y + 420, w: 780, h: 420, kind: 'driveway' });
    buildings.push({
      id: uid('b'),
      kind: 'school',
      x: x + 120,
      y: y + 95,
      w: 390,
      h: 215,
      roofColor: '#4B6B82',
      trimColor: '#F6F1E5',
      wallColor: '#CBD5E1',
      label: 'TOWN LIBRARY',
      skylight: true,
      roofRidge: 'h',
      blocksBullets: true,
    });
    buildings.push({
      id: uid('b'),
      kind: 'house',
      x: x + 565,
      y: y + 115,
      w: 240,
      h: 175,
      roofColor: '#2F6F4E',
      trimColor: '#FFFDF8',
      wallColor: '#E2E8F0',
      label: 'BIKE DEPOT',
      awningColor: '#F59E0B',
      roofRidge: 'flat',
      blocksBullets: true,
    });
    addVehicle('bike', x + 620, y + 460, 0, '#F59E0B', '#111827');
    addVehicle('bike', x + 690, y + 460, 0.3, '#0EA5E9', '#FFFFFF');
    addVehicle('scooter', x + 750, y + 520, -0.3, '#EC4899', '#FFFFFF');
    addCoin(x + 320, y + 520, 15);
    addCoin(x + 220, y + 690, 10);
    addPickup(x + 150, y + 520, 'juice', 40);
    addPickup(x + 480, y + 620, 'acorns', 14);
    addNpc('civilian', x + 360, y + 440);
    addNpc('monitor', x + 540, y + 390);
    trees.push({ x: x + 130, y: y + 760, r: 44, color: '#C66D28', variant: 'maple' });
  }

  // BLOCK (1, 3): OLD WATER TOWER YARD
  {
    const { x, y } = blockOrigin(1, 3);
    features.push({ x: x + 90, y: y + 90, w: 740, h: 740, kind: 'gravel' });
    features.push({ x: x + 320, y: y + 320, w: 280, h: 280, kind: 'pool' });
    sprinklers.push({ x: x + 460, y: y + 460, r: 155, angle: 0, active: true });
    buildings.push({
      id: uid('b'),
      kind: 'fort_tower',
      x: x + 120,
      y: y + 120,
      w: 140,
      h: 140,
      roofColor: '#0284C7',
      trimColor: '#E0F2FE',
      wallColor: '#64748B',
      label: 'WATER TOWER',
      roofRidge: 'flat',
      blocksBullets: true,
    });
    addCrate(x + 680, y + 180);
    addCrate(x + 680, y + 230);
    addCrate(x + 210, y + 700);
    addPickup(x + 460, y + 240, 'water', 80);
    addPickup(x + 680, y + 680, 'darts', 25);
    addCoin(x + 460, y + 700, 15);
    addCoin(x + 710, y + 460, 10);
    addNpc('scout', x + 260, y + 460);
    addNpc('scout', x + 650, y + 460);
    addVehicle('skateboard', x + 460, y + 180, 0, '#06B6D4', '#FFFFFF');
  }

  // BLOCK (2, 3): ARCADE & BOWLING STRIP
  {
    const { x, y } = blockOrigin(2, 3);
    features.push({ x: x + 55, y: y + 410, w: 810, h: 450, kind: 'plaza' });
    buildings.push(
      {
        id: uid('b'),
        kind: 'market',
        x: x + 90,
        y: y + 95,
        w: 350,
        h: 220,
        roofColor: '#4C1D95',
        trimColor: '#FDE047',
        wallColor: '#6D28D9',
        awningColor: '#EC4899',
        label: 'PIXEL ARCADE',
        roofRidge: 'flat',
        blocksBullets: true,
      },
      {
        id: uid('b'),
        kind: 'market',
        x: x + 480,
        y: y + 95,
        w: 345,
        h: 220,
        roofColor: '#0F766E',
        trimColor: '#FDE047',
        wallColor: '#14B8A6',
        awningColor: '#F59E0B',
        label: 'STRIKE BOWL',
        roofRidge: 'flat',
        blocksBullets: true,
      }
    );
    addVehicle('skateboard', x + 260, y + 540, 0, '#EC4899', '#FDE047');
    addVehicle('scooter', x + 620, y + 540, Math.PI, '#14B8A6', '#FFFFFF');
    addCoin(x + 460, y + 460, 20);
    addCoin(x + 210, y + 720, 10);
    addCoin(x + 710, y + 720, 10);
    addPickup(x + 460, y + 660, 'juice', 45);
    addPickup(x + 460, y + 360, 'darts', 30);
    addNpc('civilian', x + 310, y + 440);
    addNpc('parent', x + 640, y + 430);
    addCrate(x + 140, y + 650);
    addCrate(x + 780, y + 650);
  }

  // BLOCK (3, 3): HAUNTED CREEK WOODS (Spooky Night Zombie Hotspot!)
  {
    const { x, y } = blockOrigin(3, 3);
    features.push({ x: x + 280, y: y + 120, w: 340, h: 680, kind: 'pond' });
    buildings.push({
      id: uid('b'),
      kind: 'treehouse',
      x: x + 90,
      y: y + 380,
      w: 145,
      h: 135,
      roofColor: '#365314',
      trimColor: '#A3E635',
      wallColor: '#4D7C0F',
      label: 'OLD CABIN',
      roofRidge: 'h',
      blocksBullets: true,
    });
    trees.push(
      { x: x + 130, y: y + 150, r: 52, color: '#2F5223', variant: 'pine' },
      { x: x + 760, y: y + 180, r: 50, color: '#335927', variant: 'oak' },
      { x: x + 140, y: y + 740, r: 48, color: '#2B4C20', variant: 'pine' },
      { x: x + 760, y: y + 720, r: 54, color: '#355B27', variant: 'pine' },
      { x: x + 750, y: y + 450, r: 46, color: '#426B2A', variant: 'oak' }
    );
    addPickup(x + 720, y + 320, 'water', 80);
    addPickup(x + 190, y + 610, 'juice', 50);
    addCoin(x + 180, y + 250, 20);
    addCoin(x + 710, y + 580, 20);
    addVehicle('bike', x + 120, y + 660, -0.5, '#84CC16', '#111827');
    // Extra spooky residents that turn into zombies at night!
    addNpc('civilian', x + 690, y + 380);
    addNpc('civilian', x + 690, y + 540);
    addNpc('civilian', x + 180, y + 300);
    addNpc('civilian', x + 180, y + 620);
  }

  // Scatter extra ambient road coins across all 4x4 internal intersections!
  for (let r = 0; r < GRID_COUNT + 1; r++) {
    for (let c = 0; c < GRID_COUNT + 1; c++) {
      const ix = ROAD_CENTERS[c];
      const iy = ROAD_CENTERS[r];
      if (r > 0 && r < GRID_COUNT && c > 0 && c < GRID_COUNT) {
        addCoin(ix, iy, 5);
      }
    }
  }
  // Extra road vehicles parked on curbs
  addVehicle('bike', ROAD_CENTERS[1] - 48, 1480, Math.PI / 2, '#22C55E', '#111827');
  addVehicle('skateboard', ROAD_CENTERS[2] + 48, 1820, -Math.PI / 2, '#8B5CF6', '#FDE047');
  addVehicle('scooter', 1650, ROAD_CENTERS[2] - 48, 0, '#FB7185', '#FFFFFF');
  addVehicle('bike', ROAD_CENTERS[3] - 48, 2500, Math.PI / 2, '#0EA5E9', '#FDE047');
  addVehicle('scooter', 2800, ROAD_CENTERS[3] - 48, 0, '#A855F7', '#FFFFFF');

  // Ambient sidewalk kids strolling around (they turn into ZOMBIES at night!)
  addNpc('civilian', ROAD_CENTERS[1] - 102, 1100);
  addNpc('civilian', ROAD_CENTERS[2] + 102, 1500);
  addNpc('civilian', 1400, ROAD_CENTERS[1] + 102);
  addNpc('civilian', 2000, ROAD_CENTERS[2] - 102);
  addNpc('civilian', ROAD_CENTERS[3] + 102, 1800);
  addNpc('civilian', 2800, ROAD_CENTERS[2] + 102);
  addNpc('civilian', 3100, ROAD_CENTERS[3] + 102);

  // Define the 6 GTA-Style Missions!
  const hb = blockOrigin(1, 1);
  const np = blockOrigin(1, 0);
  const sp = blockOrigin(2, 1);
  const ic = blockOrigin(0, 2);
  const sg = blockOrigin(0, 0);
  const ft = blockOrigin(2, 2);
  const ss = blockOrigin(3, 1); // Sunset Soccer Field
  const di = blockOrigin(3, 2); // Drive-In Movie Lot
  const lb = blockOrigin(0, 3); // Library & Bike Depot
  const hc = blockOrigin(3, 3); // Haunted Creek Woods

  // Spawn NPCs for the new Drive-In & Haunted Creek missions
  addNpc('scout', di.x + 260, di.y + 300, { missionId: 'drivein_cleanup', weapon: 'watergun' });
  addNpc('rocket', di.x + 650, di.y + 310, { missionId: 'drivein_cleanup', weapon: 'slingshot' });
  addNpc('scout', di.x + 310, di.y + 620, { missionId: 'drivein_cleanup', weapon: 'nerf' });
  addNpc('rocket', di.x + 620, di.y + 620, { missionId: 'drivein_cleanup', weapon: 'watergun' });
  addNpc('monitor', di.x + 460, di.y + 470, { missionId: 'drivein_cleanup', weapon: 'nerf' });

  addNpc('zombie', hc.x + 240, hc.y + 260, { missionId: 'creek_watch' });
  addNpc('zombie', hc.x + 660, hc.y + 270, { missionId: 'creek_watch' });
  addNpc('zombie', hc.x + 260, hc.y + 640, { missionId: 'creek_watch' });
  addNpc('zombie', hc.x + 680, hc.y + 620, { missionId: 'creek_watch' });
  addNpc('zombie', hc.x + 460, hc.y + 230, { missionId: 'creek_watch' });
  addNpc('zombie', hc.x + 470, hc.y + 680, { missionId: 'creek_watch' });

  const missions: MissionDef[] = [
    {
      id: 'paper_route',
      title: 'Paper Route Rush',
      shortGoal: 'Pass 5 glowing mailboxes on Adams Block',
      howTo: 'Follow the glowing yellow pillars around the edge of your home block. Just walk or ride close to each mailbox to deliver!',
      blockName: 'Adams Block Home',
      startX: hb.x + 460,
      startY: hb.y + 545,
      rewardCash: 35,
      rewardScore: 150,
      recommendedVehicle: 'bike',
      timeLimit: 75,
      color: '#F59E0B',
      icon: 'bike',
    },
    {
      id: 'park_splash',
      title: 'Splash Down at North Park',
      shortGoal: 'Soak all 5 Blue Jay Scouts',
      howTo: 'North Park is one block north of home. Switch to your Water Gun (2× damage vs Scouts!) and blast the 5 red-dot scouts.',
      blockName: 'North Park & Splash Pad',
      startX: np.x + 460,
      startY: np.y + 460,
      rewardCash: 45,
      rewardScore: 220,
      recommendedWeapon: 'watergun',
      timeLimit: 95,
      color: '#0EA5E9',
      icon: 'drop',
    },
    {
      id: 'skate_tricks',
      title: 'Skatepark Combo Run',
      shortGoal: 'Ride over all 4 glowing boost ramps',
      howTo: 'Hop on a skateboard, scooter, or bike at the Skatepark (1 block east of home) and roll straight through all 4 glowing ramp rings.',
      blockName: 'Concrete Skatepark',
      startX: sp.x + 460,
      startY: sp.y + 340,
      rewardCash: 50,
      rewardScore: 260,
      recommendedVehicle: 'skateboard',
      timeLimit: 70,
      color: '#A855F7',
      icon: 'star',
    },
    {
      id: 'slingshot_jam',
      title: 'Slingshot Target Jam',
      shortGoal: 'Knock down 6 golden soda cans',
      howTo: 'At the Schoolyard (top-left block), auto-aim automatically locks onto the golden soda cans. Fire your Slingshot to knock all 6 down!',
      blockName: 'Oak Grove Schoolyard',
      startX: sg.x + 460,
      startY: sg.y + 680,
      rewardCash: 50,
      rewardScore: 260,
      recommendedWeapon: 'slingshot',
      timeLimit: 75,
      color: '#E11D48',
      icon: 'target',
    },
    {
      id: 'scoop_heist',
      title: 'The Scoop Cooler Run',
      shortGoal: 'Grab 3 coolers & return to the Ice Cream Truck',
      howTo: 'Collect the 3 blue coolers marked by yellow pillars in Ice Cream Plaza, then bring them right back to the Ice Cream Truck ring.',
      blockName: 'Ice Cream Plaza',
      startX: ic.x + 540,
      startY: ic.y + 340,
      rewardCash: 60,
      rewardScore: 320,
      timeLimit: 110,
      color: '#10B981',
      icon: 'icecream',
    },
    {
      id: 'soccer_sprint',
      title: 'Soccer Field Sprint',
      shortGoal: 'Tag all 5 glowing field cones',
      howTo: 'Head east to Sunset Soccer Field. Cruise smoothly around the field and touch all 5 glowing checkpoint rings before the clock hits zero.',
      blockName: 'Sunset Soccer Field',
      startX: ss.x + 460,
      startY: ss.y + 460,
      rewardCash: 65,
      rewardScore: 320,
      recommendedVehicle: 'bike',
      timeLimit: 75,
      color: '#22C55E',
      icon: 'bike',
    },
    {
      id: 'library_delivery',
      title: 'Library Book Express',
      shortGoal: 'Drop books at 5 neighborhood stops',
      howTo: 'Start at the Library (bottom-left block) and follow each glowing blue/yellow pillar to drop books across 5 stops.',
      blockName: 'Library & Bike Depot',
      startX: lb.x + 460,
      startY: lb.y + 460,
      rewardCash: 75,
      rewardScore: 360,
      recommendedVehicle: 'scooter',
      timeLimit: 120,
      color: '#3B82F6',
      icon: 'bike',
    },
    {
      id: 'drivein_cleanup',
      title: 'Movie Lot Patrol',
      shortGoal: 'Clear 5 troublemakers by the big screen',
      howTo: 'Use Slingshot vs Red Rockets, Water Gun vs Scouts, and Nerf vs Hall Monitors to clear all 5 kids messing up the Drive-In!',
      blockName: 'Drive-In Movie Lot',
      startX: di.x + 460,
      startY: di.y + 220,
      rewardCash: 80,
      rewardScore: 400,
      recommendedWeapon: 'nerf',
      timeLimit: 110,
      color: '#F97316',
      icon: 'target',
    },
    {
      id: 'fort_showdown',
      title: 'Cardboard Fort Showdown',
      shortGoal: 'Beat the Red Rockets & grab the Crown',
      howTo: 'Use your Slingshot (2× vs Red Rockets & Captain!) to defeat all 6 fort guards, then walk inside to grab the Golden Crown.',
      blockName: 'Cardboard Fort HQ',
      startX: ft.x + 455,
      startY: ft.y + 70,
      rewardCash: 100,
      rewardScore: 500,
      recommendedWeapon: 'slingshot',
      timeLimit: 0,
      color: '#DC2626',
      icon: 'crown',
    },
    {
      id: 'creek_watch',
      title: 'Creek Zombie Watch',
      shortGoal: 'Clear 6 zombies in Haunted Creek Woods',
      howTo: 'The southeast corner woods are full of zombies even in daytime! Use your upgraded Water Gun (2× damage vs Zombies!) to clear all 6.',
      blockName: 'Haunted Creek Woods',
      startX: hc.x + 460,
      startY: hc.y + 460,
      rewardCash: 120,
      rewardScore: 600,
      recommendedWeapon: 'watergun',
      timeLimit: 0,
      color: '#84CC16',
      icon: 'drop',
    },
  ];

  // Guarantee NO trees sit on any road or sidewalk curb across all 16 blocks!
  const roadClearHalf = ROAD_W / 2 + SIDEWALK_W + 24;
  const cleanTrees = trees.filter((t) => {
    for (const rc of ROAD_CENTERS) {
      if (Math.abs(t.x - rc) < roadClearHalf) return false;
      if (Math.abs(t.y - rc) < roadClearHalf) return false;
    }
    return true;
  });

  // Safe zones (cool down trouble stars!)
  const safeZones: SafeZone[] = [
    { x: hb.x + 200, y: hb.y + 290, r: 90, label: 'Home Porch' },
    { x: ic.x + 650, y: ic.y + 325, r: 85, label: 'Ice Cream Truck' },
  ];

  // Corner Market Upgrade Stand + Neighborhood Stores + Home Treehouse!
  const mk = blockOrigin(0, 1);
  const ar = blockOrigin(2, 3);
  const br = blockOrigin(2, 0);
  const wt = blockOrigin(1, 3);
  const fh = blockOrigin(3, 0);
  const shopStation: ShopStation = {
    x: mk.x + 265,
    y: mk.y + 395,
    r: 58,
    id: 'corner_upgrade',
  };

  const treehousePos = { x: hb.x + 460, y: hb.y + 232 };
  const stores: StoreSpot[] = [
    { id: 'store_weapons', kind: 'weapons', label: 'Blaster Gear Shop', x: mk.x + 265, y: mk.y + 395, r: 58, color: '#38BDF8' },
    { id: 'store_clothes', kind: 'clothes', label: 'Fresh Threads Drip', x: mk.x + 650, y: mk.y + 395, r: 58, color: '#EC4899' },
    { id: 'store_cards', kind: 'cards', label: 'Pixel Card Shack', x: ar.x + 265, y: ar.y + 385, r: 58, color: '#FACC15' },
    { id: 'home_treehouse_spot', kind: 'treehouse', label: 'Your Treehouse', x: treehousePos.x, y: treehousePos.y, r: 60, color: '#F59E0B' },
  ];

  // Friendly Block Traders (swap sports cards, cash, ammo, & even weapons!)
  const traders: TraderNpc[] = [
    {
      id: 'trader_marcus',
      name: 'Marcus',
      title: 'Street Collector',
      blockName: 'Adams Block Home',
      x: hb.x + 655,
      y: hb.y + 420,
      r: 24,
      skinColor: '#6F4126',
      shirtColor: '#2563EB',
      hairColor: '#1F1B18',
      hatColor: '#FBBF24',
      angle: Math.PI,
      offers: [
        { id: 'm_ammo', label: 'Snack & Ammo Swap', note: 'Full energy & ammo refill', giveCash: 10, getAmmoRefill: true, getEnergyFull: true },
        { id: 'm_water', label: 'Trade for Water Gun', note: 'Unlock Water Gun cheap!', giveCardRarity: 'common', giveCardCount: 1, giveCash: 20, getWeapon: 'watergun' },
        { id: 'm_rare', label: '2 Common → Rare Card', note: 'Upgrade duplicate cards', giveCardRarity: 'common', giveCardCount: 2, getRandomRarity: 'rare' },
      ],
    },
    {
      id: 'trader_elena',
      name: 'Elena',
      title: 'Park Scout',
      blockName: 'North Park & Splash Pad',
      x: np.x + 610,
      y: np.y + 420,
      r: 24,
      skinColor: '#D9A077',
      shirtColor: '#10B981',
      hairColor: '#3B2F2F',
      angle: -Math.PI / 2,
      offers: [
        { id: 'e_buy_c', label: 'Sell Common Card', note: 'Quick cash for dupes', giveCardRarity: 'common', giveCardCount: 1, getCash: 20 },
        { id: 'e_zoe', label: 'Zoe Lin (Rare)', note: 'Swap 1 Rare or $40', giveCash: 40, getCardId: 'r_hoops_1' },
        { id: 'e_epic', label: '2 Rare → Epic Card', note: 'Score a shiny Epic!', giveCardRarity: 'rare', giveCardCount: 2, getRandomRarity: 'epic' },
      ],
    },
    {
      id: 'trader_devon',
      name: 'Devon',
      title: 'Skate Deck Pro',
      blockName: 'Concrete Skatepark',
      x: sp.x + 310,
      y: sp.y + 470,
      r: 24,
      skinColor: '#965D3B',
      shirtColor: '#9333EA',
      hairColor: '#1F1B18',
      hatColor: '#1E293B',
      angle: 0.4,
      offers: [
        { id: 'd_sell_r', label: 'Sell Rare Card', note: 'Devon pays top dollar', giveCardRarity: 'rare', giveCardCount: 1, getCash: 45 },
        { id: 'd_nerf', label: 'Trade for Nerf Blaster', note: 'Unlock Nerf for less!', giveCardRarity: 'rare', giveCardCount: 1, giveCash: 25, getWeapon: 'nerf' },
        { id: 'd_jalen', label: 'Jalen King (Epic)', note: 'Trade 2 Rare cards', giveCardRarity: 'rare', giveCardCount: 2, getCardId: 'e_hoops_1' },
      ],
    },
    {
      id: 'trader_maya',
      name: 'Maya',
      title: 'Library Legend',
      blockName: 'Library & Bike Depot',
      x: lb.x + 410,
      y: lb.y + 390,
      r: 24,
      skinColor: '#F9DEC9',
      shirtColor: '#EC4899',
      hairColor: '#7C4D25',
      angle: Math.PI / 2,
      offers: [
        { id: 'my_sell_e', label: 'Sell Epic Card', note: 'Huge cash payout!', giveCardRarity: 'epic', giveCardCount: 1, getCash: 90 },
        { id: 'my_leg', label: '2 Epic → Legendary!', note: 'Unlock a Golden GOAT!', giveCardRarity: 'epic', giveCardCount: 2, getRandomRarity: 'legendary' },
        { id: 'my_pack', label: 'Mystery Rare Card', note: 'Guaranteed Rare find', giveCash: 45, getRandomRarity: 'rare' },
      ],
    },
    {
      id: 'trader_tariq',
      name: 'Tariq',
      title: 'Soccer Captain',
      blockName: 'Sunset Soccer Field',
      x: ss.x + 310,
      y: ss.y + 260,
      r: 24,
      skinColor: '#4A2A18',
      shirtColor: '#F59E0B',
      hairColor: '#1F1B18',
      hatColor: '#15803D',
      angle: 0,
      offers: [
        { id: 't_kofi', label: 'Kofi Mensah (Rare)', note: 'Swap 1 Common + $20', giveCardRarity: 'common', giveCardCount: 1, giveCash: 20, getCardId: 'r_socc_1' },
        { id: 't_sofia', label: 'Sofia Torres (Epic)', note: 'Swap 1 Rare + $35', giveCardRarity: 'rare', giveCardCount: 1, giveCash: 35, getCardId: 'e_socc_1' },
        { id: 't_boost', label: 'Team Refill Pack', note: 'Full energy & all ammo', giveCash: 12, getAmmoRefill: true, getEnergyFull: true },
      ],
    },
  ];

  // Scatter 16 shiny Sports Cards across the 16 blocks (including Rare, Epic & 2 hidden Legendaries!)
  const addCardPickup = (cardId: string, cx: number, cy: number) => {
    const def = SPORTS_CARDS_BY_ID[cardId];
    if (!def) return;
    pickups.push({
      id: uid('card'),
      x: cx,
      y: cy,
      r: 17,
      kind: 'card',
      value: def.value,
      cardId: def.id,
      rarity: def.rarity,
      bobPhase: Math.random() * Math.PI * 2,
      collected: false,
      respawnTimer: 0,
    });
  };

  addCardPickup('c_hoops_1', hb.x + 760, hb.y + 520); // Adams Block yard
  addCardPickup('c_foot_1', sg.x + 740, sg.y + 220);  // Schoolyard sandbox
  addCardPickup('c_base_1', np.x + 150, np.y + 720);  // North Park south lawn
  addCardPickup('c_socc_1', ss.x + 720, ss.y + 720);  // Soccer field corner
  addCardPickup('c_hoops_2', ic.x + 170, ic.y + 720); // Ice Cream Plaza
  addCardPickup('r_foot_1', br.x + 460, br.y + 185);  // Briarwood Cul-de-Sac
  addCardPickup('r_base_1', fh.x + 760, fh.y + 250);  // Firehouse yard
  addCardPickup('r_socc_1', lb.x + 740, lb.y + 740);  // Library behind depot
  addCardPickup('r_hoops_1', mk.x + 460, mk.y + 785); // Market plaza south edge
  addCardPickup('r_foot_2', di.x + 155, di.y + 220);  // Drive-In screen corner
  addCardPickup('e_hoops_1', sp.x + 255, sp.y + 245); // Inside Skatebowl!
  addCardPickup('e_socc_1', ar.x + 760, ar.y + 735);  // Arcade back corner
  addCardPickup('e_base_1', wt.x + 740, wt.y + 205);  // Old Water Tower crates
  addCardPickup('e_foot_1', ft.x + 235, ft.y + 625);  // Inside Cardboard Fort HQ!
  addCardPickup('l_goat_1', ft.x + 460, ft.y + 205);  // LEGENDARY behind Fort Tower!
  addCardPickup('l_goat_2', hc.x + 740, hc.y + 180);  // LEGENDARY in Haunted Creek Woods!

  return {
    blocks,
    buildings,
    features,
    trees: cleanTrees,
    sprinklers,
    props,
    pickups,
    vehicles,
    npcs,
    missions,
    safeZones,
    shopStation,
    stores,
    traders,
    treehousePos,
    spawnPoint: { x: hb.x + 460, y: hb.y + 460 },
  };
}
