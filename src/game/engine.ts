import { sound } from './audio';
import { AdamsBlock3DRenderer } from './renderer3d';
import type {
  ActiveMissionState,
  Building,
  CameraView,
  FloatingText,
  GamePhase,
  HudSnapshot,
  MissionCheckpoint,
  MissionDef,
  MissionId,
  MissionToast,
  Npc,
  Particle,
  Player,
  PlayerAppearance,
  Projectile,
  Prop,
  SavedProgress,
  Upgrades,
  Vehicle,
  WeaponId,
} from './types';
import {
  BLOCK_SIZE,
  ROAD_CENTERS,
  ROAD_W,
  SIDEWALK_W,
  WORLD_SIZE,
  blockOrigin,
  createWorld,
  type WorldData,
} from './worldGen';

export const DEFAULT_APPEARANCE: PlayerAppearance = {
  hatStyle: 'cap',
  hatColor: '#FBBF24',
  glassesStyle: 'none',
  topStyle: 'polo',
  topColor: '#2563EB',
  bottomStyle: 'jeans',
  bottomColor: '#1E3A5F',
  sneakerColor: '#E11D48',
  sneakerSoleColor: '#FFFDF5',
};

const STORAGE_KEY = 'adams_block_save_v1';
const MAX_PARTICLES = 420;
const MAX_PROJECTILES = 160;
const MAX_FLOATING_TEXT = 48;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function angleDiff(a: number, b: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

function circleRectResolve(
  cx: number,
  cy: number,
  cr: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): { hit: boolean; nx: number; ny: number; pen: number } {
  const closestX = clamp(cx, rx, rx + rw);
  const closestY = clamp(cy, ry, ry + rh);
  const dx = cx - closestX;
  const dy = cy - closestY;
  const d2 = dx * dx + dy * dy;
  if (d2 >= cr * cr) return { hit: false, nx: 0, ny: 0, pen: 0 };
  const d = Math.sqrt(d2);
  if (d > 0.0001) {
    return { hit: true, nx: dx / d, ny: dy / d, pen: cr - d };
  }
  // Inside rect: push out along nearest edge
  const left = cx - rx;
  const right = rx + rw - cx;
  const top = cy - ry;
  const bottom = ry + rh - cy;
  const m = Math.min(left, right, top, bottom);
  if (m === left) return { hit: true, nx: -1, ny: 0, pen: left + cr };
  if (m === right) return { hit: true, nx: 1, ny: 0, pen: right + cr };
  if (m === top) return { hit: true, nx: 0, ny: -1, pen: top + cr };
  return { hit: true, nx: 0, ny: 1, pen: bottom + cr };
}

function pointInRect(px: number, py: number, rx: number, ry: number, rw: number, rh: number): boolean {
  return px >= rx && px <= rx + rw && py >= ry && py <= ry + rh;
}

function loadSave(): SavedProgress {
  const defaultUpgrades: Upgrades = {
    superTank: false,
    turboPedals: false,
    tripleSling: false,
    slingshotLvl: 1,
    watergunLvl: 1,
    nerfLvl: 1,
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        bestScore: 0,
        cash: 15,
        completedMissions: [],
        upgrades: { ...defaultUpgrades },
      };
    }
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    const u = parsed.upgrades;
    return {
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      cash: typeof parsed.cash === 'number' ? parsed.cash : 15,
      completedMissions: Array.isArray(parsed.completedMissions) ? parsed.completedMissions : [],
      upgrades: {
        superTank: Boolean(u?.superTank),
        turboPedals: Boolean(u?.turboPedals),
        tripleSling: Boolean(u?.tripleSling),
        slingshotLvl: typeof u?.slingshotLvl === 'number' ? clamp(u.slingshotLvl, 1, 3) : u?.tripleSling ? 3 : 1,
        watergunLvl: typeof u?.watergunLvl === 'number' ? clamp(u.watergunLvl, 1, 3) : u?.superTank ? 2 : 1,
        nerfLvl: typeof u?.nerfLvl === 'number' ? clamp(u.nerfLvl, 1, 3) : 1,
      },
      appearance: parsed.appearance ? { ...DEFAULT_APPEARANCE, ...parsed.appearance } : { ...DEFAULT_APPEARANCE },
    };
  } catch {
    return {
      bestScore: 0,
      cash: 15,
      completedMissions: [],
      upgrades: { ...defaultUpgrades },
      appearance: { ...DEFAULT_APPEARANCE },
    };
  }
}

export class AdamsBlockEngine {
  private canvas: HTMLCanvasElement;
  private renderer3d: AdamsBlock3DRenderer;
  private radarCanvas: HTMLCanvasElement | null = null;
  private onHud: (hud: HudSnapshot) => void;

  private rafId = 0;
  private syncTimerId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private hudEmitTimer = 0;
  private width = 1280;
  private height = 720;
  private dpr = 1;

  private phase: GamePhase = 'title';
  private world!: WorldData;
  private player!: Player;
  private particles: Particle[] = [];
  private projectiles: Projectile[] = [];
  private floatingTexts: FloatingText[] = [];

  private camX = 1716;
  private camY = 1716;
  private camZoom = 1;
  private shake = 0;
  private hitstop = 0;

  private cash = 15;
  private score = 0;
  private bestScore = 0;
  private troubleValue = 0; // 0..5.0 continuous
  private troubleDecayDelay = 0;
  private troubleSpawnTimer = 0;
  private completedMissions = new Set<MissionId>();
  private activeMission: ActiveMissionState | null = null;
  private trackedMissionId: MissionId | null = null;
  private upgrades: Upgrades = {
    superTank: false,
    turboPedals: false,
    tripleSling: false,
    slingshotLvl: 1,
    watergunLvl: 1,
    nerfLvl: 1,
  };
  private dayProgress = 0.22; // starts in bright sunny afternoon
  private isNight = false;
  private zombieSpawnTimer = 0;
  private toast: MissionToast | null = null;
  private comboCount = 0;
  private comboTimer = 0;
  private soakedBy: string | null = null;
  private marketRefillCooldown = 0;
  private birds: Array<{ x: number; y: number; vx: number; vy: number; phase: number; size: number }> = [];

  // Input state
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private mouseX = 640;
  private mouseY = 360;
  private mouseDown = false;
  private pointerActive = false;

  // Mobile / touch input state
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchFiring = false;
  private touchAimActive = false;
  private touchAimAngle = 0;
  private touchBoostHeld = false;
  private touchBoostQueued = false;
  private touchMode = false;
  private lockedTarget: { x: number; y: number; r: number; angle: number } | null = null;

  // Camera perspective state (defaults to elevated 3D Angled view!)
  private cameraView: CameraView = 'angled';
  private streetYaw = -Math.PI / 2; // facing north down Adams Block
  private appearance: PlayerAppearance = { ...DEFAULT_APPEARANCE };
  private previewCharacter = false;
  private viewScaleY = 0.78;
  private viewWallH = 42;
  private viewRot = 0;

  // Bindings
  private handleResizeBound: () => void;
  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private handleKeyUpBound: (e: KeyboardEvent) => void;
  private handleMouseMoveBound: (e: MouseEvent) => void;
  private handleMouseDownBound: (e: MouseEvent) => void;
  private handleMouseUpBound: () => void;
  private handleWheelBound: (e: WheelEvent) => void;
  private handleBlurBound: () => void;

  // Offscreen static tile pattern for grass/asphalt subtle grain
  private asphaltNoise: HTMLCanvasElement | null = null;

