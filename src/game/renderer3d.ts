import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  SCALE_3D,
  applyPlayerAppearance,
  buildBuilding3D,
  buildCharacter3D,
  buildPickup3D,
  buildProp3D,
  buildVehicle3D,
  createAsphaltTexture,
  createCardboardTexture,
  createContactShadowTexture,
  createGrassTexture,
  createRoofTexture,
  createSidewalkTexture,
  createWaterTexture,
  type CharacterRig,
} from './models3d';
import type {
  ActiveMissionState,
  CameraView,
  FloatingText,
  GamePhase,
  MissionId,
  Npc,
  Particle,
  Player,
  PlayerAppearance,
  Projectile,
  WeaponId,
} from './types';
import { ROAD_CENTERS, ROAD_W, SIDEWALK_W, WORLD_SIZE, type WorldData } from './worldGen';

export interface RenderFrameState {
  phase: GamePhase;
  elapsed: number;
  dt: number;
  player: Player;
  world: WorldData;
  projectiles: Projectile[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  activeMission: ActiveMissionState | null;
  completedMissions: Set<MissionId>;
  cameraView: CameraView;
  streetYaw: number;
  isNight: boolean;
  dayProgress: number;
  shake: number;
  lockedTarget: { x: number; y: number; r: number } | null;
  guideTarget: { x: number; y: number; color: string } | null;
  hasUpgradeAvailable: boolean;
  appearance: PlayerAppearance;
  previewCharacter: boolean;
}

const _v3A = new THREE.Vector3();
const _v3B = new THREE.Vector3();
const _color = new THREE.Color();
const _daySky = new THREE.Color('#7EC8F2');
const _duskSky = new THREE.Color('#F29E63');
const _nightSky = new THREE.Color('#131A33');
const _daySun = new THREE.Color('#FFF5DF');
const _duskSun = new THREE.Color('#FFB17A');
const _nightMoon = new THREE.Color('#9BB4FF');
const _dayHemiSky = new THREE.Color('#A8DCFF');
const _nightHemiSky = new THREE.Color('#2B3A6B');
const _dayHemiGround = new THREE.Color('#4C6E3B');
const _nightHemiGround = new THREE.Color('#141F1B');

export class AdamsBlock3DRenderer {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly isSoftwareGl: boolean;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private nightLampLight: THREE.PointLight;
  private fog: THREE.FogExp2;
  private maxAniso: number;

  private shadowTex: THREE.CanvasTexture;
  private roofTexCache = new Map<string, THREE.CanvasTexture>();
  private cardboardTex: THREE.CanvasTexture;
  private waterTex: THREE.CanvasTexture;

  private windowMats: THREE.MeshStandardMaterial[] = [];
  private lampBulbMat: THREE.MeshStandardMaterial;

  private playerRig!: CharacterRig;
  private lastAppearanceKey = '';
  private npcRigs = new Map<string, CharacterRig>();
  private npcRoleCache = new Map<string, string>();
  private vehicleGroups = new Map<string, THREE.Group>();
  private propGroups = new Map<string, THREE.Group>();
  private pickupGroups = new Map<string, THREE.Group>();

  private projMeshes: THREE.Mesh[] = [];
  private partMeshes: THREE.Mesh[] = [];
  private textSprites: Array<{ sprite: THREE.Sprite; canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture; lastText: string }> = [];

  private missionBeacons = new Map<string, THREE.Group>();
  private storeBeacons = new Map<string, THREE.Group>();
  private traderRigs = new Map<string, { rig: CharacterRig; ring: THREE.Mesh }>();
  private checkpointGroup = new THREE.Group();
  private checkpointMeshes: THREE.Group[] = [];
  private shopBeacon!: THREE.Group;
  private lockRing!: THREE.Mesh;
  private guideArrow!: THREE.Group;

  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camInitialized = false;

  private currentWorld: WorldData | null = null;
  private worldGroup = new THREE.Group();
  private dynamicGroup = new THREE.Group();

  private moonMesh: THREE.Mesh;
  private sunMesh: THREE.Mesh;

  private syncFrameId = 0;

  constructor(canvas: HTMLCanvasElement) {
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
      canvas,
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    this.scene = new THREE.Scene();
    this.scene.background = _daySky.clone();
    this.fog = new THREE.FogExp2('#7EC8F2', 0.0052);
    this.scene.fog = this.fog;

    // Studio environment reflections (PMREM RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.4, 520);

    // Warm/cool outdoor rig
    this.hemiLight = new THREE.HemisphereLight(_dayHemiSky, _dayHemiGround, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(_daySun, 1.85);
    this.sunLight.position.set(80, 110, 60);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      const d = 56;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.camera.near = 10;
      this.sunLight.shadow.camera.far = 260;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.04;
    }
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Gentle local warm light near player at night so zombies/street feel atmospheric & clear
    this.nightLampLight = new THREE.PointLight('#FFCF77', 0, 34, 1.35);
    this.scene.add(this.nightLampLight);

    // Sky Sun & Moon discs
    this.sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(7, 14, 12),
      new THREE.MeshBasicMaterial({ color: '#FFF4B8', fog: false })
    );
    this.scene.add(this.sunMesh);
    this.moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(5.5, 14, 12),
      new THREE.MeshBasicMaterial({ color: '#E2E8F0', fog: false })
    );
    this.scene.add(this.moonMesh);

    this.shadowTex = createContactShadowTexture();
    this.cardboardTex = createCardboardTexture(this.maxAniso);
    this.waterTex = createWaterTexture(this.maxAniso);
    this.lampBulbMat = new THREE.MeshStandardMaterial({
      color: '#FEF3C7',
      emissive: new THREE.Color('#F59E0B'),
      emissiveIntensity: 0.1,
      roughness: 0.2,
    });

    this.scene.add(this.worldGroup);
    this.scene.add(this.dynamicGroup);
    this.scene.add(this.checkpointGroup);