  constructor(canvas: HTMLCanvasElement, onHud: (hud: HudSnapshot) => void) {
    this.canvas = canvas;
    this.renderer3d = new AdamsBlock3DRenderer(canvas);
    this.onHud = onHud;

    this.initPools();
    this.initNoisePattern();
    this.loadProgressAndResetWorld(true);
    this.initBirds();

    this.handleResizeBound = this.handleResize.bind(this);
    this.handleKeyDownBound = this.handleKeyDown.bind(this);
    this.handleKeyUpBound = this.handleKeyUp.bind(this);
    this.handleMouseMoveBound = this.handleMouseMove.bind(this);
    this.handleMouseDownBound = this.handleMouseDown.bind(this);
    this.handleMouseUpBound = this.handleMouseUp.bind(this);
    this.handleWheelBound = this.handleWheel.bind(this);
    this.handleBlurBound = this.handleBlur.bind(this);

    window.addEventListener('resize', this.handleResizeBound);
    window.addEventListener('keydown', this.handleKeyDownBound);
    window.addEventListener('keyup', this.handleKeyUpBound);
    window.addEventListener('blur', this.handleBlurBound);
    canvas.addEventListener('mousemove', this.handleMouseMoveBound);
    canvas.addEventListener('mousedown', this.handleMouseDownBound);
    window.addEventListener('mouseup', this.handleMouseUpBound);
    canvas.addEventListener('wheel', this.handleWheelBound, { passive: true });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.handleResize();
    this.emitHud();
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop.bind(this));
  }

  public setRadarCanvas(canvas: HTMLCanvasElement | null): void {
    this.radarCanvas = canvas;
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.syncTimerId);
    this.renderer3d.dispose();
    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);
    window.removeEventListener('blur', this.handleBlurBound);
    this.canvas.removeEventListener('mousemove', this.handleMouseMoveBound);
    this.canvas.removeEventListener('mousedown', this.handleMouseDownBound);
    window.removeEventListener('mouseup', this.handleMouseUpBound);
    this.canvas.removeEventListener('wheel', this.handleWheelBound);
  }

  private initPools(): void {
    this.particles = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      r: 3,
      color: '#fff',
      alpha: 1,
      life: 0,
      maxLife: 1,
      kind: 'circle',
      angle: 0,
      spin: 0,
    }));
    this.projectiles = Array.from({ length: MAX_PROJECTILES }, () => ({
      active: false,
      fromPlayer: true,
      ownerId: '',
      weapon: 'nerf',
      x: 0,
      y: 0,
      z: 10,
      vx: 0,
      vy: 0,
      vz: 0,
      r: 5,
      damage: 10,
      life: 0,
      maxLife: 1,
      color: '#fff',
      bounces: 0,
      stuck: false,
    }));
    this.floatingTexts = Array.from({ length: MAX_FLOATING_TEXT }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -40,
      text: '',
      color: '#fff',
      scale: 1,
      life: 0,
      maxLife: 1,
    }));
  }

  private initNoisePattern(): void {
    const off = document.createElement('canvas');
    off.width = 96;
    off.height = 96;
    const octx = off.getContext('2d');
    if (!octx) return;
    octx.fillStyle = '#4B525C';
    octx.fillRect(0, 0, 96, 96);
    for (let i = 0; i < 420; i++) {
      const px = Math.random() * 96;
      const py = Math.random() * 96;
      octx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
      octx.fillRect(px, py, 2, 2);
    }
    this.asphaltNoise = off;
  }

  private initBirds(): void {
    this.birds = Array.from({ length: 7 }, (_, i) => ({
      x: (i * 517) % WORLD_SIZE,
      y: (i * 733) % WORLD_SIZE,
      vx: 42 + Math.random() * 24,
      vy: -14 + Math.random() * 28,
      phase: Math.random() * Math.PI * 2,
      size: 7 + Math.random() * 4,
    }));
  }

  private loadProgressAndResetWorld(keepTitle = false): void {
    const saved = loadSave();
    this.bestScore = saved.bestScore;
    this.cash = saved.cash;
    this.completedMissions = new Set(saved.completedMissions);
    this.upgrades = { ...saved.upgrades };
    this.appearance = saved.appearance ? { ...DEFAULT_APPEARANCE, ...saved.appearance } : { ...DEFAULT_APPEARANCE };
    this.resetWorldObjects();
    this.phase = keepTitle ? 'title' : 'playing';
  }

  private saveProgress(): void {
    try {
      const payload: SavedProgress = {
        bestScore: this.bestScore,
        cash: this.cash,
        completedMissions: Array.from(this.completedMissions),
        upgrades: { ...this.upgrades },
        appearance: { ...this.appearance },
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }

  private resetWorldObjects(): void {
    this.world = createWorld();
    const sp = this.world.spawnPoint;
    this.player = {
      x: sp.x,
      y: sp.y,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      aimAngle: -Math.PI / 2,
      r: 15,
      hp: 100,
      maxHp: 100,
      vehicleId: null,
      weapon: 'watergun',
      ammo: {
        slingshot: 30 + (this.upgrades.slingshotLvl - 1) * 15,
        watergun: 100 + (this.upgrades.watergunLvl - 1) * 40,
        nerf: 45 + (this.upgrades.nerfLvl - 1) * 20,
      },
      maxAmmo: {
        slingshot: 30 + (this.upgrades.slingshotLvl - 1) * 15,
        watergun: 100 + (this.upgrades.watergunLvl - 1) * 40,
        nerf: 45 + (this.upgrades.nerfLvl - 1) * 20,
      },
      fireCooldown: 0,
      walkCycle: 0,
      hitFlash: 0,
      invulnTimer: 0,
      soakedLevel: 0,
      squashX: 1,
      squashY: 1,
      airZ: 0,
      airVz: 0,
      recoil: 0,
      dashTimer: 0,
      carryingCooler: false,
    };
    this.score = 0;
    this.troubleValue = 0;
    this.troubleDecayDelay = 0;
    this.activeMission = null;
    this.toast = null;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.soakedBy = null;
    this.shake = 0;
    this.hitstop = 0;
    this.camX = sp.x;
    this.camY = sp.y;
    this.camZoom = 1;
    for (const p of this.particles) p.active = false;
    for (const pr of this.projectiles) pr.active = false;
    for (const ft of this.floatingTexts) ft.active = false;
  }

  // Public UI actions
  public startGame(): void {
    sound.unlock();
    sound.playMissionStart();
    if (this.phase === 'title') {
      this.phase = 'playing';
      this.showToast(
        'Welcome to Adams Block',
        'Walk or press E near bikes, scooters & skateboards. Find glowing rings for cash missions.',
        undefined,
        'info',
        4.5
      );
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.emitHud();
    }
  }

  public togglePause(): void {
    sound.unlock();
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.keys.clear();
      this.mouseDown = false;
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.emitHud();
    }
  }

  public respawnHome(): void {
    sound.unlock();
    const sp = this.world.spawnPoint;
    if (this.player.vehicleId) {
      const v = this.world.vehicles.find((veh) => veh.id === this.player.vehicleId);
      if (v) v.riderId = null;
      this.player.vehicleId = null;
    }
    this.player.x = sp.x;
    this.player.y = sp.y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.hp = this.player.maxHp;
    this.player.invulnTimer = 2.0;
    this.player.soakedLevel = 0;
    this.player.carryingCooler = false;
    this.player.ammo.watergun = this.player.maxAmmo.watergun;
    this.player.ammo.slingshot = Math.max(this.player.ammo.slingshot, 18);
    this.player.ammo.nerf = Math.max(this.player.ammo.nerf, 25);
    this.troubleValue = 0;
    this.activeMission = null;
    this.soakedBy = null;
    // Reset any active hall monitors back to calm
    for (const npc of this.world.npcs) {
      if (npc.role === 'monitor' || npc.role === 'parent') {
        npc.state = 'patrol';
      }
    }
    this.phase = 'playing';
    this.showToast('Dry & Back Home!', 'Grab a ride or head out to a mission ring for cash.', undefined, 'info', 3);
    this.emitHud();
  }

  public fullRestart(): void {
    sound.unlock();
    this.completedMissions.clear();
    this.upgrades = {
      superTank: false,
      turboPedals: false,
      tripleSling: false,
      slingshotLvl: 1,
      watergunLvl: 1,
      nerfLvl: 1,
    };
    this.dayProgress = 0.22;
    this.applyNightState(false);
    this.cash = 15;
    this.resetWorldObjects();
    this.saveProgress();
    this.phase = 'playing';
    this.showToast('Fresh Block!', 'Explore all 16 blocks and take on missions for cash.', undefined, 'info', 3.5);
    this.emitHud();
  }

  public keepExploring(): void {
    sound.unlock();
    this.phase = 'playing';
    this.showToast('Free Roam Mode', 'Keep cruising Adams Block, stunts & chasing high score!', undefined, 'info', 3);
    this.emitHud();
  }

  public selectWeapon(id: WeaponId): void {
    sound.unlock();
    if (this.player.weapon !== id) {
      this.player.weapon = id;
      sound.playVehicleToggle(true);
      this.emitHud();
    }
  }

  public toggleMute(): void {
    sound.unlock();
    sound.toggleMute();
    this.emitHud();
  }

  public triggerInteract(): void {
    sound.unlock();
    if (this.phase === 'playing') {
      this.justPressed.add('KeyE');
    }
  }

  public setTouchMode(enabled: boolean): void {
    this.touchMode = enabled;
  }

  public setTouchMove(dx: number, dy: number): void {
    const mag = Math.hypot(dx, dy);
    if (mag > 1) {
      this.touchMoveX = dx / mag;
      this.touchMoveY = dy / mag;
    } else {
      this.touchMoveX = dx;
      this.touchMoveY = dy;
    }
  }

  public setTouchFire(firing: boolean, aimDx = 0, aimDy = 0): void {
    sound.unlock();
    this.touchFiring = firing;
    const mag = Math.hypot(aimDx, aimDy);
    // Only override auto-aim if the player intentionally drags far across the Fire pad
    if (firing && mag > 0.72) {
      this.touchAimActive = true;
      this.touchAimAngle = Math.atan2(aimDy, aimDx);
    } else {
      this.touchAimActive = false;
    }
  }

  public setTouchBoost(held: boolean): void {
    sound.unlock();
    if (held && !this.touchBoostHeld) {
      this.touchBoostQueued = true;
    }
    this.touchBoostHeld = held;
  }

  public cycleCameraView(): void {
    sound.unlock();
    const order: CameraView[] = ['angled', 'street', 'topdown'];
    const idx = order.indexOf(this.cameraView);
    this.cameraView = order[(idx + 1) % order.length];
    if (this.cameraView === 'street') {
      this.streetYaw = this.player.angle;
    }
    sound.playVehicleToggle(true);
    this.emitHud();
  }

  public updateAppearance(patch: Partial<PlayerAppearance>): void {
    this.appearance = { ...this.appearance, ...patch };
    this.saveProgress();
    sound.playVehicleToggle(true);
    this.emitHud();
  }

  public setPreviewCharacter(active: boolean): void {
    this.previewCharacter = active;
  }

  public trackMission(id: MissionId | null): void {
    this.trackedMissionId = id;
    if (id) {
      const m = this.world.missions.find((ms) => ms.id === id);
      if (m) {
        this.showToast(`Marked: ${m.title}`, `Follow the golden arrow to ${m.blockName}!`, undefined, 'info', 3);
      }
    }
    sound.playVehicleToggle(true);
    this.emitHud();
  }

  public setCameraView(view: CameraView): void {
    sound.unlock();
    this.cameraView = view;
    sound.playVehicleToggle(true);
    this.emitHud();
  }

  public toggleDayNight(): void {
    sound.unlock();
    if (this.isNight) {
      this.dayProgress = 0.22;
      this.applyNightState(false);
    } else {
      this.dayProgress = 0.76;
      this.applyNightState(true);
    }
    this.emitHud();
  }

  public buyUpgrade(item: 'slingshot' | 'watergun' | 'nerf' | 'turbo'): boolean {
    sound.unlock();
    const p = this.player;
    if (item === 'turbo') {
      if (this.upgrades.turboPedals || this.cash < 50) return false;
      this.cash -= 50;
      this.upgrades.turboPedals = true;
      this.saveProgress();
      sound.playMissionComplete();
      this.spawnConfetti(p.x, p.y, 16);
      this.showToast('Turbo Pedals Unlocked!', 'Faster bikes, scooters, skateboards & sprint!', '-$50', 'success', 3);
      this.emitHud();
      return true;
    }

    const key = `${item}Lvl` as 'slingshotLvl' | 'watergunLvl' | 'nerfLvl';
    const cur = this.upgrades[key];
    if (cur >= 3) return false;
    const cost = cur === 1 ? 35 : 70;
    if (this.cash < cost) return false;

    this.cash -= cost;
    this.upgrades[key] = cur + 1;
    if (item === 'watergun') {
      this.upgrades.superTank = true;
      p.maxAmmo.watergun = 100 + (this.upgrades.watergunLvl - 1) * 40;
      p.ammo.watergun = p.maxAmmo.watergun;
    } else if (item === 'slingshot') {
      if (this.upgrades.slingshotLvl >= 3) this.upgrades.tripleSling = true;
      p.maxAmmo.slingshot = 30 + (this.upgrades.slingshotLvl - 1) * 15;
      p.ammo.slingshot = p.maxAmmo.slingshot;
    } else if (item === 'nerf') {
      p.maxAmmo.nerf = 45 + (this.upgrades.nerfLvl - 1) * 20;
      p.ammo.nerf = p.maxAmmo.nerf;
    }

    this.saveProgress();
    sound.playMissionComplete();
    this.spawnConfetti(p.x, p.y, 18);
    const name = item === 'slingshot' ? 'Slingshot' : item === 'watergun' ? 'Water Gun' : 'Nerf Blaster';
    this.showToast(`${name} Lv.${this.upgrades[key]}!`, 'Upgraded power, ammo & special effect!', `-$${cost}`, 'success', 3);
    this.emitHud();
    return true;
  }

  private applyNightState(night: boolean): void {
    if (this.isNight === night) return;
    this.isNight = night;
    if (night) {
      sound.playWhistle();
      // Turn neighborhood civilians into Night Zombies!
      for (const npc of this.world.npcs) {
        if (npc.role === 'civilian') {
          npc.role = 'zombie';
          npc.maxHp = 120;
          npc.hp = 120;
          npc.speed = 126;
          npc.color = '#4D7C0F';
          npc.state = 'patrol';
          npc.alertIconTimer = 1.4;
        }
      }
      this.showToast(
        'Night Has Fallen!',
        'Neighbors turned into ZOMBIES! Water Gun is SUPER effective (2x)!',
        undefined,
        'warn',
        4.5
      );
    } else {
      sound.playMissionStart();
      // Dawn turns zombies back into sleepy neighborhood kids!
      for (const npc of this.world.npcs) {
        if (npc.role === 'zombie') {
          npc.role = 'civilian';
          npc.maxHp = 65;
          npc.hp = 65;
          npc.speed = 98;
          npc.color = '#38BDF8';
          npc.state = 'patrol';
        }
      }
      this.showToast('Good Morning!', 'The zombies turned back into kids. Explore & run missions!', undefined, 'info', 3.5);
    }
  }

  private getViewTargets(): { scaleY: number; wallH: number; rot: number } {
    if (this.cameraView === 'topdown') return { scaleY: 1, wallH: 0, rot: 0 };
    if (this.cameraView === 'street') return { scaleY: 0.65, wallH: 56, rot: 0 };
    return { scaleY: 0.78, wallH: 42, rot: 0 };
  }

  private screenToWorld(sx: number, sy: number): { x: number; y: number } {
    const dx = sx - this.width / 2;
    const dy = sy - this.height / 2;
    const cos = Math.cos(-this.viewRot);
    const sin = Math.sin(-this.viewRot);
    const rx = dx * cos - dy * sin;
    const ry = dx * sin + dy * cos;
    return {
      x: this.camX + rx / this.camZoom,
      y: this.camY + ry / (this.camZoom * this.viewScaleY),
    };
  }

  private worldToScreen(wx: number, wy: number): { x: number; y: number } {
    const dx = (wx - this.camX) * this.camZoom;
    const dy = (wy - this.camY) * this.camZoom * this.viewScaleY;
    const cos = Math.cos(this.viewRot);
    const sin = Math.sin(this.viewRot);
    return {
      x: this.width / 2 + dx * cos - dy * sin,
      y: this.height / 2 + dx * sin + dy * cos,
    };
  }

  private handleResize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.renderer3d.setSize(this.width, this.height);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    sound.unlock();

    if (this.phase === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') {
        this.startGame();
      }
      return;
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (e.code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (e.code === 'KeyV') {
      this.cycleCameraView();
      return;
    }

    if (!this.keys.has(e.code)) {
      this.justPressed.add(e.code);
    }
    this.keys.add(e.code);

    if (this.phase === 'playing') {
      if (e.code === 'Digit1') this.selectWeapon('slingshot');
      if (e.code === 'Digit2') this.selectWeapon('watergun');
      if (e.code === 'Digit3') this.selectWeapon('nerf');
      if (e.code === 'KeyQ') {
        const order: WeaponId[] = ['slingshot', 'watergun', 'nerf'];
        const idx = order.indexOf(this.player.weapon);
        this.selectWeapon(order[(idx + 1) % order.length]);
      }
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private handleMouseMove(e: MouseEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseX = e.clientX - rect.left;
    this.mouseY = e.clientY - rect.top;
    this.pointerActive = true;
  }

  private handleMouseDown(e: MouseEvent): void {
    sound.unlock();
    if (e.button === 0 && this.phase === 'playing') {
      this.mouseDown = true;
      this.pointerActive = true;
    }
  }

  private handleMouseUp(): void {
    this.mouseDown = false;
  }

  private handleWheel(e: WheelEvent): void {
    if (this.phase !== 'playing') return;
    const order: WeaponId[] = ['slingshot', 'watergun', 'nerf'];
    const idx = order.indexOf(this.player.weapon);
    const next = (idx + (e.deltaY > 0 ? 1 : -1) + order.length) % order.length;
    this.selectWeapon(order[next]);
  }

  private handleBlur(): void {
    this.keys.clear();
    this.justPressed.clear();
    this.mouseDown = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchFiring = false;
    this.touchAimActive = false;
    this.touchBoostHeld = false;
    this.touchBoostQueued = false;
  }

  private loop(now: number): void {
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsed += dt;

    // Smoothly transition camera perspective (Angled / Top-Down / Sideways)
    const vt = this.getViewTargets();
    const vtLerp = Math.min(1, dt * 8);
    this.viewScaleY = lerp(this.viewScaleY, vt.scaleY, vtLerp);
    this.viewWallH = lerp(this.viewWallH, vt.wallH, vtLerp);
    this.viewRot = lerp(this.viewRot, vt.rot, vtLerp);

    if (this.phase === 'playing') {
      // Exact 12-minute Day / 12-minute Night cycle (24 min full cycle, still toggleable anytime!)
      this.dayProgress = (this.dayProgress + dt / 1440) % 1;
      const nowNight = this.dayProgress >= 0.5;
      if (nowNight !== this.isNight) {
        this.applyNightState(nowNight);
      }
      if (this.isNight) {
        this.updateNightZombies(dt);
      }

      if (this.hitstop > 0) {
        this.hitstop -= dt;
        this.updateParticles(dt * 0.35);
      } else {
        this.updatePlaying(dt);
      }
    } else if (this.phase === 'title') {
      this.updateTitlePan(dt);
    } else {
      // Gentle ambient motion when paused/soaked/victory
      this.updateSprinklers(dt * 0.4);
      this.updateBirds(dt * 0.5);
    }

    this.justPressed.clear();
    this.touchBoostQueued = false;
    this.render(dt);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.08) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }

    if (this.renderer3d.isSoftwareGl) {
      this.syncTimerId = this.renderer3d.afterDraw(() => this.loop(performance.now()));
    } else {
      this.rafId = requestAnimationFrame(this.loop.bind(this));
    }
  }

  private updateTitlePan(dt: number): void {
    const t = this.elapsed * 0.14;
    // Scenic figure-8 glide across Adams Block, North Park, Skatepark & Ice Cream Plaza
    const centerX = WORLD_SIZE * 0.5;
    const centerY = WORLD_SIZE * 0.5;
    this.camX = centerX + Math.sin(t) * 620;
    this.camY = centerY + Math.sin(t * 2) * 320;
    this.camZoom = 0.94;
    this.updateSprinklers(dt);
    this.updateBirds(dt);
    this.updateAmbientNpcs(dt);
    this.updateParticles(dt);
  }

  private updatePlaying(dt: number): void {
    this.updatePlayer(dt);
    this.updateVehicles(dt);
    this.updateNpcs(dt);
    this.updateProjectiles(dt);
    this.updateProps(dt);
    this.updatePickups(dt);
    this.updateSprinklers(dt);
    this.updateMissions(dt);
    this.updateTrouble(dt);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);
    this.updateBirds(dt);
    this.updateCamera(dt);

    if (this.toast) {
      this.toast.timer -= dt;
      if (this.toast.timer <= 0) this.toast = null;
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }
    if (this.marketRefillCooldown > 0) this.marketRefillCooldown -= dt;
  }

  private getCurrentBlockName(x: number, y: number): string {
    for (const b of this.world.blocks) {
      if (x >= b.x - 16 && x <= b.x + b.w + 16 && y >= b.y - 16 && y <= b.y + b.h + 16) {
        return b.name;
      }
    }
    // Road name based on nearest road center
    const dVert = Math.min(...ROAD_CENTERS.map((rc) => Math.abs(x - rc)));
    const dHorz = Math.min(...ROAD_CENTERS.map((rc) => Math.abs(y - rc)));
    if (dVert < dHorz) {
      const idx = ROAD_CENTERS.findIndex((rc) => Math.abs(x - rc) === dVert);
      return ['Oak Ave', 'Adams Ave', 'Elm Ave', 'Fort Pkwy'][idx] ?? 'Neighborhood Rd';
    }
    const idx = ROAD_CENTERS.findIndex((rc) => Math.abs(y - rc) === dHorz);
    return ['School St', 'Maple St', 'Scoop St', 'Parkway Ln'][idx] ?? 'Neighborhood St';
  }

  private findNearestInteractable(): {
    kind: 'dismount' | 'vehicle' | 'upgrade' | 'mission';
    vehicle?: Vehicle;
    mission?: MissionDef;
    prompt: { key: string; label: string };
  } | null {
    const p = this.player;

    // Corner market upgrade stand
    const sh = this.world.shopStation;
    const nextUp = this.getNextUpgrade();
    if (nextUp && dist(p.x, p.y, sh.x, sh.y) < sh.r + 22) {
      return {
        kind: 'upgrade',
        prompt: {
          key: 'E',
          label: this.cash >= 50 ? `Buy ${nextUp.label} ($50)` : `${nextUp.label} ($50)`,
        },
      };
    }

    if (p.vehicleId) {
      const v = this.world.vehicles.find((veh) => veh.id === p.vehicleId);
      if (v) {
        const nearbyOther = this.world.vehicles.find(
          (veh) => !veh.riderId && veh.id !== v.id && dist(p.x, p.y, veh.x, veh.y) < 52
        );
        if (nearbyOther) {
          return {
            kind: 'vehicle',
            vehicle: nearbyOther,
            prompt: { key: 'E', label: `Switch to ${this.vehicleLabel(nearbyOther.type)}` },
          };
        }
        return {
          kind: 'dismount',
          prompt: { key: 'E', label: `Hop Off ${this.vehicleLabel(v.type)}` },
        };
      }
    }

    // Nearest parked ride
    let bestV: Vehicle | null = null;
    let bestD = 58;
    for (const v of this.world.vehicles) {
      if (v.riderId) continue;
      const d = dist(p.x, p.y, v.x, v.y);
      if (d < bestD) {
        bestD = d;
        bestV = v;
      }
    }
    if (bestV) {
      return {
        kind: 'vehicle',
        vehicle: bestV,
        prompt: { key: 'E', label: `Ride ${this.vehicleLabel(bestV.type)}` },
      };
    }

    return null;
  }

  private vehicleLabel(t: Vehicle['type']): string {
    if (t === 'bike') return 'BMX Bike';
    if (t === 'scooter') return 'Scooter';
    return 'Skateboard';
  }

  private getNextUpgrade(): { item: 'slingshot' | 'watergun' | 'nerf' | 'turbo'; label: string; cost: number } | null {
    if (this.upgrades.watergunLvl < 3) {
      const next = this.upgrades.watergunLvl + 1;
      return { item: 'watergun', label: `Water Gun Lv.${next}`, cost: next === 2 ? 35 : 70 };
    }
    if (this.upgrades.slingshotLvl < 3) {
      const next = this.upgrades.slingshotLvl + 1;
      return { item: 'slingshot', label: `Slingshot Lv.${next}`, cost: next === 2 ? 35 : 70 };
    }
    if (this.upgrades.nerfLvl < 3) {
      const next = this.upgrades.nerfLvl + 1;
      return { item: 'nerf', label: `Nerf Blaster Lv.${next}`, cost: next === 2 ? 35 : 70 };
    }
    if (!this.upgrades.turboPedals) {
      return { item: 'turbo', label: 'Turbo Pedals', cost: 50 };
    }
    return null;
  }

  private updatePlayer(dt: number): void {
    const p = this.player;

    if (p.hitFlash > 0) p.hitFlash -= dt;
    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.fireCooldown > 0) p.fireCooldown -= dt;
    if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - dt * 5);
    if (p.soakedLevel > 0) p.soakedLevel = Math.max(0, p.soakedLevel - dt * 0.14);
    if (p.dashTimer > 0) p.dashTimer -= dt;

    // Gentle water self-recharge when very low so player is never stranded
    if (p.ammo.watergun < 18) {
      p.ammo.watergun = Math.min(p.maxAmmo.watergun, p.ammo.watergun + dt * 5.5);
    }

    // Recover squash & stretch smoothly
    p.squashX = lerp(p.squashX, 1, Math.min(1, dt * 12));
    p.squashY = lerp(p.squashY, 1, Math.min(1, dt * 12));

    // Always track closest hostile enemy / mission target for crisp auto-aim lock-on!
    this.lockedTarget = this.findClosestAutoAimTarget();

    // Aiming angle: intentional far drag on Fire pad > closest enemy auto-aim > forward heading in 3D street mode > mouse pointer
    if (this.touchAimActive) {
      p.aimAngle = this.touchAimAngle;
    } else if (this.lockedTarget) {
      p.aimAngle = this.lockedTarget.angle;
    } else if (this.cameraView === 'street' || this.touchMode) {
      p.aimAngle = p.angle;
    } else if (this.pointerActive) {
      const worldM = this.screenToWorld(this.mouseX, this.mouseY);
      p.aimAngle = Math.atan2(worldM.y - p.y, worldM.x - p.x);
    } else {
      p.aimAngle = p.angle;
    }

    // Interact: mount/dismount ride or buy upgrade
    if (this.justPressed.has('KeyE') || this.justPressed.has('KeyF')) {
      const inter = this.findNearestInteractable();
      if (inter?.kind === 'upgrade') {
        const up = this.getNextUpgrade();
        if (up && !this.buyUpgrade(up.item)) {
          sound.playHit(false);
          this.addFloatingText(p.x, p.y - 26, `Need $${up.cost}! Do missions!`, '#FCA5A5', 1);
        } else if (up) {
          this.addFloatingText(p.x, p.y - 26, `UPGRADED: ${up.label}!`, '#FDE047', 1.2);
        }
      } else if (inter?.kind === 'vehicle' && inter.vehicle) {
        if (p.vehicleId) {
          const prev = this.world.vehicles.find((v) => v.id === p.vehicleId);
          if (prev) prev.riderId = null;
        }
        p.vehicleId = inter.vehicle.id;
        inter.vehicle.riderId = 'player';
        p.x = inter.vehicle.x;
        p.y = inter.vehicle.y;
        p.squashX = 1.22;
        p.squashY = 0.82;
        sound.playVehicleToggle(true);
        this.addFloatingText(p.x, p.y - 26, this.vehicleLabel(inter.vehicle.type), '#FFF7ED', 0.95);
        if (inter.vehicle.type === 'bike') sound.playBikeBell();
      } else if (inter?.kind === 'dismount' && p.vehicleId) {
        const v = this.world.vehicles.find((veh) => veh.id === p.vehicleId);
        if (v) {
          v.riderId = null;
          p.x = v.x + Math.cos(v.angle + Math.PI / 2) * 26;
          p.y = v.y + Math.sin(v.angle + Math.PI / 2) * 26;
          v.speed *= 0.35;
        }
        p.vehicleId = null;
        p.squashX = 0.88;
        p.squashY = 1.15;
        sound.playVehicleToggle(false);
      }
    }

    // Input axes (combine keyboard + analog mobile joystick)
    let rawX = this.touchMoveX;
    let rawY = this.touchMoveY;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) rawY -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) rawY += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) rawX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) rawX += 1;
    const rawMag = Math.hypot(rawX, rawY);
    if (rawMag > 1) {
      rawX /= rawMag;
      rawY /= rawMag;
    }

    // In TRUE 3D Street mode, steering is camera-relative behind the player!
    let ix = rawX;
    let iy = rawY;
    if (this.cameraView === 'street') {
      const turnRate = p.vehicleId ? 2.55 : 2.35;
      this.streetYaw += rawX * turnRate * dt;
      const forward = -rawY;
      const fwdX = Math.cos(this.streetYaw);
      const fwdY = Math.sin(this.streetYaw);
      const rightX = -fwdY;
      const rightY = fwdX;
      // Moving forward/back moves along the street; steering gently banks left/right too
      ix = fwdX * forward + rightX * rawX * (forward >= -0.05 ? 0.38 : -0.38);
      iy = fwdY * forward + rightY * rawX * (forward >= -0.05 ? 0.38 : -0.38);
      if (Math.hypot(ix, iy) > 1) {
        const nm = Math.hypot(ix, iy);
        ix /= nm;
        iy /= nm;
      }
      if (forward >= 0 && Math.abs(rawX) > 0.05) {
        p.angle = this.streetYaw;
      }
    }
    const mag = Math.hypot(ix, iy);

    const boostPressed =
      this.justPressed.has('ShiftLeft') || this.justPressed.has('ShiftRight') || this.touchBoostQueued;
    const boostHeld =
      this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchBoostHeld;

    if (p.vehicleId) {
      const v = this.world.vehicles.find((veh) => veh.id === p.vehicleId);
      if (v) {
        this.updateRiddenVehicle(v, ix, iy, boostPressed, boostHeld, dt);
        p.x = v.x;
        p.y = v.y;
        p.vx = v.vx;
        p.vy = v.vy;
        p.angle = v.angle;
        p.airZ = v.airZ;
      } else {
        p.vehicleId = null;
      }
    } else {
      // Crisp on-foot movement
      const speedMul = this.upgrades.turboPedals ? 1.15 : 1;
      const soakMul = p.soakedLevel > 0.35 ? 0.8 : 1;
      const baseSpeed = 235 * speedMul * soakMul * (boostHeld ? 1.24 : 1);
      if (boostPressed && mag > 0 && p.airZ <= 0.1) {
        p.dashTimer = 0.18;
        p.airVz = 140;
        p.squashX = 1.18;
        p.squashY = 0.86;
        sound.playOllie();
      }
      const targetVx = ix * baseSpeed;
      const targetVy = iy * baseSpeed;
      const accel = mag > 0 ? 15 : 12;
      p.vx = lerp(p.vx, targetVx, Math.min(1, dt * accel));
      p.vy = lerp(p.vy, targetVy, Math.min(1, dt * accel));
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.airZ > 0 || p.airVz !== 0) {
        p.airVz -= 720 * dt;
        p.airZ += p.airVz * dt;
        if (p.airZ <= 0) {
          p.airZ = 0;
          p.airVz = 0;
          p.squashX = 1.15;
          p.squashY = 0.86;
        }
      }

      if (mag > 0) {
        const moveAng = Math.atan2(iy, ix);
        p.angle = p.angle + angleDiff(p.angle, moveAng) * Math.min(1, dt * 14);
        p.walkCycle += dt * (boostHeld ? 14 : 10);
      } else if (this.pointerActive) {
        p.angle = p.angle + angleDiff(p.angle, p.aimAngle) * Math.min(1, dt * 10);
      }

      this.resolveEntityWorldCollisions(p, true);
    }

    // Check skatepark ramps & launch air!
    this.checkRamps(dt);

    // Check water refill zones (sprinklers, pools, pond)
    this.checkWaterRefill(dt);

    // Check safe zones (cool down trouble stars + gentle heal)
    for (const sz of this.world.safeZones) {
      if (dist(p.x, p.y, sz.x, sz.y) < sz.r) {
        if (this.troubleValue > 0) {
          this.troubleValue = Math.max(0, this.troubleValue - dt * 1.45);
          this.troubleDecayDelay = 0;
        }
        if (p.hp < p.maxHp) {
          p.hp = Math.min(p.maxHp, p.hp + dt * 12);
        }
      }
    }

    // Fire blasters! (Left mouse hold, Space, or mobile Fire button)
    const firing = this.mouseDown || this.keys.has('Space') || this.touchFiring;
    if (firing && p.fireCooldown <= 0) {
      this.firePlayerWeapon();
    }
  }

  private findClosestAutoAimTarget(): { x: number; y: number; r: number; angle: number } | null {
    const p = this.player;
    const troubleLevel = Math.floor(this.troubleValue);
    let bestD = 520;
    let best: { x: number; y: number; r: number; angle: number } | null = null;

    // 1. Closest hostile/rival enemy (scouts, rockets, captain, zombies, or active monitors/parents)
    for (const npc of this.world.npcs) {
      if (npc.state === 'soaked_out' || npc.role === 'civilian') continue;
      const isActiveEnemy =
        npc.role === 'scout' ||
        npc.role === 'rocket' ||
        npc.role === 'captain' ||
        npc.role === 'zombie' ||
        npc.state === 'chase' ||
        npc.state === 'windup' ||
        troubleLevel >= 1;
      if (!isActiveEnemy) continue;
      const d = dist(p.x, p.y, npc.x, npc.y);
      if (d < bestD) {
        bestD = d;
        best = { x: npc.x, y: npc.y, r: npc.r, angle: Math.atan2(npc.y - p.y, npc.x - p.x) };
      }
    }

    // 2. Active mission golden soda cans during Slingshot Target Jam
    if (this.activeMission?.id === 'slingshot_jam') {
      for (const prop of this.world.props) {
        if (prop.broken || prop.missionId !== 'slingshot_jam' || prop.delivered) continue;
        const d = dist(p.x, p.y, prop.x, prop.y);
        if (d < bestD) {
          bestD = d;
          best = { x: prop.x, y: prop.y, r: prop.r + 3, angle: Math.atan2(prop.y - p.y, prop.x - p.x) };
        }
      }
    }

    return best;
  }

  private updateRiddenVehicle(
    v: Vehicle,
    ix: number,
    iy: number,
    boostPressed: boolean,
    boostHeld: boolean,
    dt: number
  ): void {
    const turboMul = this.upgrades.turboPedals ? 1.16 : 1;
    const specs = {
      bike: { maxSpd: 280 * turboMul, accel: 8.5, turn: 9.2, drag: 3.6, boostSpd: 355 * turboMul },
      scooter: { maxSpd: 225 * turboMul, accel: 9.5, turn: 11.5, drag: 4.8, boostSpd: 295 * turboMul },
      skateboard: { maxSpd: 245 * turboMul, accel: 7.5, turn: 9.8, drag: 2.6, boostSpd: 315 * turboMul },
    }[v.type];

    if (v.boostTimer > 0) v.boostTimer -= dt;
    if (v.boostCooldown > 0) v.boostCooldown -= dt;
    if (v.bellPulse > 0) v.bellPulse -= dt * 2.5;

    if (boostPressed && v.boostCooldown <= 0) {
      v.boostTimer = this.upgrades.turboPedals ? 0.65 : 0.45;
      v.boostCooldown = 1.1;
      if (v.type === 'skateboard' && v.airZ <= 0.1) {
        v.airVz = 290;
        v.spinOffset = 0.01;
        sound.playOllie();
        this.spawnBurst(v.x, v.y, '#E2E8F0', 7, 90);
      } else if (v.type === 'bike') {
        sound.playBikeBell();
        v.bellPulse = 1;
        this.spawnRing(v.x, v.y, '#FDE047', 48);
      } else {
        v.airVz = 180;
        sound.playOllie();
      }
      this.player.squashX = 1.2;
      this.player.squashY = 0.84;
    }

    const inputMag = Math.hypot(ix, iy);
    const topSpeed = (v.boostTimer > 0 || boostHeld ? specs.boostSpd : specs.maxSpd) * (this.player.soakedLevel > 0.4 ? 0.85 : 1);

    if (inputMag > 0) {
      const targetAng = Math.atan2(iy, ix);
      v.angle = v.angle + angleDiff(v.angle, targetAng) * Math.min(1, dt * specs.turn);
      const tx = ix * topSpeed;
      const ty = iy * topSpeed;
      v.vx = lerp(v.vx, tx, Math.min(1, dt * specs.accel));
      v.vy = lerp(v.vy, ty, Math.min(1, dt * specs.accel));
    } else {
      const friction = Math.exp(-specs.drag * dt);
      v.vx *= friction;
      v.vy *= friction;
    }

    v.speed = Math.hypot(v.vx, v.vy);
    v.x += v.vx * dt;
    v.y += v.vy * dt;
    v.wheelPhase += v.speed * dt * 0.08;

    // Gravity for air hops / skateboard ollies / skate ramps
    if (v.airZ > 0 || v.airVz !== 0) {
      v.airVz -= 760 * dt;
      v.airZ += v.airVz * dt;
      if (v.type === 'skateboard' && v.airZ > 4) {
        v.spinOffset += dt * 13;
      }
      if (v.airZ <= 0) {
        v.airZ = 0;
        v.airVz = 0;
        v.spinOffset = 0;
        this.player.squashX = 1.24;
        this.player.squashY = 0.8;
        this.shake = Math.max(this.shake, 3.5);
        this.spawnBurst(v.x, v.y, '#D6CBB8', 8, 80);
      }
    }

    // Tire/wheel dust trails when ripping fast!
    if (v.speed > 260 && v.airZ < 2 && Math.random() < 0.45) {
      this.spawnParticle({
        x: v.x - Math.cos(v.angle) * 14 + (Math.random() - 0.5) * 6,
        y: v.y - Math.sin(v.angle) * 14 + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 28,
        vy: (Math.random() - 0.5) * 28,
        r: 3 + Math.random() * 3,
        color: v.boostTimer > 0 ? '#FDE68A' : '#E5DEC9',
        life: 0.3,
        kind: 'circle',
      });
    }

    // World bounds & solid building bounce
    const proxy = { x: v.x, y: v.y, vx: v.vx, vy: v.vy, r: 17 };
    this.resolveEntityWorldCollisions(proxy, false);
    v.x = proxy.x;
    v.y = proxy.y;
    v.vx = proxy.vx;
    v.vy = proxy.vy;
  }

  private checkRamps(dt: number): void {
    const p = this.player;
    for (const f of this.world.features) {
      if (f.kind !== 'ramp') continue;
      if (pointInRect(p.x, p.y, f.x, f.y, f.w, f.h)) {
        const speed = Math.hypot(p.vx, p.vy);
        if (speed > 130 && p.airZ < 8) {
          if (p.vehicleId) {
            const v = this.world.vehicles.find((veh) => veh.id === p.vehicleId);
            if (v) {
              v.airVz = 380;
              v.boostTimer = 0.6;
              const boost = 160;
              if (f.dir === 'e') v.vx += boost;
              if (f.dir === 'w') v.vx -= boost;
              if (f.dir === 's') v.vy += boost;
              if (f.dir === 'n') v.vy -= boost;
              sound.playOllie();
              this.spawnConfetti(v.x, v.y, 10);
              this.addFloatingText(v.x, v.y - 30, 'BIG AIR! +15', '#FDE047', 1.15);
              this.score += 15;
              this.bestScore = Math.max(this.bestScore, this.score);
              this.checkSkateRampMission(f.x + f.w / 2, f.y + f.h / 2);
            }
          } else {
            p.airVz = 220;
          }
        }
      }
    }
    void dt;
  }

  private checkWaterRefill(dt: number): void {
    const p = this.player;
    let refilling = false;
    for (const s of this.world.sprinklers) {
      if (s.active && dist(p.x, p.y, s.x, s.y) < s.r) {
        refilling = true;
        break;
      }
    }
    if (!refilling) {
      for (const f of this.world.features) {
        if ((f.kind === 'pool' || f.kind === 'pond') && pointInRect(p.x, p.y, f.x - 24, f.y - 24, f.w + 48, f.h + 48)) {
          refilling = true;
          break;
        }
      }
    }
    if (refilling && p.ammo.watergun < p.maxAmmo.watergun) {
      p.ammo.watergun = Math.min(p.maxAmmo.watergun, p.ammo.watergun + dt * 55);
      if (this.marketRefillCooldown <= 0) {
        this.marketRefillCooldown = 0.7;
        sound.playRefill();
        this.addFloatingText(p.x, p.y - 26, 'Water Full!', '#38BDF8', 0.9);
      }
    }
  }

  private firePlayerWeapon(): void {
    const p = this.player;
    const ang = p.aimAngle;
    const muzzleX = p.x + Math.cos(ang) * 20;
    const muzzleY = p.y + Math.sin(ang) * 20;

    if (p.weapon === 'slingshot') {
      const lvl = this.upgrades.slingshotLvl;
      if (p.ammo.slingshot <= 0) {
        p.ammo.slingshot = 1;
      }
      p.ammo.slingshot = Math.max(0, p.ammo.slingshot - 1);
      p.fireCooldown = lvl >= 2 ? 0.23 : 0.3;
      p.recoil = 1;
      const spreadAngles = lvl >= 3 || this.upgrades.tripleSling ? [-0.15, 0, 0.15] : [0];
      const dmg = lvl === 3 ? 46 : lvl === 2 ? 48 : 32;
      for (const sa of spreadAngles) {
        const a = ang + sa;
        this.spawnProjectile({
          fromPlayer: true,
          ownerId: 'player',
          weapon: 'slingshot',
          x: muzzleX,
          y: muzzleY,
          vx: Math.cos(a) * (lvl >= 2 ? 760 : 690) + p.vx * 0.2,
          vy: Math.sin(a) * (lvl >= 2 ? 760 : 690) + p.vy * 0.2,
          r: lvl >= 2 ? 7 : 6,
          damage: dmg,
          life: 0.98,
          color: lvl >= 3 ? '#FACC15' : '#A16207',
          bounces: 1,
        });
      }
      sound.playSlingshot();
      this.shake = Math.max(this.shake, lvl >= 2 ? 3 : 2.2);
      this.spawnBurst(muzzleX, muzzleY, '#FDE68A', 4, 70);
    } else if (p.weapon === 'watergun') {
      const lvl = this.upgrades.watergunLvl;
      if (p.ammo.watergun < 1.5) return;
      p.ammo.watergun = Math.max(0, p.ammo.watergun - 1.5);
      p.fireCooldown = lvl >= 3 ? 0.045 : lvl >= 2 ? 0.055 : 0.075;
      p.recoil = 0.4;
      const spread = (Math.random() - 0.5) * 0.14;
      const a = ang + spread;
      const spd = lvl >= 3 ? 690 : lvl >= 2 ? 620 : 540;
      const dmg = lvl >= 3 ? 30 : lvl >= 2 ? 22 : 14;
      this.spawnProjectile({
        fromPlayer: true,
        ownerId: 'player',
        weapon: 'watergun',
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(a) * spd + p.vx * 0.25,
        vy: Math.sin(a) * spd + p.vy * 0.25,
        r: lvl >= 3 ? 9 : lvl >= 2 ? 8 : 6.5,
        damage: dmg,
        life: 0.58,
        color: lvl >= 3 ? '#0284C7' : '#0EA5E9',
        bounces: 0,
      });
      sound.playWaterGun();
      this.spawnParticle({
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(a + 0.3) * 80,
        vy: Math.sin(a + 0.3) * 80,
        r: 3,
        color: '#7DD3FC',
        life: 0.22,
        kind: 'drop',
      });
    } else {
      // Nerf foam dart blaster (Twin-Barrel at Lv.3!)
      const lvl = this.upgrades.nerfLvl;
      if (p.ammo.nerf <= 0) {
        p.ammo.nerf = 1;
      }
      p.ammo.nerf = Math.max(0, p.ammo.nerf - 1);
      p.fireCooldown = lvl >= 2 ? 0.1 : 0.14;
      p.recoil = 0.65;
      const offsets = lvl >= 3 ? [-0.07, 0.07] : [0];
      const dmg = lvl >= 3 ? 28 : lvl >= 2 ? 30 : 20;
      for (const off of offsets) {
        const a = ang + off + (Math.random() - 0.5) * 0.05;
        this.spawnProjectile({
          fromPlayer: true,
          ownerId: 'player',
          weapon: 'nerf',
          x: muzzleX,
          y: muzzleY,
          vx: Math.cos(a) * 700 + p.vx * 0.2,
          vy: Math.sin(a) * 700 + p.vy * 0.2,
          r: lvl >= 2 ? 6.5 : 5.5,
          damage: dmg,
          life: 0.88,
          color: lvl >= 3 ? '#FB7185' : '#F97316',
          bounces: 2,
        });
      }
      sound.playNerf();
      this.shake = Math.max(this.shake, lvl >= 3 ? 2.1 : 1.4);
    }
  }

  private updateNightZombies(dt: number): void {
    this.zombieSpawnTimer -= dt;
    if (this.zombieSpawnTimer > 0) return;
    this.zombieSpawnTimer = 6.5;
    const zCount = this.world.npcs.filter((n) => n.role === 'zombie' && n.state !== 'soaked_out').length;
    if (zCount >= 18) return;
    const ang = Math.random() * Math.PI * 2;
    const sx = clamp(this.player.x + Math.cos(ang) * 490, 90, WORLD_SIZE - 90);
    const sy = clamp(this.player.y + Math.sin(ang) * 490, 90, WORLD_SIZE - 90);
    this.world.npcs.push({
      id: `zombie_${Date.now()}_${Math.random()}`,
      role: 'zombie',
      x: sx,
      y: sy,
      vx: 0,
      vy: 0,
      homeX: sx,
      homeY: sy,
      angle: 0,
      r: 16,
      hp: 120,
      maxHp: 120,
      color: '#4D7C0F',
      hairColor: '#1F2937',
      speed: 128 + Math.random() * 20,
      state: 'chase',
      stateTimer: 4,
      patrolTarget: { x: sx, y: sy },
      fireCooldown: 0.8,
      windupTimer: 0,
      windupDuration: 0.45,
      aimAngle: 0,
      hitFlash: 0,
      soakedLevel: 0,
      walkCycle: 0,
      respawnTimer: 0,
      alertIconTimer: 1.1,
    });
  }

  private resolveEntityWorldCollisions(
    ent: { x: number; y: number; vx: number; vy: number; r: number },
    isPlayer: boolean
  ): void {
    // Outer world bounds
    const pad = ent.r + 16;
    if (ent.x < pad) {
      ent.x = pad;
      ent.vx = Math.abs(ent.vx) * 0.3;
    } else if (ent.x > WORLD_SIZE - pad) {
      ent.x = WORLD_SIZE - pad;
      ent.vx = -Math.abs(ent.vx) * 0.3;
    }
    if (ent.y < pad) {
      ent.y = pad;
      ent.vy = Math.abs(ent.vy) * 0.3;
    } else if (ent.y > WORLD_SIZE - pad) {
      ent.y = WORLD_SIZE - pad;
      ent.vy = -Math.abs(ent.vy) * 0.3;
    }

    // Solid buildings
    for (const b of this.world.buildings) {
      const res = circleRectResolve(ent.x, ent.y, ent.r, b.x, b.y, b.w, b.h);
      if (res.hit) {
        ent.x += res.nx * res.pen;
        ent.y += res.ny * res.pen;
        const vn = ent.vx * res.nx + ent.vy * res.ny;
        if (vn < 0) {
          ent.vx -= res.nx * vn * 1.2;
          ent.vy -= res.ny * vn * 1.2;
        }
      }
    }

    // Keep players/kids from walking into deep center of pond (allow edges)
    for (const f of this.world.features) {
      if (f.kind === 'pond') {
        const res = circleRectResolve(ent.x, ent.y, ent.r, f.x + 28, f.y + 28, f.w - 56, f.h - 56);
        if (res.hit) {
          ent.x += res.nx * res.pen;
          ent.y += res.ny * res.pen;
        }
      }
    }

    // Props knockback! (Super juicy on BMX/scooter/skateboard!)
    if (isPlayer || this.player.vehicleId) {
      for (const prop of this.world.props) {
        if (prop.broken) continue;
        const d = dist(ent.x, ent.y, prop.x, prop.y);
        if (d < ent.r + prop.r && d > 0.001) {
          const speed = Math.hypot(ent.vx, ent.vy);
          const nx = (prop.x - ent.x) / d;
          const ny = (prop.y - ent.y) / d;
          if (prop.kind === 'cone' || prop.kind === 'sodacan' || prop.kind === 'trashcan' || prop.kind === 'crate') {
            prop.vx += nx * (180 + speed * 0.7);
            prop.vy += ny * (180 + speed * 0.7);
            prop.spin = (Math.random() - 0.5) * 14;
            if (!prop.knocked) {
              prop.knocked = true;
              sound.playCanClatter();
              this.spawnBurst(prop.x, prop.y, prop.color, 6, 95);
              if (prop.missionId === 'slingshot_jam' && this.activeMission?.id === 'slingshot_jam') {
                this.markCanHit(prop);
              }
              if (prop.kind === 'trashcan') {
                this.addTrouble(0.22, 'Trash can knocked!');
              }
            }
            if (prop.kind === 'crate' && speed > 210) {
              this.breakProp(prop);
            }
          } else if (prop.kind === 'mailbox') {
            // Mailbox delivery check during Paper Route!
            if (prop.missionId === 'paper_route' && this.activeMission?.id === 'paper_route' && !prop.delivered) {
              this.deliverPaper(prop);
            }
            const overlap = ent.r + prop.r - d;
            ent.x -= nx * overlap * 0.6;
            ent.y -= ny * overlap * 0.6;
          }
        }
      }
    }
  }

  private updateVehicles(dt: number): void {
    for (const v of this.world.vehicles) {
      if (v.riderId === 'player') continue;
      if (Math.abs(v.vx) > 2 || Math.abs(v.vy) > 2) {
        v.x += v.vx * dt;
        v.y += v.vy * dt;
        const fr = Math.exp(-4 * dt);
        v.vx *= fr;
        v.vy *= fr;
        v.wheelPhase += Math.hypot(v.vx, v.vy) * dt * 0.06;
      }
      if (v.airZ > 0 || v.airVz !== 0) {
        v.airVz -= 740 * dt;
        v.airZ += v.airVz * dt;
        if (v.airZ <= 0) {
          v.airZ = 0;
          v.airVz = 0;
        }
      }
    }
  }

  private updateAmbientNpcs(dt: number): void {
    for (const npc of this.world.npcs) {
      if (npc.state === 'soaked_out') continue;
      const d = dist(npc.x, npc.y, npc.patrolTarget.x, npc.patrolTarget.y);
      if (d < 18 || npc.stateTimer <= 0) {
        npc.patrolTarget = {
          x: clamp(npc.homeX + (Math.random() - 0.5) * 180, 60, WORLD_SIZE - 60),
          y: clamp(npc.homeY + (Math.random() - 0.5) * 180, 60, WORLD_SIZE - 60),
        };
        npc.stateTimer = 2.5 + Math.random() * 2.5;
      }
      npc.stateTimer -= dt;
      const ang = Math.atan2(npc.patrolTarget.y - npc.y, npc.patrolTarget.x - npc.x);
      npc.angle = lerp(npc.angle, ang, Math.min(1, dt * 6));
      npc.vx = Math.cos(ang) * npc.speed * 0.45;
      npc.vy = Math.sin(ang) * npc.speed * 0.45;
      npc.x += npc.vx * dt;
      npc.y += npc.vy * dt;
      npc.walkCycle += dt * 6;
    }
  }

  private updateNpcs(dt: number): void {
    const p = this.player;
    const troubleLevel = Math.floor(this.troubleValue);

    for (const npc of this.world.npcs) {
      if (npc.hitFlash > 0) npc.hitFlash -= dt;
      if (npc.alertIconTimer > 0) npc.alertIconTimer -= dt;
      if (npc.soakedLevel > 0) npc.soakedLevel = Math.max(0, npc.soakedLevel - dt * 0.1);
      if (npc.fireCooldown > 0) npc.fireCooldown -= dt;

      if (npc.state === 'soaked_out') {
        npc.respawnTimer -= dt;
        // Keep mission enemies soaked until mission ends/resets
        if (npc.respawnTimer <= 0 && (!npc.missionId || this.activeMission?.id !== npc.missionId)) {
          npc.state = 'patrol';
          npc.hp = npc.maxHp;
          npc.soakedLevel = 0;
          npc.x = npc.homeX;
          npc.y = npc.homeY;
        }
        continue;
      }

      const dToPlayer = dist(npc.x, npc.y, p.x, p.y);
      const isHostileRole =
        npc.role === 'scout' ||
        npc.role === 'rocket' ||
        npc.role === 'captain' ||
        npc.role === 'zombie' ||
        ((npc.role === 'monitor' || npc.role === 'parent') && troubleLevel >= 1);

      // Should NPC aggro?
      const aggroRange =
        npc.role === 'zombie'
          ? 440
          : npc.role === 'monitor' || npc.role === 'parent'
            ? 280 + troubleLevel * 75
            : npc.missionId && this.activeMission?.id === npc.missionId
              ? 380
              : 230;

      if (npc.role === 'civilian' && npc.state === 'flee') {
        npc.stateTimer -= dt;
        const fleeAng = Math.atan2(npc.y - p.y, npc.x - p.x);
        npc.vx = Math.cos(fleeAng) * (npc.speed * 1.35);
        npc.vy = Math.sin(fleeAng) * (npc.speed * 1.35);
        npc.angle = fleeAng;
        npc.x += npc.vx * dt;
        npc.y += npc.vy * dt;
        npc.walkCycle += dt * 11;
        this.resolveEntityWorldCollisions(npc, false);
        if (npc.stateTimer <= 0 || dToPlayer > 360) npc.state = 'patrol';
        continue;
      }

      if (isHostileRole && dToPlayer < aggroRange) {
        if (npc.state !== 'chase' && npc.state !== 'windup') {
          npc.state = 'chase';
          npc.alertIconTimer = 1.2;
          if (npc.role === 'monitor' || npc.role === 'parent') {
            sound.playWhistle();
          }
        }
      } else if (npc.state === 'chase' && dToPlayer > aggroRange + 120) {
        npc.state = 'patrol';
        npc.windupTimer = 0;
      }

      if (npc.state === 'windup') {
        npc.aimAngle = Math.atan2(p.y - npc.y, p.x - npc.x);
        npc.angle = npc.aimAngle;
        npc.windupTimer -= dt;
        if (npc.windupTimer <= 0) {
          this.fireNpcWeapon(npc);
          npc.state = 'chase';
          npc.fireCooldown = npc.role === 'captain' ? 1.1 : npc.role === 'monitor' ? 1.4 : 1.55;
        }
        continue;
      }

      if (npc.state === 'chase') {
        const ang = Math.atan2(p.y - npc.y, p.x - npc.x);
        npc.angle = lerp(npc.angle, ang, Math.min(1, dt * 8));
        npc.aimAngle = ang;
        const slow = npc.soakedLevel > 0.35 ? 0.58 : 1;
        const preferredDist = npc.role === 'zombie' ? 24 : npc.role === 'monitor' || npc.role === 'parent' ? 75 : 155;
        if (dToPlayer > preferredDist) {
          npc.vx = Math.cos(ang) * npc.speed * slow;
          npc.vy = Math.sin(ang) * npc.speed * slow;
          npc.x += npc.vx * dt;
          npc.y += npc.vy * dt;
          npc.walkCycle += dt * 10 * slow;
        }
        if (npc.role === 'zombie') {
          if (dToPlayer < npc.r + p.r + 12 && p.invulnTimer <= 0) {
            this.damagePlayer(12, 'night zombie');
          }
        } else if (dToPlayer < 290 && npc.fireCooldown <= 0) {
          npc.state = 'windup';
          npc.windupTimer = npc.windupDuration;
        }
        this.resolveEntityWorldCollisions(npc, false);
        continue;
      }

      // Calm patrol
      const d = dist(npc.x, npc.y, npc.patrolTarget.x, npc.patrolTarget.y);
      if (d < 18 || npc.stateTimer <= 0) {
        npc.patrolTarget = {
          x: clamp(npc.homeX + (Math.random() - 0.5) * 160, 60, WORLD_SIZE - 60),
          y: clamp(npc.homeY + (Math.random() - 0.5) * 160, 60, WORLD_SIZE - 60),
        };
        npc.stateTimer = 2 + Math.random() * 2.5;
      }
      npc.stateTimer -= dt;
      const ang = Math.atan2(npc.patrolTarget.y - npc.y, npc.patrolTarget.x - npc.x);
      npc.angle = lerp(npc.angle, ang, Math.min(1, dt * 5));
      npc.vx = Math.cos(ang) * npc.speed * 0.42;
      npc.vy = Math.sin(ang) * npc.speed * 0.42;
      npc.x += npc.vx * dt;
      npc.y += npc.vy * dt;
      npc.walkCycle += dt * 6;
      this.resolveEntityWorldCollisions(npc, false);
    }
  }

  private fireNpcWeapon(npc: Npc): void {
    const a = npc.aimAngle;
    const mx = npc.x + Math.cos(a) * 18;
    const my = npc.y + Math.sin(a) * 18;
    if (npc.role === 'captain') {
      // Water-balloon lob spread!
      for (const off of [-0.18, 0, 0.18]) {
        this.spawnProjectile({
          fromPlayer: false,
          ownerId: npc.id,
          weapon: 'balloon',
          x: mx,
          y: my,
          vx: Math.cos(a + off) * 320,
          vy: Math.sin(a + off) * 320,
          r: 8,
          damage: 14,
          life: 1.15,
          color: '#EF4444',
          bounces: 0,
        });
      }
      sound.playSplashBig();
    } else if (npc.weapon === 'nerf') {
      this.spawnProjectile({
        fromPlayer: false,
        ownerId: npc.id,
        weapon: 'nerf',
        x: mx,
        y: my,
        vx: Math.cos(a) * 380,
        vy: Math.sin(a) * 380,
        r: 5.5,
        damage: 9,
        life: 0.95,
        color: '#FB7185',
        bounces: 0,
      });
      sound.playNerf();
    } else {
      this.spawnProjectile({
        fromPlayer: false,
        ownerId: npc.id,
        weapon: 'watergun',
        x: mx,
        y: my,
        vx: Math.cos(a) * 340,
        vy: Math.sin(a) * 340,
        r: 6.5,
        damage: 8,
        life: 0.85,
        color: '#38BDF8',
        bounces: 0,
      });
      sound.playWaterGun();
    }
  }

  private spawnProjectile(opts: {
    fromPlayer: boolean;
    ownerId: string;
    weapon: Projectile['weapon'];
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    damage: number;
    life: number;
    color: string;
    bounces: number;
  }): void {
    const slot = this.projectiles.find((pr) => !pr.active);
    if (!slot) return;
    slot.active = true;
    slot.fromPlayer = opts.fromPlayer;
    slot.ownerId = opts.ownerId;
    slot.weapon = opts.weapon;
    slot.x = opts.x;
    slot.y = opts.y;
    slot.z = 12;
    slot.vx = opts.vx;
    slot.vy = opts.vy;
    slot.vz = opts.weapon === 'balloon' ? 80 : 0;
    slot.r = opts.r;
    slot.damage = opts.damage;
    slot.life = opts.life;
    slot.maxLife = opts.life;
    slot.color = opts.color;
    slot.bounces = opts.bounces;
    slot.stuck = false;
  }

  private updateProjectiles(dt: number): void {
    for (const pr of this.projectiles) {
      if (!pr.active) continue;
      pr.life -= dt;
      if (pr.life <= 0) {
        if (pr.weapon === 'watergun' || pr.weapon === 'balloon') {
          this.spawnParticle({
            x: pr.x,
            y: pr.y,
            vx: 0,
            vy: 0,
            r: pr.weapon === 'balloon' ? 16 : 9,
            color: pr.weapon === 'balloon' ? 'rgba(56,189,248,0.45)' : 'rgba(56,189,248,0.3)',
            life: 1.8,
            kind: 'puddle',
          });
        }
        pr.active = false;
        continue;
      }

      if (pr.stuck) continue;

      const prevX = pr.x;
      const prevY = pr.y;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      if (pr.weapon === 'balloon') {
        pr.vz -= 190 * dt;
        pr.z = Math.max(0, pr.z + pr.vz * dt);
      }

      // Building collisions
      let hitWall = false;
      for (const b of this.world.buildings) {
        if (!b.blocksBullets) continue;
        if (pointInRect(pr.x, pr.y, b.x, b.y, b.w, b.h)) {
          if (pr.bounces > 0) {
            pr.bounces -= 1;
            const hitX = prevX < b.x || prevX > b.x + b.w;
            if (hitX) pr.vx = -pr.vx * 0.72;
            else pr.vy = -pr.vy * 0.72;
            pr.x = prevX;
            pr.y = prevY;
            this.spawnBurst(pr.x, pr.y, pr.color, 3, 60);
          } else {
            hitWall = true;
            this.spawnBurst(pr.x, pr.y, pr.weapon === 'watergun' ? '#7DD3FC' : pr.color, 4, 70);
          }
          break;
        }
      }
      if (hitWall) {
        pr.active = false;
        continue;
      }

      if (pr.fromPlayer) {
        // Check props (soda cans, crates, trash, mailboxes!)
        let hitSomething = false;
        for (const prop of this.world.props) {
          if (prop.broken) continue;
          if (dist(pr.x, pr.y, prop.x, prop.y) < pr.r + prop.r + 3) {
            if (prop.kind === 'sodacan') {
              prop.vx += pr.vx * 0.45;
              prop.vy += pr.vy * 0.45;
              prop.spin = (Math.random() - 0.5) * 18;
              sound.playCanClatter();
              this.spawnBurst(prop.x, prop.y, prop.color, 7, 110);
              if (prop.missionId === 'slingshot_jam' && this.activeMission?.id === 'slingshot_jam') {
                this.markCanHit(prop);
              }
              pr.active = false;
              hitSomething = true;
              break;
            } else if (prop.kind === 'crate') {
              prop.hp -= pr.damage;
              prop.vx += pr.vx * 0.2;
              prop.vy += pr.vy * 0.2;
              this.spawnBurst(prop.x, prop.y, '#D4A373', 4, 70);
              if (prop.hp <= 0) this.breakProp(prop);
              pr.active = false;
              hitSomething = true;
              break;
            } else if (prop.kind === 'mailbox') {
              if (prop.missionId === 'paper_route' && this.activeMission?.id === 'paper_route' && !prop.delivered) {
                this.deliverPaper(prop);
              }
              this.spawnBurst(pr.x, pr.y, pr.color, 3, 60);
              pr.active = false;
              hitSomething = true;
              break;
            }
          }
        }
        if (hitSomething) continue;

        // Check NPCs!
        for (const npc of this.world.npcs) {
          if (npc.state === 'soaked_out') continue;
          if (dist(pr.x, pr.y, npc.x, npc.y) < pr.r + npc.r) {
            this.damageNpc(npc, pr);
            pr.active = false;
            break;
          }
        }
      } else {
        // Enemy projectile vs player
        if (this.player.invulnTimer <= 0 && dist(pr.x, pr.y, this.player.x, this.player.y) < pr.r + this.player.r) {
          this.damagePlayer(pr.damage, pr.weapon === 'balloon' ? 'water balloon' : 'rival kid');
          this.spawnBurst(pr.x, pr.y, pr.color, 8, 120);
          pr.active = false;
        }
      }
    }
  }

  private getWeaponMatchup(weapon: Projectile['weapon'], role: Npc['role']): number {
    if (weapon === 'watergun') {
      if (role === 'zombie' || role === 'scout') return 2.0;
      if (role === 'rocket' || role === 'captain') return 0.65;
    } else if (weapon === 'slingshot') {
      if (role === 'rocket' || role === 'captain') return 2.0;
      if (role === 'zombie' || role === 'monitor') return 0.7;
    } else if (weapon === 'nerf') {
      if (role === 'monitor' || role === 'parent') return 2.0;
      if (role === 'captain') return 0.7;
    }
    return 1.0;
  }

  private damageNpc(npc: Npc, pr: Projectile): void {
    const mult = this.getWeaponMatchup(pr.weapon, npc.role);
    const dmg = Math.round(pr.damage * mult);
    npc.hp -= dmg;
    npc.hitFlash = 0.14;
    if (pr.weapon === 'watergun') {
      npc.soakedLevel = Math.min(1, npc.soakedLevel + 0.35);
    }
    const knock = pr.weapon === 'slingshot' ? 210 : pr.weapon === 'watergun' && npc.role === 'zombie' ? 140 : 80;
    const len = Math.hypot(pr.vx, pr.vy) || 1;
    npc.x += (pr.vx / len) * knock * 0.05;
    npc.y += (pr.vy / len) * knock * 0.05;

    if (mult >= 1.8 && Math.random() < 0.45) {
      this.addFloatingText(npc.x, npc.y - 26, `SUPER! -${dmg}`, '#FDE047', 0.95);
    } else if (mult <= 0.75 && Math.random() < 0.35) {
      this.addFloatingText(npc.x, npc.y - 24, `weak -${dmg}`, '#CBD5E1', 0.8);
    }

    this.spawnBurst(
      npc.x,
      npc.y,
      pr.weapon === 'watergun' ? '#38BDF8' : pr.weapon === 'nerf' ? '#FB923C' : '#FDE047',
      pr.weapon === 'watergun' ? 6 : 5,
      105
    );
    sound.playHit(pr.weapon === 'slingshot' || mult >= 1.8);

    if (npc.role === 'civilian') {
      npc.state = 'flee';
      npc.stateTimer = 4;
      this.addTrouble(0.55, 'Soaked a neighbor kid!');
    } else if (npc.role === 'monitor' || npc.role === 'parent') {
      this.addTrouble(0.65, 'Tagged the Hall Monitor!');
      npc.state = 'chase';
    } else {
      npc.state = 'chase';
    }

    if (npc.hp <= 0) {
      npc.state = 'soaked_out';
      npc.respawnTimer = npc.role === 'zombie' ? 18 : 26;
      this.hitstop = 0.045;
      this.shake = Math.max(this.shake, 5.5);
      sound.playSplashBig();
      this.spawnRing(npc.x, npc.y, npc.role === 'zombie' ? '#84CC16' : '#38BDF8', 56);
      this.spawnConfetti(npc.x, npc.y, 12);

      this.comboCount += 1;
      this.comboTimer = 3.5;

      const label =
        npc.role === 'zombie'
          ? 'ZOMBIE WASHED!'
          : pr.weapon === 'watergun'
            ? 'SOAKED!'
            : pr.weapon === 'slingshot'
              ? 'BONK!'
              : 'TAGGED!';
      const cashDrop = npc.role === 'captain' ? 35 : npc.role === 'zombie' ? 10 : npc.role === 'civilian' ? 0 : 12;
      this.addFloatingText(
        npc.x,
        npc.y - 22,
        cashDrop > 0 ? `${label} +$${cashDrop}` : label,
        npc.role === 'zombie' ? '#A3E635' : '#FDE047',
        npc.role === 'captain' ? 1.45 : 1.15
      );
      if (cashDrop > 0) {
        this.cash += cashDrop;
        this.score += npc.role === 'captain' ? 140 : npc.role === 'zombie' ? 50 : 40;
        this.bestScore = Math.max(this.bestScore, this.score);
        this.saveProgress();
      }
      if (npc.role === 'civilian' || npc.role === 'monitor' || npc.role === 'parent') {
        this.addTrouble(0.85, 'Big neighborhood trouble!');
      }
      this.onNpcDefeatedForMission(npc);
    }
  }

  private damagePlayer(amount: number, source: string): void {
    const p = this.player;
    p.hp = Math.max(0, p.hp - amount);
    p.hitFlash = 0.2;
    p.invulnTimer = 0.35;
    p.soakedLevel = Math.min(1, p.soakedLevel + 0.3);
    this.shake = Math.max(this.shake, 6);
    sound.playHit(true);
    this.addFloatingText(p.x, p.y - 26, `SPLASH -${amount}`, '#7DD3FC', 1);

    if (p.hp <= 0) {
      this.soakedBy = source;
      this.phase = 'soaked';
      this.keys.clear();
      this.mouseDown = false;
      sound.playSplashBig();
      this.emitHud();
    }
  }

  private breakProp(prop: Prop): void {
    if (prop.broken) return;
    prop.broken = true;
    sound.playCanClatter();
    this.spawnBurst(prop.x, prop.y, prop.color, 12, 140);
    // Drop cash coin!
    this.world.pickups.push({
      id: `drop_${Math.random()}`,
      x: prop.x,
      y: prop.y,
      r: 12,
      kind: 'coin',
      value: 5,
      bobPhase: 0,
      collected: false,
      respawnTimer: 0,
    });
    this.score += 10;
  }

  private updateProps(dt: number): void {
    for (const prop of this.world.props) {
      if (prop.broken) continue;
      if (Math.abs(prop.vx) > 2 || Math.abs(prop.vy) > 2) {
        prop.x = clamp(prop.x + prop.vx * dt, 30, WORLD_SIZE - 30);
        prop.y = clamp(prop.y + prop.vy * dt, 30, WORLD_SIZE - 30);
        const f = Math.exp(-5.5 * dt);
        prop.vx *= f;
        prop.vy *= f;
        prop.angle += prop.spin * dt;
        prop.spin *= f;
      }
    }
  }

  private updatePickups(dt: number): void {
    const p = this.player;
    for (const pk of this.world.pickups) {
      if (pk.collected) {
        if (pk.respawnTimer > 0) {
          pk.respawnTimer -= dt;
          if (pk.respawnTimer <= 0) pk.collected = false;
        }
        continue;
      }
      pk.bobPhase += dt * 4.2;

      // Mission-only pickups (coolers/crown) only collectible during their mission!
      if (pk.kind === 'cooler' && this.activeMission?.id !== 'scoop_heist') continue;
      if (pk.kind === 'crown' && this.activeMission?.id !== 'fort_showdown') continue;
      if (pk.kind === 'crown' && this.activeMission?.id === 'fort_showdown') {
        const remaining = this.world.npcs.filter(
          (n) => n.missionId === 'fort_showdown' && n.state !== 'soaked_out'
        ).length;
        if (remaining > 0) continue; // Beat defenders first!
      }

      if (dist(p.x, p.y, pk.x, pk.y) < p.r + pk.r + (p.vehicleId ? 10 : 0)) {
        pk.collected = true;
        if (pk.kind === 'coin') {
          this.cash += pk.value;
          this.score += pk.value * 3;
          this.bestScore = Math.max(this.bestScore, this.score);
          this.saveProgress();
          sound.playCoin();
          this.spawnBurst(pk.x, pk.y, '#FDE047', 6, 80);
          this.addFloatingText(pk.x, pk.y - 20, `+$${pk.value}`, '#4ADE80', 1);
          pk.respawnTimer = 45;
        } else if (pk.kind === 'water') {
          p.ammo.watergun = p.maxAmmo.watergun;
          sound.playRefill();
          this.addFloatingText(pk.x, pk.y - 20, 'Water Full!', '#38BDF8', 0.95);
          pk.respawnTimer = 18;
        } else if (pk.kind === 'darts') {
          p.ammo.nerf = p.maxAmmo.nerf;
          sound.playRefill();
          this.addFloatingText(pk.x, pk.y - 20, 'Nerf Darts!', '#FB923C', 0.95);
          pk.respawnTimer = 18;
        } else if (pk.kind === 'acorns') {
          p.ammo.slingshot = p.maxAmmo.slingshot;
          sound.playRefill();
          this.addFloatingText(pk.x, pk.y - 20, 'Acorns Full!', '#FACC15', 0.95);
          pk.respawnTimer = 18;
        } else if (pk.kind === 'juice') {
          p.hp = Math.min(p.maxHp, p.hp + pk.value);
          sound.playCoin();
          this.spawnBurst(pk.x, pk.y, '#4ADE80', 8, 90);
          this.addFloatingText(pk.x, pk.y - 20, `+${pk.value} Energy`, '#4ADE80', 1);
          pk.respawnTimer = 25;
        } else if (pk.kind === 'cooler' && this.activeMission?.id === 'scoop_heist') {
          sound.playCoin();
          this.spawnConfetti(pk.x, pk.y, 12);
          this.activeMission.progress += 1;
          p.carryingCooler = true;
          this.addFloatingText(pk.x, pk.y - 26, `COOLER ${this.activeMission.progress}/3!`, '#10B981', 1.2);
          if (this.activeMission.progress >= 3) {
            this.activeMission.phase = 1;
            this.showToast('All 3 Coolers Grabbed!', 'Race back to the Ice Cream Truck for cash!', undefined, 'info', 3.5);
          }
        } else if (pk.kind === 'crown' && this.activeMission?.id === 'fort_showdown') {
          this.completeMission('fort_showdown');
        }
      }
    }
  }

  private updateSprinklers(dt: number): void {
    for (const s of this.world.sprinklers) {
      s.angle += dt * 3.8;
      if (Math.random() < 0.55) {
        const arm = Math.random() > 0.5 ? 0 : Math.PI;
        const a = s.angle + arm;
        this.spawnParticle({
          x: s.x,
          y: s.y,
          vx: Math.cos(a) * (150 + Math.random() * 50),
          vy: Math.sin(a) * (150 + Math.random() * 50),
          r: 2.5 + Math.random() * 2,
          color: '#7DD3FC',
          life: 0.45,
          kind: 'drop',
        });
      }
    }
  }

  private updateTrouble(dt: number): void {
    if (this.troubleDecayDelay > 0) {
      this.troubleDecayDelay -= dt;
    } else if (this.troubleValue > 0) {
      this.troubleValue = Math.max(0, this.troubleValue - dt * 0.22);
    }

    // Periodically spawn extra hall monitor chaser at high trouble
    const lvl = Math.floor(this.troubleValue);
    if (lvl >= 2) {
      this.troubleSpawnTimer -= dt;
      if (this.troubleSpawnTimer <= 0) {
        this.troubleSpawnTimer = Math.max(5.5, 11 - lvl * 1.4);
        const activeMonitors = this.world.npcs.filter(
          (n) => (n.role === 'monitor' || n.role === 'parent') && n.state !== 'soaked_out'
        ).length;
        if (activeMonitors < lvl + 1) {
          const ang = Math.random() * Math.PI * 2;
          const sx = clamp(this.player.x + Math.cos(ang) * 520, 80, WORLD_SIZE - 80);
          const sy = clamp(this.player.y + Math.sin(ang) * 520, 80, WORLD_SIZE - 80);
          this.world.npcs.push({
            id: `patrol_${Date.now()}_${Math.random()}`,
            role: lvl >= 3 ? 'parent' : 'monitor',
            x: sx,
            y: sy,
            vx: 0,
            vy: 0,
            homeX: sx,
            homeY: sy,
            angle: 0,
            r: lvl >= 3 ? 18 : 15,
            hp: 75,
            maxHp: 75,
            color: lvl >= 3 ? '#6D28D9' : '#F59E0B',
            hairColor: '#3B2F2F',
            hatColor: '#1E293B',
            weapon: 'watergun',
            speed: 162 + lvl * 8,
            state: 'chase',
            stateTimer: 3,
            patrolTarget: { x: sx, y: sy },
            fireCooldown: 0.9,
            windupTimer: 0,
            windupDuration: 0.45,
            aimAngle: 0,
            hitFlash: 0,
            soakedLevel: 0,
            walkCycle: 0,
            respawnTimer: 0,
            alertIconTimer: 1.5,
          });
          sound.playWhistle();
        }
      }
    }
  }

  private addTrouble(amount: number, _reason: string): void {
    const prevLvl = Math.floor(this.troubleValue);
    this.troubleValue = Math.min(5, this.troubleValue + amount);
    this.troubleDecayDelay = 6.5;
    if (Math.floor(this.troubleValue) > prevLvl) {
      sound.playWhistle();
      this.addFloatingText(this.player.x, this.player.y - 42, `TROUBLE ★${Math.floor(this.troubleValue)}`, '#FBBF24', 1.15);
    }
  }

  private updateMissions(dt: number): void {
    const p = this.player;

    // Starting a mission by stepping/riding into its glowing start ring!
    if (!this.activeMission) {
      for (const m of this.world.missions) {
        if (this.completedMissions.has(m.id)) continue;
        if (dist(p.x, p.y, m.startX, m.startY) < 48) {
          this.startMission(m);
          break;
        }
      }
      return;
    }

    const am = this.activeMission;
    if (am.timeLimit > 0) {
      am.timer -= dt;
      if (am.timer <= 0) {
        const def = this.world.missions.find((m) => m.id === am.id);
        this.showToast('Time Up!', `${def?.title ?? 'Mission'} expired. Head back to the ring to retry.`, undefined, 'warn', 3.5);
        this.activeMission = null;
        p.carryingCooler = false;
        return;
      }
    }

    // Check mission-specific completion logic
    if (am.id === 'paper_route') {
      for (const prop of this.world.props) {
        if (prop.missionId === 'paper_route' && !prop.delivered && dist(p.x, p.y, prop.x, prop.y) < 62) {
          this.deliverPaper(prop);
        }
      }
    } else if (am.id === 'scoop_heist' && am.phase === 1) {
      const def = this.world.missions.find((m) => m.id === 'scoop_heist')!;
      if (dist(p.x, p.y, def.startX, def.startY) < 76) {
        this.completeMission('scoop_heist');
      }
    } else if (am.id === 'soccer_sprint' || am.id === 'library_delivery') {
      for (const cp of am.checkpoints) {
        if (!cp.done && dist(p.x, p.y, cp.x, cp.y) < cp.r + 24) {
          cp.done = true;
          am.progress += 1;
          sound.playCoin();
          this.spawnConfetti(cp.x, cp.y, 12);
          this.addFloatingText(
            cp.x,
            cp.y - 26,
            am.id === 'soccer_sprint' ? `CONE ${am.progress}/${am.target}!` : `DROP ${am.progress}/${am.target}!`,
            '#4ADE80',
            1.15
          );
          if (am.progress >= am.target) {
            this.completeMission(am.id);
          }
          break;
        }
      }
    }
  }

  private startMission(m: MissionDef): void {
    sound.playMissionStart();
    let target = 1;
    const checkpoints: MissionCheckpoint[] = [];

    if (m.id === 'paper_route') {
      target = 5;
      for (const prop of this.world.props) {
        if (prop.missionId === 'paper_route') {
          prop.delivered = false;
          checkpoints.push({ id: prop.id, x: prop.x, y: prop.y, r: 40, done: false });
        }
      }
    } else if (m.id === 'park_splash') {
      target = 5;
      for (const npc of this.world.npcs) {
        if (npc.missionId === 'park_splash') {
          npc.state = 'patrol';
          npc.hp = npc.maxHp;
          npc.soakedLevel = 0;
          npc.x = npc.homeX;
          npc.y = npc.homeY;
        }
      }
    } else if (m.id === 'skate_tricks') {
      target = 4;
      for (const f of this.world.features) {
        if (f.kind === 'ramp') {
          checkpoints.push({
            id: `ramp_${f.x}_${f.y}`,
            x: f.x + f.w / 2,
            y: f.y + f.h / 2,
            r: 85,
            done: false,
          });
        }
      }
    } else if (m.id === 'slingshot_jam') {
      target = 6;
      for (const prop of this.world.props) {
        if (prop.missionId === 'slingshot_jam') {
          prop.knocked = false;
          prop.delivered = false;
          prop.broken = false;
        }
      }
    } else if (m.id === 'scoop_heist') {
      target = 3;
      this.player.carryingCooler = false;
      for (const pk of this.world.pickups) {
        if (pk.kind === 'cooler') pk.collected = false;
      }
    } else if (m.id === 'fort_showdown') {
      target = 7; // 6 defenders + crown
      for (const npc of this.world.npcs) {
        if (npc.missionId === 'fort_showdown') {
          npc.state = 'patrol';
          npc.hp = npc.maxHp;
          npc.soakedLevel = 0;
          npc.x = npc.homeX;
          npc.y = npc.homeY;
        }
      }
      for (const pk of this.world.pickups) {
        if (pk.kind === 'crown') pk.collected = false;
      }
    } else if (m.id === 'soccer_sprint') {
      target = 5;
      const ss = blockOrigin(3, 1);
      const pts: Array<[number, number]> = [
        [ss.x + 220, ss.y + 240],
        [ss.x + 700, ss.y + 240],
        [ss.x + 700, ss.y + 700],
        [ss.x + 220, ss.y + 700],
        [ss.x + 460, ss.y + 460],
      ];
      pts.forEach(([cx, cy], idx) => {
        checkpoints.push({ id: `soc_${idx}`, x: cx, y: cy, r: 44, done: false });
      });
    } else if (m.id === 'library_delivery') {
      target = 5;
      const lb = blockOrigin(0, 3);
      const wt = blockOrigin(1, 3);
      const ml = blockOrigin(1, 2);
      const hb = blockOrigin(1, 1);
      const pts: Array<[number, number]> = [
        [lb.x + 720, lb.y + 300],
        [wt.x + 460, wt.y + 300],
        [ml.x + 460, ml.y + 620],
        [ml.x + 460, ml.y + 240],
        [hb.x + 460, hb.y + 650],
      ];
      pts.forEach(([cx, cy], idx) => {
        checkpoints.push({ id: `lib_${idx}`, x: cx, y: cy, r: 52, done: false });
      });
    } else if (m.id === 'drivein_cleanup') {
      target = 5;
      for (const npc of this.world.npcs) {
        if (npc.missionId === 'drivein_cleanup') {
          npc.state = 'patrol';
          npc.hp = npc.maxHp;
          npc.soakedLevel = 0;
          npc.x = npc.homeX;
          npc.y = npc.homeY;
        }
      }
    } else if (m.id === 'creek_watch') {
      target = 6;
      for (const npc of this.world.npcs) {
        if (npc.missionId === 'creek_watch') {
          npc.state = 'patrol';
          npc.hp = npc.maxHp;
          npc.soakedLevel = 0;
          npc.x = npc.homeX;
          npc.y = npc.homeY;
        }
      }
    }

    this.activeMission = {
      id: m.id,
      progress: 0,
      target,
      timer: m.timeLimit,
      timeLimit: m.timeLimit,
      phase: 0,
      checkpoints,
    };

    if (m.recommendedWeapon) {
      this.player.weapon = m.recommendedWeapon;
    }

    this.spawnRing(m.startX, m.startY, m.color, 95);
    this.showToast(`Mission: ${m.title}`, m.shortGoal, `Reward: $${m.rewardCash}`, 'info', 4);
    this.emitHud();
  }

  private deliverPaper(prop: Prop): void {
    if (!this.activeMission || this.activeMission.id !== 'paper_route' || prop.delivered) return;
    prop.delivered = true;
    const cp = this.activeMission.checkpoints.find((c) => c.id === prop.id);
    if (cp) cp.done = true;
    this.activeMission.progress += 1;
    sound.playCoin();
    this.spawnConfetti(prop.x, prop.y, 10);
    this.addFloatingText(prop.x, prop.y - 26, `DELIVERED! ${this.activeMission.progress}/5`, '#FDE047', 1.15);
    if (this.activeMission.progress >= this.activeMission.target) {
      this.completeMission('paper_route');
    }
  }

  private checkSkateRampMission(rx: number, ry: number): void {
    if (!this.activeMission || this.activeMission.id !== 'skate_tricks') return;
    for (const cp of this.activeMission.checkpoints) {
      if (!cp.done && dist(rx, ry, cp.x, cp.y) < 30) {
        cp.done = true;
        this.activeMission.progress += 1;
        sound.playCoin();
        this.addFloatingText(rx, ry - 48, `RAMP ${this.activeMission.progress}/4!`, '#C084FC', 1.25);
        if (this.activeMission.progress >= this.activeMission.target) {
          this.completeMission('skate_tricks');
        }
        break;
      }
    }
  }

  private markCanHit(prop: Prop): void {
    if (!this.activeMission || this.activeMission.id !== 'slingshot_jam' || prop.delivered) return;
    prop.delivered = true;
    this.activeMission.progress += 1;
    this.addFloatingText(prop.x, prop.y - 24, `CAN ${this.activeMission.progress}/6!`, '#FB7185', 1.15);
    sound.playCoin();
    if (this.activeMission.progress >= this.activeMission.target) {
      this.completeMission('slingshot_jam');
    }
  }

  private onNpcDefeatedForMission(npc: Npc): void {
    if (!this.activeMission || !npc.missionId) return;
    if (npc.missionId === 'park_splash' && this.activeMission.id === 'park_splash') {
      this.activeMission.progress += 1;
      if (this.activeMission.progress >= this.activeMission.target) {
        this.completeMission('park_splash');
      }
    } else if (npc.missionId === 'fort_showdown' && this.activeMission.id === 'fort_showdown') {
      this.activeMission.progress = Math.min(6, this.activeMission.progress + 1);
      if (this.activeMission.progress === 6) {
        this.showToast('Defenders Beaten!', 'Grab the Golden Crown inside Cardboard Fort HQ!', undefined, 'info', 3.5);
      }
    } else if (npc.missionId === 'drivein_cleanup' && this.activeMission.id === 'drivein_cleanup') {
      this.activeMission.progress += 1;
      if (this.activeMission.progress >= this.activeMission.target) {
        this.completeMission('drivein_cleanup');
      }
    } else if (npc.missionId === 'creek_watch' && this.activeMission.id === 'creek_watch') {
      this.activeMission.progress += 1;
      if (this.activeMission.progress >= this.activeMission.target) {
        this.completeMission('creek_watch');
      }
    }
  }

  private completeMission(id: MissionId): void {
    const def = this.world.missions.find((m) => m.id === id);
    if (!def) return;
    this.completedMissions.add(id);
    this.activeMission = null;
    this.player.carryingCooler = false;
    this.cash += def.rewardCash;
    this.score += def.rewardScore;
    this.bestScore = Math.max(this.bestScore, this.score);
    this.player.hp = this.player.maxHp;
    this.troubleValue = Math.max(0, this.troubleValue - 1.5);
    this.saveProgress();

    sound.playMissionComplete();
    this.shake = Math.max(this.shake, 7);
    this.spawnConfetti(this.player.x, this.player.y, 28);
    this.addFloatingText(this.player.x, this.player.y - 36, `MISSION COMPLETE +$${def.rewardCash}!`, '#4ADE80', 1.35);
    this.showToast(`Passed: ${def.title}`, `Nice work! Head to the next glowing block ring.`, `+$${def.rewardCash} Cash`, 'success', 4.5);

    if (this.completedMissions.size >= this.world.missions.length) {
      this.phase = 'victory';
    }
    this.emitHud();
  }

  private showToast(title: string, subtitle: string, reward: string | undefined, tone: MissionToast['tone'], dur: number): void {
    this.toast = { title, subtitle, reward, tone, timer: dur };
  }

  private updateParticles(dt: number): void {
    for (const pt of this.particles) {
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        continue;
      }
      if (pt.kind === 'ring') {
        pt.r += dt * 150;
        pt.alpha = pt.life / pt.maxLife;
      } else if (pt.kind === 'puddle') {
        pt.alpha = Math.min(0.45, pt.life / pt.maxLife);
      } else {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= Math.exp(-3.5 * dt);
        pt.vy *= Math.exp(-3.5 * dt);
        pt.angle += pt.spin * dt;
        pt.alpha = pt.life / pt.maxLife;
      }
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (const ft of this.floatingTexts) {
      if (!ft.active) continue;
      ft.life -= dt;
      if (ft.life <= 0) {
        ft.active = false;
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= Math.exp(-2.2 * dt);
    }
  }

  private updateBirds(dt: number): void {
    for (const b of this.birds) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.phase += dt * 7;
      if (b.x > WORLD_SIZE + 80) b.x = -80;
      if (b.y > WORLD_SIZE + 80) b.y = -80;
      if (b.y < -80) b.y = WORLD_SIZE + 80;
    }
  }

  private updateCamera(dt: number): void {
    const p = this.player;
    const speed = Math.hypot(p.vx, p.vy);
    let lookX = 0;
    let lookY = 0;
    if (this.pointerActive) {
      lookX = ((this.mouseX - this.width / 2) / this.width) * 110;
      lookY = ((this.mouseY - this.height / 2) / this.height) * 80;
    }
    const targetX = p.x + p.vx * 0.14 + lookX;
    const targetY = p.y + p.vy * 0.14 + lookY;
    this.camX = lerp(this.camX, targetX, Math.min(1, dt * 8));
    this.camY = lerp(this.camY, targetY, Math.min(1, dt * 8));

    // Dynamic zoom out when blasting fast on bikes/skateboards!
    const targetZoom = clamp(1.02 - (speed / 650) * 0.18 - p.airZ * 0.0012, 0.78, 1.02);
    this.camZoom = lerp(this.camZoom, targetZoom, Math.min(1, dt * 4));

    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 24);
    }
  }

  private spawnParticle(opts: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    color: string;
    life: number;
    kind: Particle['kind'];
    spin?: number;
  }): void {
    const slot = this.particles.find((pt) => !pt.active);
    if (!slot) return;
    slot.active = true;
    slot.x = opts.x;
    slot.y = opts.y;
    slot.vx = opts.vx;
    slot.vy = opts.vy;
    slot.r = opts.r;
    slot.color = opts.color;
    slot.alpha = 1;
    slot.life = opts.life;
    slot.maxLife = opts.life;
    slot.kind = opts.kind;
    slot.angle = Math.random() * Math.PI * 2;
    slot.spin = opts.spin ?? 0;
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.75);
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 2.5 + Math.random() * 3.5,
        color,
        life: 0.25 + Math.random() * 0.25,
        kind: 'circle',
      });
    }
  }

  private spawnRing(x: number, y: number, color: string, initialR: number): void {
    this.spawnParticle({
      x,
      y,
      vx: 0,
      vy: 0,
      r: initialR * 0.35,
      color,
      life: 0.36,
      kind: 'ring',
    });
  }

  private spawnConfetti(x: number, y: number, count: number): void {
    const colors = ['#FDE047', '#4ADE80', '#38BDF8', '#FB7185', '#C084FC', '#FB923C'];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 140;
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 4 + Math.random() * 3,
        color: colors[i % colors.length],
        life: 0.65 + Math.random() * 0.4,
        kind: 'confetti',
        spin: (Math.random() - 0.5) * 14,
      });
    }
  }

  private addFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    const slot = this.floatingTexts.find((f) => !f.active);
    if (!slot) return;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vy = -52;
    slot.text = text;
    slot.color = color;
    slot.scale = scale;
    slot.life = 1.05;
    slot.maxLife = 1.05;
  }

  // =========================================================================
  // RENDERING (True 3D Three.js + Crisp 2D Corner Radar Overlay)
  // =========================================================================
  private render(dt = 0.016): void {
    this.renderer3d.render({
      phase: this.phase,
      elapsed: this.elapsed,
      dt,
      player: this.player,
      world: this.world,
      projectiles: this.projectiles,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      activeMission: this.activeMission,
      completedMissions: this.completedMissions,
      cameraView: this.cameraView,
      streetYaw: this.streetYaw,
      isNight: this.isNight,
      dayProgress: this.dayProgress,
      shake: this.shake,
      lockedTarget: this.lockedTarget,
      guideTarget: this.getGuideTarget(),
      hasUpgradeAvailable: this.getNextUpgrade() !== null,
      appearance: this.appearance,
      previewCharacter: this.previewCharacter,
    });

    if (this.radarCanvas && (this.phase === 'playing' || this.phase === 'paused')) {
      const rCtx = this.radarCanvas.getContext('2d');
      if (rCtx) {
        const w = this.radarCanvas.width;
        const h = this.radarCanvas.height;
        rCtx.clearRect(0, 0, w, h);
        this.renderRadarBody(rCtx, w, h);
      }
    }
  }

  private getGuideTarget(): { x: number; y: number; color: string } | null {
    const p = this.player;
    const am = this.activeMission;
    if (am) {
      if (am.checkpoints.length > 0) {
        const next = am.checkpoints.find((c) => !c.done);
        if (next) return { x: next.x, y: next.y, color: '#FACC15' };
      }
      if (am.id === 'scoop_heist') {
        if (am.phase === 1) {
          const def = this.world.missions.find((m) => m.id === 'scoop_heist');
          if (def) return { x: def.startX, y: def.startY, color: '#10B981' };
        }
        const cooler = this.world.pickups.find((pk) => pk.kind === 'cooler' && !pk.collected);
        if (cooler) return { x: cooler.x, y: cooler.y, color: '#38BDF8' };
      }
      if (am.id === 'slingshot_jam') {
        const can = this.world.props.find((pr) => pr.missionId === 'slingshot_jam' && !pr.delivered && !pr.broken);
        if (can) return { x: can.x, y: can.y, color: '#E11D48' };
      }
      const npc = this.world.npcs.find((n) => n.missionId === am.id && n.state !== 'soaked_out');
      if (npc) return { x: npc.x, y: npc.y, color: '#F43F5E' };
      if (am.id === 'fort_showdown') {
        const crown = this.world.pickups.find((pk) => pk.kind === 'crown' && !pk.collected);
        if (crown) return { x: crown.x, y: crown.y, color: '#FACC15' };
      }
      return null;
    }

    if (this.trackedMissionId && !this.completedMissions.has(this.trackedMissionId)) {
      const m = this.world.missions.find((ms) => ms.id === this.trackedMissionId);
      if (m) return { x: m.startX, y: m.startY, color: m.color };
    }

    // Closest uncompleted mission start beacon
    let best: MissionDef | null = null;
    let bestD = Infinity;
    for (const m of this.world.missions) {
      if (this.completedMissions.has(m.id)) continue;
      const d = dist(p.x, p.y, m.startX, m.startY);
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
    return best ? { x: best.startX, y: best.startY, color: best.color } : null;
  }

  private renderRadarBody(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const scale = w / WORLD_SIZE;
    ctx.save();
    ctx.fillStyle = '#3B424D';
    ctx.fillRect(0, 0, w, h);

    for (const b of this.world.blocks) {
      ctx.fillStyle = b.lawnColor;
      ctx.fillRect(b.x * scale, b.y * scale, b.w * scale, b.h * scale);
    }
    ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
    for (const b of this.world.buildings) {
      ctx.fillRect(b.x * scale, b.y * scale, Math.max(2, b.w * scale), Math.max(2, b.h * scale));
    }
    for (const m of this.world.missions) {
      if (this.completedMissions.has(m.id)) continue;
      if (this.activeMission && this.activeMission.id !== m.id) continue;
      ctx.fillStyle = '#FBBF24';
      ctx.beginPath();
      ctx.arc(m.startX * scale, m.startY * scale, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.activeMission) {
      for (const cp of this.activeMission.checkpoints) {
        if (cp.done) continue;
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.arc(cp.x * scale, cp.y * scale, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (this.getNextUpgrade()) {
      ctx.fillStyle = '#4ADE80';
      ctx.fillRect(this.world.shopStation.x * scale - 3, this.world.shopStation.y * scale - 3, 6, 6);
    }
    for (const npc of this.world.npcs) {
      if (npc.state === 'soaked_out' || npc.role === 'civilian') continue;
      ctx.fillStyle = npc.role === 'zombie' ? '#A3E635' : '#F43F5E';
      ctx.fillRect(npc.x * scale - 1.6, npc.y * scale - 1.6, 3.2, 3.2);
    }

    // Player arrow
    const px = this.player.x * scale;
    const py = this.player.y * scale;
    ctx.translate(px, py);
    ctx.rotate(this.cameraView === 'street' ? this.streetYaw : this.player.angle);
    ctx.fillStyle = '#FFFDF5';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(6.5, 0);
    ctx.lineTo(-4.5, -4);
    ctx.lineTo(-2.5, 0);
    ctx.lineTo(-4.5, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private renderLegacy2D(): void {
    const ctx = null as unknown as CanvasRenderingContext2D;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Warm base lawn/asphalt background outside world edges
    ctx.fillStyle = '#53863B';
    ctx.fillRect(0, 0, this.width, this.height);

    const shakeX = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 2 : 0;
    const shakeY = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 2 : 0;

    ctx.save();
    ctx.translate(this.width / 2 + shakeX, this.height / 2 + shakeY);
    ctx.rotate(this.viewRot);
    ctx.scale(this.camZoom, this.camZoom * this.viewScaleY);
    ctx.translate(-this.camX, -this.camY);

    const viewHalfW = this.width / (2 * this.camZoom) + 280;
    const viewHalfH = this.height / (2 * this.camZoom * this.viewScaleY) + 280;
    const minX = this.camX - viewHalfW;
    const maxX = this.camX + viewHalfW;
    const minY = this.camY - viewHalfH;
    const maxY = this.camY + viewHalfH;

    // 1. Roads & intersections
    this.renderRoads(ctx);

    // 2. Blocks (sidewalks + mowed grass stripes + block labels painted subtly)
    this.renderBlocks(ctx, minX, maxX, minY, maxY);

    // 3. Ground features (pools, ponds, skatebowl, ramps, courts, hopscotch, gardens)
    this.renderFeatures(ctx, minX, maxX, minY, maxY);

    // 4. Puddles under everything dynamic
    for (const pt of this.particles) {
      if (!pt.active || pt.kind !== 'puddle') continue;
      ctx.globalAlpha = pt.alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 5. Safe zones, Corner Market Upgrade stand, Mission start rings & checkpoints
    this.renderZonesAndBeacons(ctx);

    // 6. Parked / free vehicles
    for (const v of this.world.vehicles) {
      if (v.riderId === 'player') continue;
      if (v.x < minX || v.x > maxX || v.y < minY || v.y > maxY) continue;
      this.renderVehicle(ctx, v);
    }

    // 7. Props (mailboxes, cones, cans, crates, trashcans)
    this.renderProps(ctx, minX, maxX, minY, maxY);

    // 8. Pickups (coins, juice, ammo, coolers, crown)
    this.renderPickups(ctx, minX, maxX, minY, maxY);

    // 9. NPCs
    for (const npc of this.world.npcs) {
      if (npc.state === 'soaked_out') continue;
      if (npc.x < minX || npc.x > maxX || npc.y < minY || npc.y > maxY) continue;
      this.renderNpc(ctx, npc);
    }

    // 9b. Crisp auto-aim lock-on reticle around closest enemy/target
    if (this.phase === 'playing' && this.lockedTarget && !this.touchAimActive) {
      const lt = this.lockedTarget;
      const rr = lt.r + 10 + Math.sin(this.elapsed * 9) * 2;
      ctx.save();
      ctx.translate(lt.x, lt.y);
      ctx.rotate(this.elapsed * 1.8);
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const a0 = i * (Math.PI / 2) + 0.25;
        ctx.beginPath();
        ctx.arc(0, 0, rr, a0, a0 + Math.PI / 2 - 0.5);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 10. Player (+ ridden vehicle)
    if (this.phase !== 'title') {
      this.renderPlayer(ctx);
    }

    // 11. Projectiles
    this.renderProjectiles(ctx);

    // 12. Buildings (with crisp angled sunlit shadows & pitched roofs!)
    this.renderBuildings(ctx, minX, maxX, minY, maxY);

    // 13. Sprinklers
    for (const s of this.world.sprinklers) {
      if (s.x < minX - 100 || s.x > maxX + 100 || s.y < minY - 100 || s.y > maxY + 100) continue;
      this.renderSprinkler(ctx, s);
    }

    // 14. Trees (swaying leafy canopy shadows + layered canopies!)
    this.renderTrees(ctx, minX, maxX, minY, maxY);

    // 15. Active particles (drops, sparks, confetti, rings)
    this.renderParticles(ctx);

    // 16. Ambient birds overhead
    this.renderBirds(ctx);

    // 17. Floating comic popups
    this.renderFloatingTexts(ctx);

    ctx.restore();

    // Night / Sunset atmospheric tint + glowing intersection streetlamps!
    if (this.dayProgress >= 0.54) {
      let nightAlpha = 0;
      if (this.dayProgress < 0.62) {
        // Warm golden sunset transition
        const t = (this.dayProgress - 0.54) / 0.08;
        ctx.fillStyle = `rgba(249, 115, 22, ${t * 0.18})`;
        ctx.fillRect(0, 0, this.width, this.height);
        nightAlpha = t * 0.35;
      } else if (this.dayProgress <= 0.94) {
        nightAlpha = 0.44;
      } else {
        const t = 1 - (this.dayProgress - 0.94) / 0.06;
        nightAlpha = t * 0.44;
      }
      if (nightAlpha > 0.01) {
        ctx.fillStyle = `rgba(10, 18, 42, ${nightAlpha})`;
        ctx.fillRect(0, 0, this.width, this.height);

        // Warm golden streetlamp glows at every visible intersection!
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (const rx of ROAD_CENTERS) {
          for (const ry of ROAD_CENTERS) {
            const sp = this.worldToScreen(rx, ry);
            if (sp.x < -160 || sp.x > this.width + 160 || sp.y < -160 || sp.y > this.height + 160) continue;
            const lg = ctx.createRadialGradient(sp.x, sp.y, 6, sp.x, sp.y, 130);
            lg.addColorStop(0, `rgba(253, 224, 71, ${nightAlpha * 0.85})`);
            lg.addColorStop(1, 'rgba(253, 224, 71, 0)');
            ctx.fillStyle = lg;
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, 130, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }

    // Subtle golden-hour sunlit vignette along edges
    const grad = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.45,
      Math.min(this.width, this.height) * 0.32,
      this.width * 0.5,
      this.height * 0.5,
      Math.max(this.width, this.height) * 0.78
    );
    grad.addColorStop(0, 'rgba(255, 244, 214, 0.04)');
    grad.addColorStop(1, 'rgba(28, 36, 22, 0.2)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Screen-edge directional waypoint arrow & GTA-style Neighborhood Radar Mini-Map during active play
    if (this.phase === 'playing' || this.phase === 'paused') {
      this.renderWaypointArrow(ctx);
      this.renderMinimap(ctx);
    }

    ctx.restore();
  }

  private renderRoads(ctx: CanvasRenderingContext2D): void {
    // Full asphalt base
    if (this.asphaltNoise) {
      const pat = ctx.createPattern(this.asphaltNoise, 'repeat');
      ctx.fillStyle = pat ?? '#4B525C';
    } else {
      ctx.fillStyle = '#4B525C';
    }
    ctx.fillRect(0, 0, WORLD_SIZE, WORLD_SIZE);

    // Yellow dashed centerlines & white crosswalks
    ctx.strokeStyle = '#F2C94C';
    ctx.lineWidth = 4;
    ctx.setLineDash([28, 26]);
    for (const rc of ROAD_CENTERS) {
      // Vertical avenue
      ctx.beginPath();
      ctx.moveTo(rc, 0);
      ctx.lineTo(rc, WORLD_SIZE);
      ctx.stroke();
      // Horizontal street
      ctx.beginPath();
      ctx.moveTo(0, rc);
      ctx.lineTo(WORLD_SIZE, rc);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Clean crisp intersections with crosswalks
    for (const rx of ROAD_CENTERS) {
      for (const ry of ROAD_CENTERS) {
        ctx.fillStyle = '#464D57';
        ctx.fillRect(rx - ROAD_W / 2, ry - ROAD_W / 2, ROAD_W, ROAD_W);
        // Crosswalk stripes on all 4 sides
        ctx.fillStyle = 'rgba(248, 245, 236, 0.72)';
        const stripeCount = 5;
        const gap = ROAD_W / (stripeCount + 1);
        for (let i = 1; i <= stripeCount; i++) {
          const off = -ROAD_W / 2 + i * gap - 6;
          // North & South
          ctx.fillRect(rx + off, ry - ROAD_W / 2 - 22, 12, 20);
          ctx.fillRect(rx + off, ry + ROAD_W / 2 + 2, 12, 20);
          // West & East
          ctx.fillRect(rx - ROAD_W / 2 - 22, ry + off, 20, 12);
          ctx.fillRect(rx + ROAD_W / 2 + 2, ry + off, 20, 12);
        }
      }
    }

    // Road curb shadows around outer perimeter
    ctx.strokeStyle = '#333942';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, WORLD_SIZE - 10, WORLD_SIZE - 10);

    // Subtle painted street lettering near Adams Block Home
    ctx.save();
    ctx.fillStyle = 'rgba(248, 245, 236, 0.34)';
    ctx.font = '800 22px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ADAMS BLOCK', 1716, ROAD_CENTERS[2] - 28);
    ctx.restore();
  }

  private renderBlocks(ctx: CanvasRenderingContext2D, minX: number, maxX: number, minY: number, maxY: number): void {
    for (const b of this.world.blocks) {
      if (b.x + b.w < minX || b.x > maxX || b.y + b.h < minY || b.y > maxY) continue;

      // Curb shadow
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(b.x + 5, b.y + 5, b.w, b.h);

      // Creamy concrete sidewalk
      ctx.fillStyle = '#E0DACB';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = '#B8B09E';
      ctx.lineWidth = 3;
      ctx.strokeRect(b.x, b.y, b.w, b.h);

      // Sidewalk expansion joints
      ctx.strokeStyle = 'rgba(130, 122, 106, 0.25)';
      ctx.lineWidth = 1.5;
      for (let i = 48; i < b.w; i += 48) {
        ctx.beginPath();
        ctx.moveTo(b.x + i, b.y);
        ctx.lineTo(b.x + i, b.y + SIDEWALK_W);
        ctx.moveTo(b.x + i, b.y + b.h - SIDEWALK_W);
        ctx.lineTo(b.x + i, b.y + b.h);
        ctx.stroke();
      }
      for (let j = 48; j < b.h; j += 48) {
        ctx.beginPath();
        ctx.moveTo(b.x, b.y + j);
        ctx.lineTo(b.x + SIDEWALK_W, b.y + j);
        ctx.moveTo(b.x + b.w - SIDEWALK_W, b.y + j);
        ctx.lineTo(b.x + b.w, b.y + j);
        ctx.stroke();
      }

      // Inner lawn with classic mowed stripes
      const ix = b.x + SIDEWALK_W;
      const iy = b.y + SIDEWALK_W;
      const iw = b.w - SIDEWALK_W * 2;
      const ih = b.h - SIDEWALK_W * 2;
      ctx.fillStyle = b.lawnColor;
      ctx.fillRect(ix, iy, iw, ih);

      ctx.fillStyle = b.stripeColor;
      const stripeW = 53;
      for (let sx = 0; sx < iw; sx += stripeW * 2) {
        ctx.fillRect(ix + sx, iy, Math.min(stripeW, iw - sx), ih);
      }

      ctx.strokeStyle = 'rgba(65, 95, 42, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(ix, iy, iw, ih);
    }
  }

  private renderFeatures(ctx: CanvasRenderingContext2D, minX: number, maxX: number, minY: number, maxY: number): void {
    for (const f of this.world.features) {
      if (f.x + f.w < minX || f.x > maxX || f.y + f.h < minY || f.y > maxY) continue;

      if (f.kind === 'plaza' || f.kind === 'driveway' || f.kind === 'patio') {
        ctx.fillStyle = f.kind === 'driveway' ? '#D6CFC2' : f.kind === 'patio' ? '#DDD1BE' : '#D5D0C5';
        ctx.fillRect(f.x, f.y, f.w, f.h);
        ctx.strokeStyle = '#AEA79A';
        ctx.lineWidth = 2;
        ctx.strokeRect(f.x, f.y, f.w, f.h);
      } else if (f.kind === 'gravel') {
        ctx.fillStyle = '#C9BA9B';
        ctx.fillRect(f.x, f.y, f.w, f.h);
        ctx.strokeStyle = '#A89879';
        ctx.lineWidth = 2;
        ctx.strokeRect(f.x, f.y, f.w, f.h);
      } else if (f.kind === 'sand') {
        ctx.fillStyle = f.color ?? '#E2C58E';
        ctx.fillRect(f.x, f.y, f.w, f.h);
        ctx.strokeStyle = '#B89862';
        ctx.lineWidth = 4;
        ctx.strokeRect(f.x, f.y, f.w, f.h);
      } else if (f.kind === 'pool') {
        ctx.fillStyle = '#EAE4D7';
        ctx.fillRect(f.x - 8, f.y - 8, f.w + 16, f.h + 16);
        ctx.fillStyle = '#1EBBD7';
        ctx.fillRect(f.x, f.y, f.w, f.h);
        // Animated water shimmer ripples
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 2;
        const t = this.elapsed * 2;
        for (let r = 0; r < 3; r++) {
          const rx = f.x + f.w * (0.25 + r * 0.25);
          const ry = f.y + f.h * 0.5 + Math.sin(t + r * 2) * 14;
          ctx.beginPath();
          ctx.ellipse(rx, ry, 20 + Math.sin(t + r) * 5, 8, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.strokeStyle = '#0E7490';
        ctx.lineWidth = 3;
        ctx.strokeRect(f.x, f.y, f.w, f.h);
      } else if (f.kind === 'pond') {
        ctx.fillStyle = '#2B7A8B';
        ctx.beginPath();
        ctx.roundRect(f.x, f.y, f.w, f.h, 70);
        ctx.fill();
        ctx.strokeStyle = '#A8946D';
        ctx.lineWidth = 8;
        ctx.stroke();
        // Lily pads
        const pads = [
          [f.x + 70, f.y + 80],
          [f.x + 210, f.y + 150],
          [f.x + 120, f.y + 190],
        ];
        for (const [lx, ly] of pads) {
          ctx.fillStyle = '#4C9A2A';
          ctx.beginPath();
          ctx.arc(lx, ly, 16, 0.2, Math.PI * 2 - 0.2);
          ctx.lineTo(lx, ly);
          ctx.fill();
        }
        // Bobbing yellow duck!
        const dx = f.x + 145 + Math.sin(this.elapsed * 0.9) * 28;
        const dy = f.y + 100 + Math.cos(this.elapsed * 0.7) * 12;
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(dx, dy, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(dx + 7, dy, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.kind === 'court') {
        ctx.fillStyle = f.color ?? '#3978A8';
        ctx.fillRect(f.x, f.y, f.w, f.h);
        ctx.strokeStyle = '#F8FAFC';
        ctx.lineWidth = 4;
        ctx.strokeRect(f.x + 6, f.y + 6, f.w - 12, f.h - 12);
        ctx.beginPath();
        ctx.arc(f.x + f.w - 80, f.y + f.h / 2, 42, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeRect(f.x + f.w - 90, f.y + f.h / 2 - 42, 84, 84);
        ctx.beginPath();
        ctx.arc(f.x + f.w, f.y + f.h / 2, 95, Math.PI * 0.55, Math.PI * 1.45);
        ctx.stroke();
        // Hoop pole
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(f.x + f.w - 18, f.y + f.h / 2, 10, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.kind === 'skatebowl') {
        ctx.fillStyle = '#8A939E';
        ctx.beginPath();
        ctx.roundRect(f.x, f.y, f.w, f.h, 64);
        ctx.fill();
        ctx.fillStyle = '#A4AEB8';
        ctx.beginPath();
        ctx.roundRect(f.x + 26, f.y + 26, f.w - 52, f.h - 52, 48);
        ctx.fill();
        ctx.fillStyle = '#C2CBD4';
        ctx.beginPath();
        ctx.roundRect(f.x + 56, f.y + 56, f.w - 112, f.h - 112, 32);
        ctx.fill();
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(f.x, f.y, f.w, f.h, 64);
        ctx.stroke();
      } else if (f.kind === 'ramp') {
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(f.x, f.y, f.w, f.h);
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 4;
        ctx.strokeRect(f.x, f.y, f.w, f.h);
        // Animated launch chevrons
        const cx = f.x + f.w / 2;
        const cy = f.y + f.h / 2;
        ctx.save();
        ctx.translate(cx, cy);
        const rot = f.dir === 'e' ? 0 : f.dir === 's' ? Math.PI / 2 : f.dir === 'w' ? Math.PI : -Math.PI / 2;
        ctx.rotate(rot);
        ctx.strokeStyle = '#FFFBEB';
        ctx.lineWidth = 5;
        const shift = ((this.elapsed * 45) % 28) - 14;
        for (const off of [-24, 4]) {
          ctx.beginPath();
          ctx.moveTo(off + shift - 10, -22);
          ctx.lineTo(off + shift + 10, 0);
          ctx.lineTo(off + shift - 10, 22);
          ctx.stroke();
        }
        ctx.restore();
      } else if (f.kind === 'rail') {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(f.x + 3, f.y + 4, f.w, f.h);
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(f.x, f.y, f.w, f.h);
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.strokeRect(f.x, f.y, f.w, f.h);
      } else if (f.kind === 'garden' || f.kind === 'flowerbed') {
        ctx.fillStyle = '#6B4E35';
        ctx.fillRect(f.x, f.y, f.w, f.h);
        ctx.strokeStyle = '#9C734B';
        ctx.lineWidth = 5;
        ctx.strokeRect(f.x, f.y, f.w, f.h);
        const rows = f.kind === 'garden' ? 3 : 2;
        const cols = 6;
        const colors = f.kind === 'garden' ? ['#4D9A2A', '#6AB04C', '#EAB308'] : ['#FB7185', '#FACC15', '#C084FC', '#38BDF8'];
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const px = f.x + 28 + (c * (f.w - 56)) / (cols - 1);
            const py = f.y + 28 + (r * (f.h - 56)) / Math.max(1, rows - 1);
            ctx.fillStyle = colors[(r + c) % colors.length];
            ctx.beginPath();
            ctx.arc(px, py, f.kind === 'garden' ? 11 : 9, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (f.kind === 'hopscotch') {
        const cols = ['#FB7185', '#38BDF8', '#FACC15', '#4ADE80', '#C084FC'];
        for (let i = 0; i < 6; i++) {
          ctx.strokeStyle = cols[i % cols.length];
          ctx.lineWidth = 3.5;
          ctx.strokeRect(f.x + i * 28, f.y + (i % 2 === 0 ? 0 : 18), 26, 26);
        }
      }
    }
  }

  private renderZonesAndBeacons(ctx: CanvasRenderingContext2D): void {
    const pulse = 0.5 + Math.sin(this.elapsed * 4.5) * 0.5;

    // Safe zones
    for (const sz of this.world.safeZones) {
      ctx.save();
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.55)';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(sz.x, sz.y, sz.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(74, 222, 128, 0.08)';
      ctx.fill();
      ctx.restore();
    }

    // Corner Market Upgrade Stand
    const sh = this.world.shopStation;
    const nextUp = this.getNextUpgrade();
    if (nextUp) {
      ctx.save();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.2)';
      ctx.beginPath();
      ctx.arc(sh.x, sh.y, sh.r + pulse * 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#1E293B';
      ctx.font = '800 13px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('UPGRADES $50', sh.x, sh.y + 4);
      ctx.restore();
    }

    // Mission Start Beacons (when no mission active!)
    if (!this.activeMission) {
      for (const m of this.world.missions) {
        if (this.completedMissions.has(m.id)) continue;
        const bob = Math.sin(this.elapsed * 4 + m.startX) * 5;
        ctx.save();
        // Ground chalk ring
        ctx.fillStyle = `${m.color}33`;
        ctx.beginPath();
        ctx.arc(m.startX, m.startY, 44 + pulse * 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = m.color;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(m.startX, m.startY, 42, 0, Math.PI * 2);
        ctx.stroke();

        // Bobbing floating cash medallion
        ctx.fillStyle = m.color;
        ctx.strokeStyle = '#FFFDF8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(m.startX, m.startY - 18 + bob, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 15px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', m.startX, m.startY - 17 + bob);
        ctx.restore();
      }
    } else {
      // Active mission target beacons
      const am = this.activeMission;
      if (am.id === 'paper_route' || am.id === 'skate_tricks') {
        for (const cp of am.checkpoints) {
          if (cp.done) continue;
          ctx.save();
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(cp.x, cp.y, cp.r + pulse * 10, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      } else if (am.id === 'scoop_heist' && am.phase === 1) {
        const def = this.world.missions.find((m) => m.id === 'scoop_heist')!;
        ctx.save();
        ctx.fillStyle = 'rgba(16, 185, 129, 0.28)';
        ctx.beginPath();
        ctx.arc(def.startX, def.startY, 72 + pulse * 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#10B981';
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private renderBuildings(ctx: CanvasRenderingContext2D, minX: number, maxX: number, minY: number, maxY: number): void {
    // Draw buildings back-to-front by southern base edge so extruded 2.5D walls overlap naturally
    const visible = this.world.buildings.filter(
      (b) => b.x + b.w + 40 >= minX && b.x - 20 <= maxX && b.y + b.h + 40 >= minY && b.y - 120 <= maxY
    );
    visible.sort((a, b) => a.y + a.h - (b.y + b.h));

    const wallLift = this.viewWallH / Math.max(0.4, this.viewScaleY);

    for (const b of visible) {
      // Directional sunlit shadow on the ground
      ctx.fillStyle = 'rgba(20, 28, 18, 0.28)';
      ctx.fillRect(b.x + 14 + wallLift * 0.25, b.y + 18, b.w, b.h);

      if (b.kind === 'ice_cream_truck') {
        this.renderIceCreamTruck(ctx, b, wallLift);
        continue;
      }

      const roofY = b.y - wallLift;
      const facadeH = wallLift + 14;

      // Extruded front wall face (visible in Angled and Sideways views!)
      ctx.fillStyle = b.wallColor;
      ctx.fillRect(b.x, b.y + b.h - facadeH, b.w, facadeH);

      // Subtle shaded base foundation band
      if (wallLift > 6) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
        ctx.fillRect(b.x, b.y + b.h - Math.min(8, facadeH * 0.22), b.w, Math.min(8, facadeH * 0.22));
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
        ctx.lineWidth = 2;
        ctx.strokeRect(b.x, b.y + b.h - facadeH, b.w, facadeH);

        // Facade architectural details (doors, windows, glass storefronts, cardboard tape!)
        const fy = b.y + b.h - facadeH;
        if (b.kind === 'house' || b.kind === 'treehouse' || b.kind === 'shed') {
          // Clapboard siding lines
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
          ctx.lineWidth = 1.5;
          for (let ly = fy + 10; ly < b.y + b.h - 6; ly += 10) {
            ctx.beginPath();
            ctx.moveTo(b.x + 4, ly);
            ctx.lineTo(b.x + b.w - 4, ly);
            ctx.stroke();
          }
          // Front door
          const dw = 24;
          const dh = Math.min(34, facadeH - 12);
          const dx = b.x + b.w * 0.5 - dw / 2;
          const dy = b.y + b.h - dh;
          ctx.fillStyle = '#7C3F2C';
          ctx.fillRect(dx, dy, dw, dh);
          ctx.strokeStyle = '#FFFDF8';
          ctx.lineWidth = 2;
          ctx.strokeRect(dx, dy, dw, dh);
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.arc(dx + dw - 6, dy + dh * 0.55, 2.2, 0, Math.PI * 2);
          ctx.fill();
          // Front windows
          if (b.w >= 160) {
            const winW = 28;
            const winH = Math.min(22, facadeH * 0.42);
            const wy = b.y + b.h - facadeH * 0.62;
            for (const wx of [b.x + 28, b.x + b.w - 28 - winW]) {
              ctx.fillStyle = '#FEF3C7';
              ctx.fillRect(wx, wy, winW, winH);
              ctx.strokeStyle = '#FFFDF8';
              ctx.lineWidth = 2;
              ctx.strokeRect(wx, wy, winW, winH);
              ctx.beginPath();
              ctx.moveTo(wx + winW / 2, wy);
              ctx.lineTo(wx + winW / 2, wy + winH);
              ctx.stroke();
            }
          }
        } else if (b.kind === 'school') {
          // Wide brick school entrance & row of classroom windows
          const winCount = 5;
          const winW = 36;
          const winH = Math.min(24, facadeH * 0.44);
          const gap = (b.w - 110 - winCount * winW) / Math.max(1, winCount - 1);
          const wy = b.y + b.h - facadeH * 0.68;
          for (let i = 0; i < winCount; i++) {
            const wx = b.x + 55 + i * (winW + gap);
            if (i === 2) {
              // Double front doors
              ctx.fillStyle = '#3B2F2F';
              ctx.fillRect(wx - 4, b.y + b.h - 36, winW + 8, 36);
              ctx.strokeStyle = '#EFE6D5';
              ctx.lineWidth = 2.5;
              ctx.strokeRect(wx - 4, b.y + b.h - 36, winW + 8, 36);
            } else {
              ctx.fillStyle = '#BAE6FD';
              ctx.fillRect(wx, wy, winW, winH);
              ctx.strokeStyle = '#EFE6D5';
              ctx.lineWidth = 2;
              ctx.strokeRect(wx, wy, winW, winH);
            }
          }
        } else if (b.kind === 'market' || b.kind === 'scoop') {
          // Bright glass storefront display windows
          const sw = (b.w - 92) / 2;
          const sh = Math.min(34, facadeH * 0.56);
          const sy = b.y + b.h - sh - 4;
          ctx.fillStyle = '#BAE6FD';
          ctx.fillRect(b.x + 22, sy, sw, sh);
          ctx.fillRect(b.x + b.w - 22 - sw, sy, sw, sh);
          ctx.strokeStyle = '#FFFDF8';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(b.x + 22, sy, sw, sh);
          ctx.strokeRect(b.x + b.w - 22 - sw, sy, sw, sh);
          // Door
          ctx.fillStyle = '#334155';
          ctx.fillRect(b.x + b.w / 2 - 16, b.y + b.h - 36, 32, 36);
          ctx.strokeRect(b.x + b.w / 2 - 16, b.y + b.h - 36, 32, 36);
        } else if (b.kind === 'fort_wall' || b.kind === 'fort_tower') {
          // Corrugated cardboard seams & duct tape strips!
          ctx.strokeStyle = 'rgba(120, 70, 30, 0.35)';
          ctx.lineWidth = 2;
          for (let sx = b.x + 32; sx < b.x + b.w - 16; sx += 44) {
            ctx.beginPath();
            ctx.moveTo(sx, fy + 4);
            ctx.lineTo(sx, b.y + b.h - 4);
            ctx.stroke();
          }
          ctx.fillStyle = 'rgba(203, 213, 225, 0.78)';
          ctx.fillRect(b.x + 18, fy + 8, 22, 7);
          ctx.fillRect(b.x + b.w - 40, b.y + b.h - 18, 22, 7);
        }
      }

      // Roof body elevated above front wall!
      ctx.fillStyle = b.roofColor;
      ctx.fillRect(b.x, roofY, b.w, b.h - 14);

      // Roof ridge shading
      if (b.roofRidge === 'h') {
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(b.x, roofY, b.w, (b.h - 14) / 2);
        ctx.fillStyle = 'rgba(0,0,0,0.15)';
        ctx.fillRect(b.x, roofY + (b.h - 14) / 2, b.w, (b.h - 14) / 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.38)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(b.x + 6, roofY + (b.h - 14) / 2);
        ctx.lineTo(b.x + b.w - 6, roofY + (b.h - 14) / 2);
        ctx.stroke();
      } else if (b.roofRidge === 'v') {
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(b.x, roofY, b.w / 2, b.h - 14);
        ctx.fillStyle = 'rgba(0,0,0,0.15)';
        ctx.fillRect(b.x + b.w / 2, roofY, b.w / 2, b.h - 14);
      }

      // Trim outline
      ctx.strokeStyle = b.trimColor;
      ctx.lineWidth = b.kind === 'fort_wall' ? 4 : 5;
      ctx.strokeRect(b.x, roofY, b.w, b.h - 14);

      // Chimney
      if (b.chimney) {
        ctx.fillStyle = '#7C3F2C';
        ctx.fillRect(b.x + b.w - 46, roofY + 14, 24, 28);
        ctx.strokeStyle = '#3B1F16';
        ctx.lineWidth = 2;
        ctx.strokeRect(b.x + b.w - 46, roofY + 14, 24, 28);
      }

      // Skylight
      if (b.skylight) {
        ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
        ctx.fillRect(b.x + 36, roofY + 34, 48, 34);
        ctx.strokeStyle = '#F8FAFC';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(b.x + 36, roofY + 34, 48, 34);
      }

      // Striped awning hanging cleanly off front roofline!
      if (b.awningColor) {
        const ay = roofY + b.h - 16;
        const stripe = 18;
        for (let sx = 0; sx < b.w; sx += stripe) {
          ctx.fillStyle = Math.floor(sx / stripe) % 2 === 0 ? b.awningColor : '#FFFDF8';
          ctx.fillRect(b.x + sx, ay, Math.min(stripe, b.w - sx), 22);
        }
        ctx.strokeStyle = 'rgba(0,0,0,0.22)';
        ctx.lineWidth = 2;
        ctx.strokeRect(b.x, ay, b.w, 22);
      }

      // Painted Fort HQ waving flag!
      if (b.kind === 'fort_tower') {
        const wave = Math.sin(this.elapsed * 6) * 5;
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(b.x + b.w / 2, roofY + b.h / 2 - 8);
        ctx.lineTo(b.x + b.w / 2, roofY + b.h / 2 - 58);
        ctx.stroke();
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.moveTo(b.x + b.w / 2, roofY + b.h / 2 - 58);
        ctx.lineTo(b.x + b.w / 2 + 34, roofY + b.h / 2 - 48 + wave);
        ctx.lineTo(b.x + b.w / 2, roofY + b.h / 2 - 34);
        ctx.fill();
      }

      // Building roof sign label
      if (b.label) {
        ctx.fillStyle = 'rgba(255, 252, 244, 0.94)';
        ctx.font = '800 13px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(b.label, b.x + b.w / 2, roofY + b.h / 2 - 4);
      }
    }
  }

  private renderIceCreamTruck(ctx: CanvasRenderingContext2D, b: Building, wallLift: number): void {
    const truckH = Math.min(48, wallLift * 0.72);
    const ry = b.y - truckH;
    // Side body when angled/sideways
    if (truckH > 4) {
      ctx.fillStyle = '#FFF7ED';
      ctx.fillRect(b.x, b.y + b.h - truckH, b.w, truckH);
      ctx.fillStyle = '#FB7185';
      ctx.fillRect(b.x + 2, b.y + b.h - truckH * 0.45, b.w - 4, 10);
      // Serving window
      ctx.fillStyle = '#BAE6FD';
      ctx.fillRect(b.x + 44, b.y + b.h - truckH + 8, 72, Math.min(20, truckH * 0.48));
      // Wheels
      ctx.fillStyle = '#1E293B';
      for (const wx of [b.x + 42, b.x + b.w - 48]) {
        ctx.beginPath();
        ctx.arc(wx, b.y + b.h - 2, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.arc(wx, b.y + b.h - 2, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1E293B';
      }
    }
    // Cream roof body
    ctx.fillStyle = '#FFF7ED';
    ctx.beginPath();
    ctx.roundRect(b.x, ry, b.w, b.h, 16);
    ctx.fill();
    // Pastel stripe
    ctx.fillStyle = '#FB7185';
    ctx.fillRect(b.x + 4, ry + b.h * 0.44, b.w - 8, 16);
    // Windshield
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.roundRect(b.x + b.w - 48, ry + 12, 34, b.h - 24, 8);
    ctx.fill();
    // Giant rooftop ice cream cone icon
    ctx.fillStyle = '#D97706';
    ctx.beginPath();
    ctx.moveTo(b.x + 76, ry + 52);
    ctx.lineTo(b.x + 112, ry + 42);
    ctx.lineTo(b.x + 112, ry + 62);
    ctx.fill();
    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    ctx.arc(b.x + 118, ry + 52, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9F1239';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(b.x, ry, b.w, b.h, 16);
    ctx.stroke();
  }

  private renderSprinkler(ctx: CanvasRenderingContext2D, s: { x: number; y: number; r: number; angle: number }): void {
    // Wet ground ring
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.stroke();
    // Spinning arms
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(16, 0);
    ctx.stroke();
    ctx.fillStyle = '#0EA5E9';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private renderTrees(ctx: CanvasRenderingContext2D, minX: number, maxX: number, minY: number, maxY: number): void {
    const trunkLift = (this.viewWallH / Math.max(0.4, this.viewScaleY)) * 0.52;
    for (const tr of this.world.trees) {
      if (tr.x + tr.r + 25 < minX || tr.x - tr.r - 25 > maxX || tr.y + tr.r + 25 < minY || tr.y - tr.r - 45 > maxY) continue;
      const swayX = Math.sin(this.elapsed * 1.4 + tr.x * 0.01) * 2.5;
      const swayY = Math.cos(this.elapsed * 1.1 + tr.y * 0.01) * 1.8;
      const lift = tr.variant === 'bush' ? trunkLift * 0.25 : trunkLift;

      // Shadow
      ctx.fillStyle = 'rgba(18, 28, 16, 0.22)';
      ctx.beginPath();
      ctx.arc(tr.x + 12 + swayX, tr.y + 14 + swayY, tr.r * 0.96, 0, Math.PI * 2);
      ctx.fill();

      // Sturdy wooden tree trunk in Angled / Sideways view
      if (lift > 5 && tr.variant !== 'bush') {
        ctx.fillStyle = '#6D4C41';
        ctx.strokeStyle = '#3E2723';
        ctx.lineWidth = 2;
        ctx.fillRect(tr.x - 7, tr.y - lift, 14, lift + 6);
        ctx.strokeRect(tr.x - 7, tr.y - lift, 14, lift + 6);
      }

      // Main leafy canopy elevated above trunk!
      ctx.fillStyle = tr.color;
      ctx.beginPath();
      ctx.arc(tr.x + swayX, tr.y - lift + swayY, tr.r, 0, Math.PI * 2);
      ctx.fill();

      // Sunlit upper-left highlight cluster
      ctx.fillStyle = 'rgba(255, 250, 210, 0.17)';
      ctx.beginPath();
      ctx.arc(tr.x - tr.r * 0.25 + swayX, tr.y - lift - tr.r * 0.25 + swayY, tr.r * 0.56, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(24, 42, 18, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tr.x + swayX, tr.y - lift + swayY, tr.r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private renderProps(ctx: CanvasRenderingContext2D, minX: number, maxX: number, minY: number, maxY: number): void {
    for (const prop of this.world.props) {
      if (prop.broken) continue;
      if (prop.x < minX || prop.x > maxX || prop.y < minY || prop.y > maxY) continue;

      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.rotate(prop.angle);

      if (prop.kind === 'cone') {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.arc(3, 3, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (prop.kind === 'sodacan') {
        const highlight = prop.missionId === 'slingshot_jam' && this.activeMission?.id === 'slingshot_jam' && !prop.delivered;
        if (highlight) {
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, 18 + Math.sin(this.elapsed * 8) * 3, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = prop.delivered ? '#64748B' : prop.color;
        ctx.fillRect(-7, -9, 14, 18);
        ctx.strokeStyle = '#FFFDF5';
        ctx.lineWidth = 2;
        ctx.strokeRect(-7, -9, 14, 18);
      } else if (prop.kind === 'mailbox') {
        ctx.fillStyle = 'rgba(0,0,0,0.24)';
        ctx.fillRect(-10, -8, 26, 20);
        ctx.fillStyle = prop.delivered ? '#4ADE80' : prop.color;
        ctx.beginPath();
        ctx.roundRect(-12, -10, 24, 20, 6);
        ctx.fill();
        ctx.strokeStyle = '#FFFDF8';
        ctx.lineWidth = 2;
        ctx.stroke();
        if (!prop.delivered && prop.missionId === 'paper_route' && this.activeMission?.id === 'paper_route') {
          ctx.fillStyle = '#FDE047';
          ctx.fillRect(8, -14, 6, 12);
        }
      } else if (prop.kind === 'trashcan') {
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath();
        ctx.arc(4, 5, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = prop.knocked ? '#475569' : '#64748B';
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      } else if (prop.kind === 'crate') {
        ctx.fillStyle = 'rgba(0,0,0,0.24)';
        ctx.fillRect(-14, -12, 34, 34);
        ctx.fillStyle = prop.color;
        ctx.fillRect(-16, -16, 32, 32);
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 3;
        ctx.strokeRect(-16, -16, 32, 32);
        ctx.beginPath();
        ctx.moveTo(-16, -16);
        ctx.lineTo(16, 16);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  private renderPickups(ctx: CanvasRenderingContext2D, minX: number, maxX: number, minY: number, maxY: number): void {
    for (const pk of this.world.pickups) {
      if (pk.collected) continue;
      if (pk.x < minX || pk.x > maxX || pk.y < minY || pk.y > maxY) continue;
      if (pk.kind === 'cooler' && this.activeMission?.id !== 'scoop_heist') continue;
      if (pk.kind === 'crown' && this.activeMission?.id !== 'fort_showdown') continue;

      const bob = Math.sin(pk.bobPhase) * 4;
      ctx.save();
      ctx.translate(pk.x, pk.y);

      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 8, 10, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(0, bob);

      if (pk.kind === 'coin') {
        ctx.fillStyle = '#22C55E';
        ctx.strokeStyle = '#DCFCE7';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', 0, 1);
      } else if (pk.kind === 'water') {
        ctx.fillStyle = '#0EA5E9';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (pk.kind === 'darts') {
        ctx.fillStyle = '#F97316';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-12, -8, 24, 16, 4);
        ctx.fill();
        ctx.stroke();
      } else if (pk.kind === 'acorns') {
        ctx.fillStyle = '#D97706';
        ctx.strokeStyle = '#FEF3C7';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (pk.kind === 'juice') {
        ctx.fillStyle = '#4ADE80';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-10, -13, 20, 26, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+', 0, 1);
      } else if (pk.kind === 'cooler') {
        ctx.fillStyle = '#10B981';
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.roundRect(-16, -12, 32, 24, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('ICE', 0, 1);
      } else if (pk.kind === 'crown') {
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-16, 10);
        ctx.lineTo(-14, -8);
        ctx.lineTo(-5, 0);
        ctx.lineTo(0, -14);
        ctx.lineTo(5, 0);
        ctx.lineTo(14, -8);
        ctx.lineTo(16, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  private renderVehicle(ctx: CanvasRenderingContext2D, v: Vehicle): void {
    ctx.save();
    ctx.translate(v.x, v.y);

    // Ground shadow scales slightly with jump height
    const shScale = clamp(1 - v.airZ * 0.006, 0.55, 1);
    ctx.save();
    ctx.translate(5 + v.airZ * 0.35, 6 + v.airZ * 0.4);
    ctx.rotate(v.angle);
    ctx.scale(shScale, shScale);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 0, v.type === 'bike' ? 24 : 18, v.type === 'skateboard' ? 8 : 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Bell ring pulse
    if (v.bellPulse > 0) {
      ctx.strokeStyle = `rgba(253, 224, 71, ${v.bellPulse})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 20 + (1 - v.bellPulse) * 32, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.translate(0, -v.airZ);
    ctx.rotate(v.angle + v.spinOffset);

    if (v.type === 'bike') {
      // Tires
      ctx.fillStyle = '#1F2937';
      ctx.beginPath();
      ctx.roundRect(-24, -4, 16, 8, 3);
      ctx.roundRect(8, -4, 16, 8, 3);
      ctx.fill();
      // Frame
      ctx.strokeStyle = v.color;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(14, 0);
      ctx.stroke();
      // Handlebars
      ctx.strokeStyle = v.accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(11, -13);
      ctx.lineTo(11, 13);
      ctx.stroke();
      // Seat
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.roundRect(-14, -5, 11, 10, 4);
      ctx.fill();
    } else if (v.type === 'scooter') {
      // Wheels
      ctx.fillStyle = '#1F2937';
      ctx.beginPath();
      ctx.arc(-14, 0, 4.5, 0, Math.PI * 2);
      ctx.arc(14, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      // Deck
      ctx.fillStyle = v.color;
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-15, -5.5, 30, 11, 4);
      ctx.fill();
      ctx.stroke();
      // T-bar
      ctx.strokeStyle = v.accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(11, -12);
      ctx.lineTo(11, 12);
      ctx.stroke();
    } else {
      // Skateboard deck
      ctx.fillStyle = v.color;
      ctx.strokeStyle = '#1F2937';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-19, -7.5, 38, 15, 8);
      ctx.fill();
      ctx.stroke();
      // Grip stripe
      ctx.fillStyle = v.accent;
      ctx.fillRect(-10, -4, 20, 8);
    }

    ctx.restore();
  }

  private renderPlayer(ctx: CanvasRenderingContext2D): void {
    const p = this.player;
    const v = p.vehicleId ? this.world.vehicles.find((veh) => veh.id === p.vehicleId) : null;

    if (v) {
      this.renderVehicle(ctx, v);
    }

    ctx.save();
    ctx.translate(p.x, p.y);

    if (!v) {
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.beginPath();
      ctx.ellipse(4, 6 + p.airZ * 0.2, 15, 11, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.translate(0, -p.airZ);
    ctx.scale(p.squashX, p.squashY);

    // Subtle feet stride when walking
    if (!v) {
      const stride = Math.sin(p.walkCycle) * 5;
      ctx.save();
      ctx.rotate(p.angle);
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(stride, -7, 4.5, 0, Math.PI * 2);
      ctx.arc(-stride, 7, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Body / hoodie rotated toward aim angle
    ctx.save();
    ctx.rotate(p.aimAngle);

    // Backpack
    ctx.fillStyle = p.carryingCooler ? '#10B981' : '#F59E0B';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-17, -10, 10, 20, 4);
    ctx.fill();
    ctx.stroke();

    // Hoodie torso (crisp bright coral-red so player always pops against lawns & roads!)
    ctx.fillStyle = p.hitFlash > 0 ? '#FFFFFF' : '#E11D48';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Active kid blaster!
    const rx = 12 - p.recoil * 5;
    if (p.weapon === 'slingshot') {
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(rx - 2, 4);
      ctx.lineTo(rx + 8, 4);
      ctx.moveTo(rx + 6, 0);
      ctx.lineTo(rx + 12, -4);
      ctx.moveTo(rx + 6, 8);
      ctx.lineTo(rx + 12, 12);
      ctx.stroke();
    } else if (p.weapon === 'watergun') {
      ctx.fillStyle = '#0EA5E9';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(rx - 2, 1, 19, 8, 3);
      ctx.fill();
      ctx.stroke();
      // Yellow nozzle tank
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(rx + 4, 2, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#F97316';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(rx - 2, 2, 17, 7, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(rx + 3, 2.5, 6, 6);
    }

    // Head + backwards baseball cap
    ctx.fillStyle = '#F1C27D';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Cap crown
    ctx.fillStyle = '#1D4ED8';
    ctx.beginPath();
    ctx.arc(0, 0, 9, Math.PI * 0.3, Math.PI * 1.7);
    ctx.fill();
    // Backwards cap brim
    ctx.fillStyle = '#1E40AF';
    ctx.fillRect(-13, -5, 6, 10);

    ctx.restore();
    ctx.restore();
  }

  private renderNpc(ctx: CanvasRenderingContext2D, npc: Npc): void {
    ctx.save();
    ctx.translate(npc.x, npc.y);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(4, 6, npc.r, npc.r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    // Telegraphed windup ring before throwing/blasting!
    if (npc.state === 'windup') {
      const prog = 1 - npc.windupTimer / npc.windupDuration;
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, npc.r + 8 + (1 - prog) * 14, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Mission target ring under Scouts / Red Rockets
    if (npc.missionId && this.activeMission?.id === npc.missionId) {
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, npc.r + 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.save();
    ctx.rotate(npc.angle);

    // Feet
    const stride = Math.sin(npc.walkCycle) * 4;
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(stride, -6, 4, 0, Math.PI * 2);
    ctx.arc(-stride, 6, 4, 0, Math.PI * 2);
    ctx.fill();

    // Torso (tattered zombie green at night!)
    ctx.fillStyle = npc.hitFlash > 0 ? '#FFFFFF' : npc.color;
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, npc.r * 0.72, npc.r * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Outstretched Zombie arms!
    if (npc.role === 'zombie') {
      ctx.strokeStyle = '#84CC16';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(4, -9);
      ctx.lineTo(18, -7);
      ctx.moveTo(4, 9);
      ctx.lineTo(18, 7);
      ctx.stroke();
    }

    // Head (pale green zombie skin with glowing yellow eyes!)
    ctx.fillStyle = npc.hitFlash > 0 ? '#FFFFFF' : npc.role === 'zombie' ? '#A3E635' : '#E8BA88';
    ctx.beginPath();
    ctx.arc(0, 0, npc.r * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (npc.role === 'zombie') {
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(5, -4, 2.4, 0, Math.PI * 2);
      ctx.arc(5, 4, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Hat / hair
      ctx.fillStyle = npc.hatColor ?? npc.hairColor;
      ctx.beginPath();
      ctx.arc(0, 0, npc.r * 0.54, Math.PI * 0.25, Math.PI * 1.75);
      ctx.fill();
    }

    ctx.restore();

    // Soaked droplets indicator
    if (npc.soakedLevel > 0.25) {
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(-8, -npc.r - 4, 4, 0, Math.PI * 2);
      ctx.arc(7, -npc.r - 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mini health bar when damaged
    if (npc.hp < npc.maxHp) {
      const bw = 30;
      const ratio = clamp(npc.hp / npc.maxHp, 0, 1);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
      ctx.fillRect(-bw / 2, -npc.r - 12, bw, 5);
      ctx.fillStyle = ratio > 0.5 ? '#4ADE80' : '#FB7185';
      ctx.fillRect(-bw / 2 + 1, -npc.r - 11, (bw - 2) * ratio, 3);
    }

    // Alert "!" bubble
    if (npc.alertIconTimer > 0) {
      ctx.fillStyle = '#FACC15';
      ctx.font = '800 18px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', 0, -npc.r - 16);
    }

    ctx.restore();
  }

  private renderProjectiles(ctx: CanvasRenderingContext2D): void {
    for (const pr of this.projectiles) {
      if (!pr.active) continue;
      ctx.save();
      ctx.translate(pr.x, pr.y);
      const a = Math.atan2(pr.vy, pr.vx);
      ctx.rotate(a);

      if (pr.weapon === 'nerf') {
        ctx.fillStyle = pr.color;
        ctx.fillRect(-9, -3, 18, 6);
        ctx.fillStyle = '#1D4ED8';
        ctx.fillRect(5, -3, 4, 6);
      } else if (pr.weapon === 'watergun') {
        ctx.fillStyle = pr.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr.r * 1.35, pr.r * 0.75, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#E0F2FE';
        ctx.beginPath();
        ctx.arc(2, -1, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.weapon === 'balloon') {
        ctx.fillStyle = pr.color;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -pr.z * 0.4, pr.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // Slingshot acorn / marble
        ctx.fillStyle = pr.color;
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, pr.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private renderParticles(ctx: CanvasRenderingContext2D): void {
    for (const pt of this.particles) {
      if (!pt.active || pt.kind === 'puddle') continue;
      ctx.save();
      ctx.globalAlpha = clamp(pt.alpha, 0, 1);
      if (pt.kind === 'ring') {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pt.kind === 'confetti') {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.angle);
        ctx.fillStyle = pt.color;
        ctx.fillRect(-pt.r, -pt.r * 0.45, pt.r * 2, pt.r * 0.9);
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderBirds(ctx: CanvasRenderingContext2D): void {
    for (const b of this.birds) {
      const wing = Math.sin(b.phase) * 5;
      // Soft shadow far below
      ctx.strokeStyle = 'rgba(0,0,0,0.12)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.x + 28 - b.size, b.y + 38 + wing);
      ctx.quadraticCurveTo(b.x + 28, b.y + 34, b.x + 28 + b.size, b.y + 38 + wing);
      ctx.stroke();
      // White bird silhouette
      ctx.strokeStyle = '#FFFDF8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(b.x - b.size, b.y + wing);
      ctx.quadraticCurveTo(b.x, b.y - 4, b.x + b.size, b.y + wing);
      ctx.stroke();
    }
  }

  private renderFloatingTexts(ctx: CanvasRenderingContext2D): void {
    for (const ft of this.floatingTexts) {
      if (!ft.active) continue;
      ctx.save();
      ctx.globalAlpha = clamp(ft.life / (ft.maxLife * 0.5), 0, 1);
      ctx.font = `800 ${Math.round(16 * ft.scale)}px "Bricolage Grotesque", sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.lineWidth = 4;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  private getObjectiveTarget(): { x: number; y: number; color: string; label: string } | null {
    const am = this.activeMission;
    if (am) {
      if (am.id === 'paper_route' || am.id === 'skate_tricks') {
        const next = am.checkpoints.find((c) => !c.done);
        if (next) return { x: next.x, y: next.y, color: '#FACC15', label: am.id === 'paper_route' ? 'MAIL' : 'RAMP' };
      } else if (am.id === 'park_splash') {
        const npc = this.world.npcs.find((n) => n.missionId === 'park_splash' && n.state !== 'soaked_out');
        if (npc) return { x: npc.x, y: npc.y, color: '#0EA5E9', label: 'SCOUT' };
      } else if (am.id === 'slingshot_jam') {
        const can = this.world.props.find((pr) => pr.missionId === 'slingshot_jam' && !pr.delivered);
        if (can) return { x: can.x, y: can.y, color: '#E11D48', label: 'CAN' };
      } else if (am.id === 'scoop_heist') {
        if (am.phase === 0) {
          const cooler = this.world.pickups.find((pk) => pk.kind === 'cooler' && !pk.collected);
          if (cooler) return { x: cooler.x, y: cooler.y, color: '#10B981', label: 'COOLER' };
        } else {
          const m = this.world.missions.find((ms) => ms.id === 'scoop_heist')!;
          return { x: m.startX, y: m.startY, color: '#10B981', label: 'TRUCK' };
        }
      } else if (am.id === 'fort_showdown') {
        const npc = this.world.npcs.find((n) => n.missionId === 'fort_showdown' && n.state !== 'soaked_out');
        if (npc) return { x: npc.x, y: npc.y, color: '#DC2626', label: 'FORT' };
        const crown = this.world.pickups.find((pk) => pk.kind === 'crown' && !pk.collected);
        if (crown) return { x: crown.x, y: crown.y, color: '#FACC15', label: 'CROWN' };
      }
      return null;
    }

    // Nearest uncompleted mission start beacon
    let best: MissionDef | null = null;
    let bestD = Infinity;
    for (const m of this.world.missions) {
      if (this.completedMissions.has(m.id)) continue;
      const d = dist(this.player.x, this.player.y, m.startX, m.startY);
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
    if (best) return { x: best.startX, y: best.startY, color: best.color, label: `$${best.rewardCash}` };
    return null;
  }

  private renderWaypointArrow(ctx: CanvasRenderingContext2D): void {
    const tgt = this.getObjectiveTarget();
    if (!tgt) return;

    const sp = this.worldToScreen(tgt.x, tgt.y);
    const sx = sp.x;
    const sy = sp.y;
    const pad = 76;
    if (sx >= pad && sx <= this.width - pad && sy >= pad && sy <= this.height - pad) return;

    const ang = Math.atan2(sy - this.height / 2, sx - this.width / 2);
    const rx = this.width / 2 - pad;
    const ry = this.height / 2 - pad;
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const t = Math.min(rx / (Math.abs(cos) || 0.001), ry / (Math.abs(sin) || 0.001));
    const ax = this.width / 2 + cos * t;
    const ay = this.height / 2 + sin * t;

    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.fillStyle = tgt.color;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -10);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private renderMinimap(ctx: CanvasRenderingContext2D): void {
    const isCompact = this.touchMode || this.width < 820;
    const size = isCompact
      ? Math.min(112, Math.max(92, Math.round(Math.min(this.width, this.height) * 0.24)))
      : Math.min(168, Math.max(128, Math.round(this.width * 0.13)));
    const mx = isCompact ? 14 : 18;
    const my = isCompact ? 62 : this.height - size - 18;
    const scale = size / WORLD_SIZE;

    ctx.save();
    // Rounded enamel radar frame
    ctx.fillStyle = 'rgba(20, 26, 33, 0.88)';
    ctx.beginPath();
    ctx.roundRect(mx - 4, my - 4, size + 8, size + 8, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 250, 235, 0.82)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(mx, my, size, size, 12);
    ctx.clip();

    // Roads background
    ctx.fillStyle = '#3B424D';
    ctx.fillRect(mx, my, size, size);

    // 9 blocks
    for (const b of this.world.blocks) {
      ctx.fillStyle = b.lawnColor;
      ctx.fillRect(mx + b.x * scale, my + b.y * scale, b.w * scale, b.h * scale);
    }

    // Key buildings
    ctx.fillStyle = 'rgba(40, 48, 56, 0.55)';
    for (const b of this.world.buildings) {
      ctx.fillRect(mx + b.x * scale, my + b.y * scale, b.w * scale, b.h * scale);
    }

    // Mission icons on minimap
    const pulse = 0.5 + Math.sin(this.elapsed * 5) * 0.5;
    if (!this.activeMission) {
      for (const m of this.world.missions) {
        if (this.completedMissions.has(m.id)) continue;
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.arc(mx + m.startX * scale, my + m.startY * scale, 4.5 + pulse * 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    } else {
      const tgt = this.getObjectiveTarget();
      if (tgt) {
        ctx.fillStyle = tgt.color;
        ctx.beginPath();
        ctx.arc(mx + tgt.x * scale, my + tgt.y * scale, 5 + pulse * 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    }

    // Upgrade stand star
    if (this.getNextUpgrade()) {
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(mx + this.world.shopStation.x * scale - 2.5, my + this.world.shopStation.y * scale - 2.5, 5, 5);
    }

    // Rivals / monitors
    for (const npc of this.world.npcs) {
      if (npc.state === 'soaked_out' || npc.role === 'civilian') continue;
      ctx.fillStyle = npc.role === 'monitor' || npc.role === 'parent' ? '#F59E0B' : '#EF4444';
      ctx.beginPath();
      ctx.arc(mx + npc.x * scale, my + npc.y * scale, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player arrow
    const px = mx + this.player.x * scale;
    const py = my + this.player.y * scale;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(this.player.angle);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4.5, -4);
    ctx.lineTo(-2.5, 0);
    ctx.lineTo(-4.5, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();

    // Small street coordinate block badge tucked under top edge? Keep clean — zero clutter!
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', mx + size / 2, my + 12);
  }

  private emitHud(): void {
    const p = this.player;
    const v = p.vehicleId ? this.world.vehicles.find((veh) => veh.id === p.vehicleId) : null;
    const inter = this.phase === 'playing' ? this.findNearestInteractable() : null;
    const activeDef = this.activeMission
      ? this.world.missions.find((m) => m.id === this.activeMission!.id) ?? null
      : null;

    let nextMissionName: string | null = null;
    if (!this.activeMission) {
      const nxt = this.world.missions.find((m) => !this.completedMissions.has(m.id));
      nextMissionName = nxt ? `${nxt.title} ($${nxt.rewardCash})` : null;
    }

    this.onHud({
      phase: this.phase,
      blockName: this.getCurrentBlockName(p.x, p.y),
      hp: Math.round(p.hp),
      maxHp: p.maxHp,
      cash: this.cash,
      score: this.score,
      bestScore: this.bestScore,
      troubleLevel: Math.floor(this.troubleValue),
      troubleProgress: this.troubleValue - Math.floor(this.troubleValue),
      weapon: p.weapon,
      ammo: {
        slingshot: Math.round(p.ammo.slingshot),
        watergun: Math.round(p.ammo.watergun),
        nerf: Math.round(p.ammo.nerf),
      },
      maxAmmo: { ...p.maxAmmo },
      vehicleType: v ? v.type : null,
      vehicleSpeedKmh: v ? Math.round(v.speed * 0.08) : 0,
      boostReady: v ? v.boostCooldown <= 0 : true,
      activeMission:
        this.activeMission && activeDef
          ? {
              id: activeDef.id,
              title: activeDef.title,
              goal:
                activeDef.id === 'scoop_heist' && this.activeMission.phase === 1
                  ? 'Return the coolers to the Ice Cream Truck!'
                  : activeDef.shortGoal,
              howTo: activeDef.howTo,
              progress: this.activeMission.progress,
              target: this.activeMission.target,
              timer: Math.max(0, Math.ceil(this.activeMission.timer)),
              color: activeDef.color,
            }
          : null,
      trackedMissionId: this.trackedMissionId,
      missionList: this.world.missions.map((m) => ({
        id: m.id,
        title: m.title,
        shortGoal: m.shortGoal,
        howTo: m.howTo,
        blockName: m.blockName,
        rewardCash: m.rewardCash,
        recommendedWeapon: m.recommendedWeapon,
        recommendedVehicle: m.recommendedVehicle,
        completed: this.completedMissions.has(m.id),
        active: this.activeMission?.id === m.id,
        color: m.color,
      })),
      completedMissions: Array.from(this.completedMissions),
      totalMissions: this.world.missions.length,
      nextMissionName,
      prompt: inter ? inter.prompt : null,
      toast: this.toast ? { ...this.toast } : null,
      upgrades: { ...this.upgrades },
      muted: sound.isMuted(),
      comboCount: this.comboCount,
      carryingCooler: p.carryingCooler,
      soakedBy: this.soakedBy,
      cameraView: this.cameraView,
      isNight: this.isNight,
      dayProgress: this.dayProgress,
      totalBlocks: this.world.blocks.length,
      zombiesCount: this.world.npcs.filter((n) => n.role === 'zombie' && n.state !== 'soaked_out').length,
      appearance: { ...this.appearance },
    });
  }
}