    this.initPlayerAndPools();
  }

  public setSize(width: number, height: number): void {
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  public afterDraw(cb: () => void): number {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.syncFrameId = window.setTimeout(cb, 80);
      return this.syncFrameId;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.syncFrameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.syncFrameId = window.setTimeout(cb, 80);
      }
    };
    this.syncFrameId = window.setTimeout(poll, 5);
    return this.syncFrameId;
  }

  private initPlayerAndPools(): void {
    this.playerRig = buildCharacter3D({
      shirtColor: '#2563EB',
      hairColor: '#451A03',
      hatColor: '#FBBF24',
      isPlayer: true,
      shadowTex: this.shadowTex,
      scale: 1.04,
    });
    this.dynamicGroup.add(this.playerRig.root);

    // Projectiles pool
    const projGeo = new THREE.SphereGeometry(0.28, 8, 6);
    for (let i = 0; i < 160; i++) {
      const m = new THREE.Mesh(
        projGeo,
        new THREE.MeshStandardMaterial({
          color: '#38BDF8',
          emissive: new THREE.Color('#0284C7'),
          emissiveIntensity: 0.45,
          roughness: 0.25,
        })
      );
      m.visible = false;
      this.projMeshes.push(m);
      this.dynamicGroup.add(m);
    }

    // Particles pool
    const partGeo = new THREE.BoxGeometry(0.26, 0.26, 0.26);
    for (let i = 0; i < 240; i++) {
      const m = new THREE.Mesh(
        partGeo,
        new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 1 })
      );
      m.visible = false;
      this.partMeshes.push(m);
      this.dynamicGroup.add(m);
    }

    // Floating world labels pool (crisp canvas sprites)
    for (let i = 0; i < 28; i++) {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 64;
      const ctx = c.getContext('2d')!;
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
      sprite.visible = false;
      sprite.renderOrder = 20;
      this.dynamicGroup.add(sprite);
      this.textSprites.push({ sprite, canvas: c, ctx, tex, lastText: '' });
    }

    // Auto-aim 3D lock-on ring on ground beneath target
    this.lockRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.55, 24),
      new THREE.MeshBasicMaterial({ color: '#F43F5E', side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    this.lockRing.rotation.x = -Math.PI / 2;
    this.lockRing.position.y = 0.14;
    this.lockRing.visible = false;
    this.dynamicGroup.add(this.lockRing);

    // 3D floating golden directional arrow pointing toward next mission / checkpoint
    this.guideArrow = new THREE.Group();
    const arrowCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 1.35, 8).rotateZ(-Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color: '#FACC15',
        emissive: new THREE.Color('#D97706'),
        emissiveIntensity: 0.55,
        roughness: 0.25,
      })
    );
    arrowCone.position.x = 0.7;
    this.guideArrow.add(arrowCone);
    const arrowShaft = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.34, 0.34),
      arrowCone.material
    );
    arrowShaft.position.x = -0.15;
    this.guideArrow.add(arrowShaft);
    this.guideArrow.visible = false;
    this.dynamicGroup.add(this.guideArrow);

    // Checkpoint beacon template pool (up to 14)
    for (let i = 0; i < 14; i++) {
      const cg = this.createBeacon('#FBBF24', 1.8);
      cg.visible = false;
      this.checkpointMeshes.push(cg);
      this.checkpointGroup.add(cg);
    }
  }

  private createBeacon(color: string, radius: number): THREE.Group {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.72, radius, 28),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.16;
    g.add(ring);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.55, radius * 0.7, 9.5, 18, 1, true),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.y = 4.75;
    g.add(beam);

    const diamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.85, 0),
      new THREE.MeshStandardMaterial({
        color,
        emissive: new THREE.Color(color),
        emissiveIntensity: 0.55,
        roughness: 0.2,
        metalness: 0.6,
      })
    );
    diamond.position.y = 4.6;
    diamond.name = 'diamond';
    g.add(diamond);
    return g;
  }

  public syncWorld(world: WorldData): void {
    if (this.currentWorld === world) return;
    this.currentWorld = world;

    // Clear previous static & dynamic world objects
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.windowMats = [];
    for (const g of this.npcRigs.values()) this.dynamicGroup.remove(g.root);
    this.npcRigs.clear();
    this.npcRoleCache.clear();
    for (const g of this.vehicleGroups.values()) this.dynamicGroup.remove(g);
    this.vehicleGroups.clear();
    for (const g of this.propGroups.values()) this.dynamicGroup.remove(g);
    this.propGroups.clear();
    for (const g of this.pickupGroups.values()) this.dynamicGroup.remove(g);
    this.pickupGroups.clear();
    for (const tr of this.traderRigs.values()) {
      this.dynamicGroup.remove(tr.rig.root);
      this.dynamicGroup.remove(tr.ring);
    }
    this.traderRigs.clear();
    this.storeBeacons.clear();
    this.missionBeacons.clear();

    const worldMeters = WORLD_SIZE * SCALE_3D;
    const roadWm = ROAD_W * SCALE_3D;
    const sidewalkWm = SIDEWALK_W * SCALE_3D;

    // 1. Vast outer countryside meadow extending past horizon (no floating box!)
    const skirt = new THREE.Mesh(
      new THREE.PlaneGeometry(worldMeters * 3.2, worldMeters * 3.2),
      new THREE.MeshStandardMaterial({ color: '#4E8238', roughness: 0.96 })
    );
    skirt.rotation.x = -Math.PI / 2;
    skirt.position.set(worldMeters / 2, -0.08, worldMeters / 2);
    skirt.receiveShadow = true;
    this.worldGroup.add(skirt);

    // 2. Asphalt base under the 4x4 grid
    const asphaltTex = createAsphaltTexture(this.maxAniso);
    asphaltTex.repeat.set(36, 36);
    const roadBase = new THREE.Mesh(
      new THREE.PlaneGeometry(worldMeters, worldMeters),
      new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.92 })
    );
    roadBase.rotation.x = -Math.PI / 2;
    roadBase.position.set(worldMeters / 2, 0, worldMeters / 2);
    roadBase.receiveShadow = true;
    this.worldGroup.add(roadBase);

    // 3. Dashed yellow road lines & white crosswalks
    const stripeMat = new THREE.MeshBasicMaterial({ color: '#FACC15' });
    const crossMat = new THREE.MeshBasicMaterial({ color: '#F8FAFC' });
    const dashCount = Math.floor(WORLD_SIZE / 90);
    const dashGeoH = new THREE.PlaneGeometry(3.2, 0.36);
    dashGeoH.rotateX(-Math.PI / 2);
    const dashGeoV = new THREE.PlaneGeometry(0.36, 3.2);
    dashGeoV.rotateX(-Math.PI / 2);

    const hDashes = new THREE.InstancedMesh(dashGeoH, stripeMat, ROAD_CENTERS.length * dashCount);
    const vDashes = new THREE.InstancedMesh(dashGeoV, stripeMat, ROAD_CENTERS.length * dashCount);
    const mat4 = new THREE.Matrix4();
    let hi = 0;
    let vi = 0;
    for (const rc of ROAD_CENTERS) {
      const rcm = rc * SCALE_3D;
      for (let k = 0; k < dashCount; k++) {
        const pos = (k * 90 + 45) * SCALE_3D;
        mat4.makeTranslation(pos, 0.03, rcm);
        hDashes.setMatrixAt(hi++, mat4);
        mat4.makeTranslation(rcm, 0.03, pos);
        vDashes.setMatrixAt(vi++, mat4);
      }
    }
    hDashes.instanceMatrix.needsUpdate = true;
    vDashes.instanceMatrix.needsUpdate = true;
    hDashes.computeBoundingSphere();
    vDashes.computeBoundingSphere();
    this.worldGroup.add(hDashes, vDashes);

    // White crosswalk stripes at intersections
    const crossGeo = new THREE.PlaneGeometry(1.1, 0.52);
    crossGeo.rotateX(-Math.PI / 2);
    const totalCross = ROAD_CENTERS.length * ROAD_CENTERS.length * 4 * 5;
    const crossMesh = new THREE.InstancedMesh(crossGeo, crossMat, totalCross);
    let ci = 0;
    for (const rx of ROAD_CENTERS) {
      for (const rz of ROAD_CENTERS) {
        const cx = rx * SCALE_3D;
        const cz = rz * SCALE_3D;
        for (let s = -2; s <= 2; s++) {
          const off = s * 1.9;
          mat4.makeTranslation(cx + off, 0.032, cz - roadWm * 0.52);
          crossMesh.setMatrixAt(ci++, mat4);
          mat4.makeTranslation(cx + off, 0.032, cz + roadWm * 0.52);
          crossMesh.setMatrixAt(ci++, mat4);
        }
      }
    }
    crossMesh.count = ci;
    crossMesh.instanceMatrix.needsUpdate = true;
    crossMesh.computeBoundingSphere();
    this.worldGroup.add(crossMesh);

    // 4. Blocks (sidewalk curb slab + mowed stripe lawn)
    const sidewalkTex = createSidewalkTexture(this.maxAniso);
    const sidewalkMat = new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.88 });
    for (const b of world.blocks) {
      const bx = (b.x + b.w / 2) * SCALE_3D;
      const bz = (b.y + b.h / 2) * SCALE_3D;
      const bw = b.w * SCALE_3D;
      const bd = b.h * SCALE_3D;

      const slab = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.24, bd), sidewalkMat);
      slab.position.set(bx, 0.08, bz);
      slab.receiveShadow = true;
      this.worldGroup.add(slab);

      const lawnTex = createGrassTexture(b.lawnColor, b.stripeColor, this.maxAniso);
      const lawn = new THREE.Mesh(
        new THREE.PlaneGeometry(bw - sidewalkWm * 2, bd - sidewalkWm * 2),
        new THREE.MeshStandardMaterial({ map: lawnTex, roughness: 0.94 })
      );
      lawn.rotation.x = -Math.PI / 2;
      lawn.position.set(bx, 0.22, bz);
      lawn.receiveShadow = true;
      this.worldGroup.add(lawn);
    }

    // 5. Ground features (pools, ponds, courts, skatebowl, patios, ramps, gardens)
    for (const f of world.features) {
      const fx = (f.x + f.w / 2) * SCALE_3D;
      const fz = (f.y + f.h / 2) * SCALE_3D;
      const fw = f.w * SCALE_3D;
      const fd = f.h * SCALE_3D;

      if (f.kind === 'pool' || f.kind === 'pond') {
        const rim = new THREE.Mesh(
          new THREE.BoxGeometry(fw + 0.9, 0.26, fd + 0.9),
          new THREE.MeshStandardMaterial({
            color: f.kind === 'pool' ? '#E2E8F0' : '#78716C',
            roughness: 0.8,
          })
        );
        rim.position.set(fx, 0.14, fz);
        rim.receiveShadow = true;
        this.worldGroup.add(rim);

        const water = new THREE.Mesh(
          new THREE.PlaneGeometry(fw, fd),
          new THREE.MeshStandardMaterial({
            map: this.waterTex,
            color: f.kind === 'pool' ? '#38BDF8' : '#2E8B99',
            roughness: 0.12,
            metalness: 0.22,
          })
        );
        water.rotation.x = -Math.PI / 2;
        water.position.set(fx, 0.29, fz);
        this.worldGroup.add(water);
      } else if (f.kind === 'ramp') {
        const ramp = new THREE.Mesh(
          new THREE.BoxGeometry(fw, 0.9, fd),
          new THREE.MeshStandardMaterial({ color: f.color || '#F59E0B', roughness: 0.72 })
        );
        ramp.position.set(fx, 0.35, fz);
        ramp.rotation.x = f.dir === 'n' ? -0.18 : f.dir === 's' ? 0.18 : 0;
        ramp.rotation.z = f.dir === 'e' ? -0.18 : f.dir === 'w' ? 0.18 : 0;
        ramp.castShadow = true;
        ramp.receiveShadow = true;
        this.worldGroup.add(ramp);
      } else if (f.kind === 'rail') {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(Math.max(fw, 0.4), 0.28, Math.max(fd, 0.4)),
          new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.22, metalness: 0.85 })
        );
        rail.position.set(fx, 0.78, fz);
        rail.castShadow = true;
        this.worldGroup.add(rail);
      } else {
        const color =
          f.color ||
          (f.kind === 'court'
            ? '#D97736'
            : f.kind === 'skatebowl'
              ? '#94A3B8'
              : f.kind === 'sand'
                ? '#FDE68A'
                : f.kind === 'driveway' || f.kind === 'patio' || f.kind === 'plaza'
                  ? '#CBD5E1'
                  : f.kind === 'gravel'
                    ? '#A8A29E'
                    : '#4D7C0F');
        const plane = new THREE.Mesh(
          new THREE.PlaneGeometry(fw, fd),
          new THREE.MeshStandardMaterial({ color, roughness: 0.9 })
        );
        plane.rotation.x = -Math.PI / 2;
        plane.position.set(fx, 0.25, fz);
        plane.receiveShadow = true;
        this.worldGroup.add(plane);
      }
    }

    // 6. Buildings (composite 3D models)
    for (const b of world.buildings) {
      const built = buildBuilding3D(b, this.maxAniso, this.roofTexCache, this.cardboardTex);
      this.worldGroup.add(built.group);
      this.windowMats.push(...built.windowMats);
    }

    // 7. Trees & Bushes (InstancedMesh trunks + foliage with per-instance color/scale variation!)
    const bigTrees = world.trees.filter((t) => t.variant !== 'bush');
    const bushes = world.trees.filter((t) => t.variant === 'bush');
    const trunkGeo = new THREE.CylinderGeometry(0.42, 0.62, 3.8, 7);
    const crownGeo = new THREE.DodecahedronGeometry(2.6, 0);
    const pineGeo = new THREE.ConeGeometry(2.3, 6.2, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#6D4C2F', roughness: 0.94 });
    const leafMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.85 });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, bigTrees.length + 56);
    const roundCrowns = new THREE.InstancedMesh(crownGeo, leafMat, bigTrees.length);
    const pines = new THREE.InstancedMesh(pineGeo, leafMat, bigTrees.length + 56);
    const dummy = new THREE.Object3D();
    let rci = 0;
    let pci = 0;
    let ti = 0;
    for (const t of bigTrees) {
      const tx = t.x * SCALE_3D;
      const tz = t.y * SCALE_3D;
      const sc = clampNum((t.r * SCALE_3D) / 2.6, 0.65, 1.55);
      dummy.position.set(tx, 1.9 * sc, tz);
      dummy.scale.set(sc, sc, sc);
      dummy.rotation.set(0, tx * 0.3, 0);
      dummy.updateMatrix();
      trunks.setMatrixAt(ti++, dummy.matrix);

      _color.set(t.color);
      if (t.variant === 'pine') {
        dummy.position.set(tx, 4.9 * sc, tz);
        dummy.scale.set(sc, sc * 1.15, sc);
        dummy.updateMatrix();
        pines.setMatrixAt(pci, dummy.matrix);
        pines.setColorAt(pci, _color);
        pci++;
      } else {
        dummy.position.set(tx, 4.6 * sc, tz);
        dummy.scale.set(sc, sc * 0.92, sc);
        dummy.updateMatrix();
        roundCrowns.setMatrixAt(rci, dummy.matrix);
        roundCrowns.setColorAt(rci, _color);
        rci++;
      }
    }

    // Perimeter pine tree ring strictly outside the square neighborhood corners (never in roads!)
    const pad = 18;
    for (let i = 0; i < 56; i++) {
      const ang = (i / 56) * Math.PI * 2;
      const rad = worldMeters * 0.78 + (i % 3) * 14;
      const tx = worldMeters / 2 + Math.cos(ang) * rad;
      const tz = worldMeters / 2 + Math.sin(ang) * rad;
      if (tx > -pad && tx < worldMeters + pad && tz > -pad && tz < worldMeters + pad) continue;
      const sc = 1.25 + (i % 4) * 0.22;
      dummy.position.set(tx, 1.9 * sc, tz);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(ti++, dummy.matrix);

      dummy.position.set(tx, 5.2 * sc, tz);
      dummy.scale.set(sc * 1.1, sc * 1.35, sc * 1.1);
      dummy.updateMatrix();
      pines.setMatrixAt(pci, dummy.matrix);
      _color.set(i % 2 === 0 ? '#2E6A34' : '#3A7B3E');
      pines.setColorAt(pci, _color);
      pci++;
    }

    trunks.count = ti;
    roundCrowns.count = rci;
    pines.count = pci;
    trunks.instanceMatrix.needsUpdate = true;
    roundCrowns.instanceMatrix.needsUpdate = true;
    pines.instanceMatrix.needsUpdate = true;
    if (roundCrowns.instanceColor) roundCrowns.instanceColor.needsUpdate = true;
    if (pines.instanceColor) pines.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    roundCrowns.computeBoundingSphere();
    pines.computeBoundingSphere();
    trunks.castShadow = !this.isSoftwareGl;
    roundCrowns.castShadow = !this.isSoftwareGl;
    pines.castShadow = !this.isSoftwareGl;
    this.worldGroup.add(trunks, roundCrowns, pines);

    if (bushes.length > 0) {
      const bushMesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.15, 0), leafMat, bushes.length);
      for (let i = 0; i < bushes.length; i++) {
        const bu = bushes[i];
        const sc = clampNum((bu.r * SCALE_3D) / 1.35, 0.7, 1.4);
        dummy.position.set(bu.x * SCALE_3D, 0.7 * sc, bu.y * SCALE_3D);
        dummy.scale.set(sc * 1.15, sc * 0.72, sc * 1.15);
        dummy.rotation.set(0, i * 0.9, 0);
        dummy.updateMatrix();
        bushMesh.setMatrixAt(i, dummy.matrix);
        _color.set(bu.color);
        bushMesh.setColorAt(i, _color);
      }
      bushMesh.instanceMatrix.needsUpdate = true;
      if (bushMesh.instanceColor) bushMesh.instanceColor.needsUpdate = true;
      bushMesh.computeBoundingSphere();
      this.worldGroup.add(bushMesh);
    }

    // 8. Streetlamps at road intersections (warm glow at night!)
    const poleGeo = new THREE.CylinderGeometry(0.14, 0.2, 7.6, 6);
    const poleMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.7 });
    const bulbGeo = new THREE.SphereGeometry(0.45, 8, 8);
    const lampCount = ROAD_CENTERS.length * ROAD_CENTERS.length;
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampCount);
    const bulbs = new THREE.InstancedMesh(bulbGeo, this.lampBulbMat, lampCount);
    let li = 0;
    for (const rx of ROAD_CENTERS) {
      for (const rz of ROAD_CENTERS) {
        const lx = rx * SCALE_3D + roadWm * 0.56;
        const lz = rz * SCALE_3D + roadWm * 0.56;
        dummy.position.set(lx, 3.8, lz);
        dummy.scale.setScalar(1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        poles.setMatrixAt(li, dummy.matrix);
        dummy.position.set(lx, 7.75, lz);
        dummy.updateMatrix();
        bulbs.setMatrixAt(li, dummy.matrix);
        li++;
      }
    }
    poles.instanceMatrix.needsUpdate = true;
    bulbs.instanceMatrix.needsUpdate = true;
    poles.computeBoundingSphere();
    bulbs.computeBoundingSphere();
    this.worldGroup.add(poles, bulbs);

    // 9. Safe zone green rings
    for (const sz of world.safeZones) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(sz.r * SCALE_3D - 0.35, sz.r * SCALE_3D, 32),
        new THREE.MeshBasicMaterial({ color: '#4ADE80', side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(sz.x * SCALE_3D, 0.28, sz.y * SCALE_3D);
      this.worldGroup.add(ring);
    }

    // 10. Shop, Clothes, Card Shack & Home Treehouse beacons!
    this.shopBeacon = this.createBeacon('#38BDF8', 2.2);
    this.shopBeacon.position.set(world.shopStation.x * SCALE_3D, 0.2, world.shopStation.y * SCALE_3D);
    this.worldGroup.add(this.shopBeacon);

    for (const st of world.stores) {
      if (st.id === 'store_weapons') continue; // covered by shopBeacon
      const sb = this.createBeacon(st.color, st.kind === 'treehouse' ? 2.4 : 2.1);
      sb.position.set(st.x * SCALE_3D, 0.2, st.y * SCALE_3D);
      this.worldGroup.add(sb);
      this.storeBeacons.set(st.id, sb);
    }

    // 10b. Friendly Trader NPCs standing in glowing rings across the blocks
    for (const tr of world.traders) {
      const rig = buildCharacter3D({
        shirtColor: tr.shirtColor,
        skinColor: tr.skinColor,
        hairColor: tr.hairColor,
        hatColor: tr.hatColor,
        scale: 1.06,
        shadowTex: this.shadowTex,
        showHpBar: false,
      });
      rig.root.position.set(tr.x * SCALE_3D, 0, tr.y * SCALE_3D);
      rig.root.rotation.y = -tr.angle;
      this.dynamicGroup.add(rig.root);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.5, 1.95, 24),
        new THREE.MeshBasicMaterial({ color: '#C084FC', side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(tr.x * SCALE_3D, 0.16, tr.y * SCALE_3D);
      this.dynamicGroup.add(ring);

      this.traderRigs.set(tr.id, { rig, ring });
    }

    // 11. Mission start beacons
    for (const m of world.missions) {
      const bg = this.createBeacon(m.color, 2.3);
      bg.position.set(m.startX * SCALE_3D, 0.2, m.startY * SCALE_3D);
      this.worldGroup.add(bg);
      this.missionBeacons.set(m.id, bg);
    }

    // 12. Vehicles, props & pickups
    for (const v of world.vehicles) {
      const vg = buildVehicle3D(v.type, v.color, v.accent, this.shadowTex);
      this.dynamicGroup.add(vg);
      this.vehicleGroups.set(v.id, vg);
    }
    for (const p of world.props) {
      const pg = buildProp3D(p);
      this.dynamicGroup.add(pg);
      this.propGroups.set(p.id, pg);
    }
    for (const pk of world.pickups) {
      const pkg = buildPickup3D(pk);
      this.dynamicGroup.add(pkg);
      this.pickupGroups.set(pk.id, pkg);
    }
  }

  private getOrCreateNpcRig(npc: Npc): CharacterRig {
    const existing = this.npcRigs.get(npc.id);
    const cachedRole = this.npcRoleCache.get(npc.id);
    if (existing && cachedRole === npc.role) return existing;
    if (existing) {
      this.dynamicGroup.remove(existing.root);
    }
    const scale = npc.role === 'captain' ? 1.24 : npc.role === 'parent' ? 1.18 : 1.0;
    const rig = buildCharacter3D({
      shirtColor: npc.color,
      skinColor: npc.skinColor,
      hairColor: npc.hairColor,
      hatColor: npc.hatColor,
      role: npc.role,
      scale,
      shadowTex: this.shadowTex,
      showHpBar: true,
    });
    if (npc.weapon) {
      rig.weaponMeshes[npc.weapon].visible = true;
    }
    this.dynamicGroup.add(rig.root);
    this.npcRigs.set(npc.id, rig);
    this.npcRoleCache.set(npc.id, npc.role);
    return rig;
  }

  public render(state: RenderFrameState): void {
    this.syncWorld(state.world);

    // 1. Dynamic day/night sky, sun/moon, lighting, windows & streetlamps
    this.updateAtmosphere(state);

    // 2. Player character rig, live appearance & ride positioning
    const appKey = JSON.stringify(state.appearance);
    if (appKey !== this.lastAppearanceKey) {
      this.lastAppearanceKey = appKey;
      applyPlayerAppearance(this.playerRig, state.appearance);
    }

    const p = state.player;
    const px = p.x * SCALE_3D;
    const pz = p.y * SCALE_3D;
    const py = p.airZ * SCALE_3D;
    const activeVeh = p.vehicleId ? state.world.vehicles.find((v) => v.id === p.vehicleId) : null;

    this.playerRig.root.position.set(px, py + (activeVeh ? (activeVeh.type === 'bike' ? 0.55 : 0.25) : 0), pz);
    this.playerRig.root.rotation.y = state.previewCharacter ? state.elapsed * 0.7 : -p.aimAngle;
    this.playerRig.shadow.position.y = -py + 0.05;
    this.playerRig.body.scale.set(1.04 * p.squashX, 1.04 * p.squashY, 1.04 * p.squashX);

    const speedMag = Math.hypot(p.vx, p.vy);
    const swing = activeVeh ? 0.2 : Math.sin(p.walkCycle) * Math.min(0.68, speedMag / 160);
    this.playerRig.leftLeg.rotation.z = swing;
    this.playerRig.rightLeg.rotation.z = -swing;
    this.playerRig.leftArm.rotation.z = -swing * 0.7;
    this.playerRig.rightArm.rotation.z = Math.PI * 0.48 - p.recoil * 0.3;
    for (const w of ['slingshot', 'watergun', 'nerf'] as WeaponId[]) {
      this.playerRig.weaponMeshes[w].visible = p.weapon === w;
    }
    this.playerRig.shirtMat.emissive.set(p.hitFlash > 0 ? '#FFFFFF' : '#000000');
    this.playerRig.shirtMat.emissiveIntensity = p.hitFlash > 0 ? 0.7 : 0;

    // 3. Vehicles
    for (const v of state.world.vehicles) {
      const vg = this.vehicleGroups.get(v.id);
      if (!vg) continue;
      vg.position.set(v.x * SCALE_3D, v.airZ * SCALE_3D, v.y * SCALE_3D);
      vg.rotation.y = -v.angle;
    }

    // 4. NPCs (kids & glowing-eyed zombies!)
    const seenIds = new Set<string>();
    for (const npc of state.world.npcs) {
      seenIds.add(npc.id);
      const rig = this.getOrCreateNpcRig(npc);
      const alive = npc.state !== 'soaked_out';
      rig.root.visible = alive;
      if (!alive) continue;

      const d2 = (npc.x - p.x) ** 2 + (npc.y - p.y) ** 2;
      if (d2 > 2200 * 2200) {
        rig.root.visible = false;
        continue;
      }

      rig.root.position.set(npc.x * SCALE_3D, 0, npc.y * SCALE_3D);
      rig.root.rotation.y = -npc.angle;
      const nSwing = Math.sin(npc.walkCycle) * 0.55;
      rig.leftLeg.rotation.z = nSwing;
      rig.rightLeg.rotation.z = -nSwing;
      if (npc.role === 'zombie') {
        rig.leftArm.rotation.z = Math.PI * 0.48 + Math.sin(state.elapsed * 4 + npc.walkCycle) * 0.14;
        rig.rightArm.rotation.z = Math.PI * 0.48 - Math.sin(state.elapsed * 4 + npc.walkCycle) * 0.14;
        rig.body.rotation.z = -0.14;
      } else {
        rig.leftArm.rotation.z = -nSwing * 0.6;
        rig.rightArm.rotation.z = npc.weapon ? Math.PI * 0.45 : nSwing * 0.6;
        rig.body.rotation.z = 0;
      }

      rig.shirtMat.emissive.set(npc.hitFlash > 0 ? '#FFFFFF' : '#000000');
      rig.shirtMat.emissiveIntensity = npc.hitFlash > 0 ? 0.8 : 0;

      if (rig.hpBarBg && rig.hpBarFill) {
        const damaged = npc.hp < npc.maxHp;
        rig.hpBarBg.visible = damaged;
        rig.hpBarFill.visible = damaged;
        if (damaged) {
          const pct = clampNum(npc.hp / npc.maxHp, 0.01, 1);
          rig.hpBarFill.scale.x = pct;
          rig.hpBarBg.lookAt(this.camera.position);
          rig.hpBarFill.lookAt(this.camera.position);
        }
      }
    }

    // Remove despawned NPC rigs
    for (const [id, rig] of this.npcRigs.entries()) {
      if (!seenIds.has(id)) {
        this.dynamicGroup.remove(rig.root);
        this.npcRigs.delete(id);
        this.npcRoleCache.delete(id);
      }
    }

    // 5. Props
    for (const prop of state.world.props) {
      const pg = this.propGroups.get(prop.id);
      if (!pg) continue;
      pg.visible = !prop.broken && !prop.delivered;
      if (!pg.visible) continue;
      pg.position.set(prop.x * SCALE_3D, 0, prop.y * SCALE_3D);
      pg.rotation.y = -prop.angle;
      pg.rotation.z = prop.knocked ? Math.PI * 0.46 : 0;
    }

    // 6. Pickups (dynamically create meshes for dropped coins / shiny Sports Cards!)
    for (const pk of state.world.pickups) {
      let pkg = this.pickupGroups.get(pk.id);
      if (!pkg) {
        pkg = buildPickup3D(pk);
        this.dynamicGroup.add(pkg);
        this.pickupGroups.set(pk.id, pkg);
      }
      pkg.visible = !pk.collected;
      if (!pkg.visible) continue;
      pkg.position.set(
        pk.x * SCALE_3D,
        Math.sin(state.elapsed * 3.5 + pk.bobPhase) * 0.28 + 0.12,
        pk.y * SCALE_3D
      );
      pkg.rotation.y = state.elapsed * (pk.kind === 'card' ? 2.8 : 2.2) + pk.bobPhase;
    }

    // 6b. Friendly Traders idle wave + face player when close!
    for (const tr of state.world.traders) {
      const entry = this.traderRigs.get(tr.id);
      if (!entry) continue;
      const dx = p.x - tr.x;
      const dy = p.y - tr.y;
      const d = Math.hypot(dx, dy);
      entry.rig.root.rotation.y = d < 240 ? -Math.atan2(dy, dx) : -tr.angle;
      entry.rig.leftArm.rotation.z = Math.PI * 0.78 + Math.sin(state.elapsed * 4.5 + tr.x) * 0.25;
      const pulse = 1 + Math.sin(state.elapsed * 3.2 + tr.y) * 0.08;
      entry.ring.scale.setScalar(pulse);
    }

    // 7. Projectiles
    for (let i = 0; i < this.projMeshes.length; i++) {
      const src = state.projectiles[i];
      const mesh = this.projMeshes[i];
      if (!src || !src.active) {
        mesh.visible = false;
        continue;
      }
      mesh.visible = true;
      mesh.position.set(src.x * SCALE_3D, Math.max(0.25, src.z * SCALE_3D + 1.05), src.y * SCALE_3D);
      const sc = clampNum((src.r * SCALE_3D) / 0.26, 0.7, 2.2);
      mesh.scale.setScalar(sc);
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.color.set(src.color);
      mat.emissive.set(src.color);
    }

    // 8. Particles
    for (let i = 0; i < this.partMeshes.length; i++) {
      const src = state.particles[i];
      const mesh = this.partMeshes[i];
      if (!src || !src.active || src.kind === 'puddle') {
        mesh.visible = false;
        continue;
      }
      mesh.visible = true;
      mesh.position.set(src.x * SCALE_3D, Math.max(0.18, src.z * SCALE_3D + 0.5), src.y * SCALE_3D);
      mesh.rotation.set(src.angle, src.angle * 0.7, 0);
      const sc = clampNum((src.r * SCALE_3D) / 0.22, 0.35, 2.4);
      mesh.scale.setScalar(sc);
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.color.set(src.color);
      mat.opacity = clampNum(src.alpha * (src.life / Math.max(0.01, src.maxLife)), 0, 1);
    }

    // 9. Floating text sprites
    let ti = 0;
    for (let i = 0; i < state.floatingTexts.length && ti < this.textSprites.length; i++) {
      const ft = state.floatingTexts[i];
      if (!ft.active) continue;
      const slot = this.textSprites[ti++];
      if (slot.lastText !== ft.text + ft.color) {
        slot.lastText = ft.text + ft.color;
        slot.ctx.clearRect(0, 0, 256, 64);
        slot.ctx.font = '800 32px "Bricolage Grotesque", system-ui, sans-serif';
        slot.ctx.textAlign = 'center';
        slot.ctx.textBaseline = 'middle';
        slot.ctx.lineWidth = 7;
        slot.ctx.strokeStyle = '#0F172A';
        slot.ctx.strokeText(ft.text, 128, 32);
        slot.ctx.fillStyle = ft.color;
        slot.ctx.fillText(ft.text, 128, 32);
        slot.tex.needsUpdate = true;
      }
      slot.sprite.visible = true;
      slot.sprite.position.set(ft.x * SCALE_3D, 3.6 + (1 - ft.life / Math.max(0.01, ft.maxLife)) * 2.1, ft.y * SCALE_3D);
      slot.sprite.scale.set(5.2 * ft.scale, 1.3 * ft.scale, 1);
      (slot.sprite.material as THREE.SpriteMaterial).opacity = clampNum(ft.life / Math.max(0.01, ft.maxLife), 0, 1);
    }
    for (; ti < this.textSprites.length; ti++) {
      this.textSprites[ti].sprite.visible = false;
    }

    // 10. Mission start beacons & active checkpoints
    for (const m of state.world.missions) {
      const bg = this.missionBeacons.get(m.id);
      if (!bg) continue;
      const show = !state.activeMission && !state.completedMissions.has(m.id);
      bg.visible = show;
      if (show) {
        const d = bg.getObjectByName('diamond');
        if (d) {
          d.rotation.y = state.elapsed * 2.4;
          d.position.y = 4.5 + Math.sin(state.elapsed * 3) * 0.5;
        }
      }
    }
    this.shopBeacon.visible = true;
    const shopD = this.shopBeacon.getObjectByName('diamond');
    if (shopD) shopD.rotation.y = -state.elapsed * 2;
    for (const sb of this.storeBeacons.values()) {
      const sd = sb.getObjectByName('diamond');
      if (sd) {
        sd.rotation.y = state.elapsed * 2.1;
        sd.position.y = 4.4 + Math.sin(state.elapsed * 3.2) * 0.45;
      }
    }

    let cpi = 0;
    if (state.activeMission) {
      for (const cp of state.activeMission.checkpoints) {
        if (cp.done || cpi >= this.checkpointMeshes.length) continue;
        const cg = this.checkpointMeshes[cpi++];
        cg.visible = true;
        cg.position.set(cp.x * SCALE_3D, 0.22, cp.y * SCALE_3D);
        const d = cg.getObjectByName('diamond');
        if (d) {
          d.rotation.y = state.elapsed * 3.2;
          d.position.y = 4.4 + Math.sin(state.elapsed * 4) * 0.5;
        }
      }
    }
    for (; cpi < this.checkpointMeshes.length; cpi++) {
      this.checkpointMeshes[cpi].visible = false;
    }

    // 11. 3D auto-aim lock-on ring
    if (state.lockedTarget && state.phase === 'playing') {
      this.lockRing.visible = true;
      this.lockRing.position.set(state.lockedTarget.x * SCALE_3D, 0.16, state.lockedTarget.y * SCALE_3D);
      const pulse = 1 + Math.sin(state.elapsed * 9) * 0.12;
      this.lockRing.scale.setScalar(pulse);
    } else {
      this.lockRing.visible = false;
    }

    // 11b. 3D Mission Guide Arrow hovering near player pointing to next mission/checkpoint
    if (state.guideTarget && state.phase === 'playing' && !state.previewCharacter) {
      const dx = state.guideTarget.x * SCALE_3D - px;
      const dz = state.guideTarget.y * SCALE_3D - pz;
      const d = Math.hypot(dx, dz);
      if (d > 5.5) {
        const ang = Math.atan2(dz, dx);
        this.guideArrow.visible = true;
        this.guideArrow.position.set(
          px + Math.cos(ang) * 3.1,
          py + 2.8 + Math.sin(state.elapsed * 5) * 0.25,
          pz + Math.sin(ang) * 3.1
        );
        this.guideArrow.rotation.y = -ang;
        const m = (this.guideArrow.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial;
        m.color.set(state.guideTarget.color);
        m.emissive.set(state.guideTarget.color);
      } else {
        this.guideArrow.visible = false;
      }
    } else {
      this.guideArrow.visible = false;
    }

    // 12. Update 3D Camera (Street behind-the-back / Angled 3/4 / Top-down / Title orbit)
    this.updateCamera(state, px, py, pz);

    // Move shadow-casting directional sun along with player so shadows stay razor-sharp across all 16 blocks!
    this.sunLight.target.position.set(px, 0, pz);
    const sunOffX = Math.cos(state.dayProgress * Math.PI * 2) * 70;
    this.sunLight.position.set(px + sunOffX + 26, 92, pz + 42);
    this.sunMesh.position.set(px + sunOffX * 2.2, 130, pz - 160);
    this.moonMesh.position.set(px - sunOffX * 1.8, 125, pz - 165);

    this.nightLampLight.position.set(px, 5.5, pz);
    this.nightLampLight.intensity = state.isNight ? 2.4 : 0;

    this.renderer.render(this.scene, this.camera);
  }

  private updateAtmosphere(state: RenderFrameState): void {
    const dp = state.dayProgress;
    // 50% Day (0.0..0.5), 50% Night (0.5..1.0) -> switches every 12 minutes at dt / 1440!
    let nightMix = 0;
    let duskMix = 0;
    if (dp >= 0.54 && dp <= 0.96) {
      nightMix = 1;
    } else if (dp >= 0.46 && dp < 0.54) {
      const t = (dp - 0.46) / 0.08;
      duskMix = Math.sin(t * Math.PI);
      nightMix = t;
    } else if (dp > 0.96 || dp < 0.04) {
      const wrapped = dp > 0.96 ? dp - 0.96 : dp + 0.04;
      const t = wrapped / 0.08;
      duskMix = Math.sin(t * Math.PI) * 0.7;
      nightMix = 1 - t;
    }

    _color.copy(_daySky).lerp(_nightSky, nightMix);
    if (duskMix > 0.01) _color.lerp(_duskSky, duskMix * 0.55);
    (this.scene.background as THREE.Color).copy(_color);
    this.fog.color.copy(_color);
    this.fog.density = state.cameraView === 'topdown' ? 0.0022 : lerpNum(0.0046, 0.0072, nightMix);

    this.sunLight.color.copy(_daySun).lerp(_nightMoon, nightMix);
    if (duskMix > 0.01) this.sunLight.color.lerp(_duskSun, duskMix * 0.6);
    this.sunLight.intensity = lerpNum(1.9, 0.72, nightMix);

    this.hemiLight.color.copy(_dayHemiSky).lerp(_nightHemiSky, nightMix);
    this.hemiLight.groundColor.copy(_dayHemiGround).lerp(_nightHemiGround, nightMix);
    this.hemiLight.intensity = lerpNum(0.88, 0.55, nightMix);

    this.sunMesh.visible = nightMix < 0.85;
    this.moonMesh.visible = nightMix > 0.35;

    const glow = nightMix > 0.35 ? nightMix : 0;
    this.lampBulbMat.emissiveIntensity = 0.1 + glow * 2.4;
    for (const wm of this.windowMats) {
      wm.emissiveIntensity = glow * 1.15;
    }
  }

  private updateCamera(state: RenderFrameState, px: number, py: number, pz: number): void {
    const dt = Math.min(state.dt, 0.05);

    if (state.previewCharacter) {
      // Crisp close-up wardrobe preview centered on your spinning 3D kid!
      _v3A.set(px + 2.2, py + 2.1, pz + 4.8);
      _v3B.set(px + 1.25, py + 1.25, pz);
    } else if (state.phase === 'title') {
      // Sweeping sunlit 3D neighborhood showcase orbiting Adams Block!
      const orbitAng = state.elapsed * 0.14;
      _v3A.set(px + Math.cos(orbitAng) * 30, 13.5, pz + Math.sin(orbitAng) * 30);
      _v3B.set(px, 2.5, pz);
    } else if (state.cameraView === 'street') {
      // TRUE 3D behind-the-back street-level chase camera!
      const backX = -Math.cos(state.streetYaw);
      const backZ = -Math.sin(state.streetYaw);
      const distBack = 11.4;
      const height = 4.5;
      _v3A.set(px + backX * distBack, py + height, pz + backZ * distBack);
      _v3B.set(px + Math.cos(state.streetYaw) * 9.5, py + 2.0, pz + Math.sin(state.streetYaw) * 9.5);
    } else if (state.cameraView === 'angled') {
      // Classic 3/4 elevated 3D chase camera
      _v3A.set(px, py + 17.5, pz + 24.5);
      _v3B.set(px, py + 1.0, pz);
    } else {
      // High overhead 3D GTA Top-Down camera
      _v3A.set(px, py + 48, pz + 6.5);
      _v3B.set(px, py, pz);
    }

    if (!this.camInitialized) {
      this.camPos.copy(_v3A);
      this.camLook.copy(_v3B);
      this.camInitialized = true;
    } else {
      const k = state.cameraView === 'street' ? 7.5 : 8.5;
      this.camPos.x = THREE.MathUtils.damp(this.camPos.x, _v3A.x, k, dt);
      this.camPos.y = THREE.MathUtils.damp(this.camPos.y, _v3A.y, k, dt);
      this.camPos.z = THREE.MathUtils.damp(this.camPos.z, _v3A.z, k, dt);
      this.camLook.x = THREE.MathUtils.damp(this.camLook.x, _v3B.x, k * 1.15, dt);
      this.camLook.y = THREE.MathUtils.damp(this.camLook.y, _v3B.y, k * 1.15, dt);
      this.camLook.z = THREE.MathUtils.damp(this.camLook.z, _v3B.z, k * 1.15, dt);
    }

    const sh = state.shake > 0 ? state.shake * 0.04 : 0;
    this.camera.position.set(
      this.camPos.x + (sh ? (Math.random() - 0.5) * sh : 0),
      this.camPos.y + (sh ? (Math.random() - 0.5) * sh : 0),
      this.camPos.z
    );
    this.camera.lookAt(this.camLook);
  }

  public dispose(): void {
    window.clearTimeout(this.syncFrameId);
    this.renderer.dispose();
  }
}

function clampNum(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
