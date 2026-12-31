import * as THREE from 'three';
import { RARITY_COLORS } from './catalog';
import type { Building, NpcRole, Pickup, PlayerAppearance, Prop, VehicleType, WeaponId } from './types';

export const SCALE_3D = 0.08;

export function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(15, 23, 42, 0.45)');
  g.addColorStop(0.6, 'rgba(15, 23, 42, 0.18)');
  g.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAsphaltTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#3B424D';
  ctx.fillRect(0, 0, 128, 128);
  let seed = 1337;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 600; i++) {
    const v = 50 + Math.floor(rnd() * 34);
    ctx.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
    ctx.fillRect(Math.floor(rnd() * 128), Math.floor(rnd() * 128), 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createGrassTexture(lawn: string, stripe: string, maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = lawn;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = stripe;
  for (let x = 0; x < 128; x += 32) {
    ctx.fillRect(x, 0, 16, 128);
  }
  // subtle grass speckles
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 120; i++) {
    ctx.fillRect((i * 37) % 128, (i * 53) % 128, 2, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createSidewalkTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#D9D5C9';
  ctx.fillRect(0, 0, 64, 64);
  ctx.strokeStyle = '#B8B2A2';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 62, 62);
  ctx.beginPath();
  ctx.moveTo(32, 0);
  ctx.lineTo(32, 64);
  ctx.moveTo(0, 32);
  ctx.lineTo(64, 32);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createRoofTexture(baseColor: string, maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  for (let y = 0; y < 128; y += 16) {
    ctx.fillRect(0, y, 128, 2);
    const off = (y / 16) % 2 === 0 ? 0 : 12;
    for (let x = off; x < 128; x += 24) {
      ctx.fillRect(x, y, 1.5, 16);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createCardboardTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#C99863';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(110,68,28,0.18)';
  for (let x = 0; x < 128; x += 6) {
    ctx.fillRect(x, 0, 2, 128);
  }
  // Packing tape strips
  ctx.fillStyle = '#E8D5B0';
  ctx.fillRect(0, 54, 128, 12);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createWaterTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2BB5E8';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(255,255,255,0.32)';
  ctx.lineWidth = 2;
  for (let y = 16; y < 128; y += 28) {
    ctx.beginPath();
    for (let x = 0; x <= 128; x += 8) {
      const yy = y + Math.sin((x / 128) * Math.PI * 2) * 5;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createSignTexture(
  text: string,
  bg = '#FFFDF5',
  fg = '#1E293B',
  border = '#1E293B'
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 54px "Bricolage Grotesque", system-ui, sans-serif';
  ctx.fillText(text, 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAwningTexture(colorA: string, colorB = '#FFFDF5'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  for (let x = 0; x < 128; x += 32) {
    ctx.fillStyle = colorA;
    ctx.fillRect(x, 0, 16, 64);
    ctx.fillStyle = colorB;
    ctx.fillRect(x + 16, 0, 16, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface BuildingBuildResult {
  group: THREE.Group;
  windowMats: THREE.MeshStandardMaterial[];
}

export function buildBuilding3D(
  b: Building,
  maxAniso: number,
  sharedRoofTexCache: Map<string, THREE.CanvasTexture>,
  cardboardTex: THREE.CanvasTexture
): BuildingBuildResult {
  const group = new THREE.Group();
  const windowMats: THREE.MeshStandardMaterial[] = [];

  const w = b.w * SCALE_3D;
  const d = b.h * SCALE_3D;
  const cx = (b.x + b.w / 2) * SCALE_3D;
  const cz = (b.y + b.h / 2) * SCALE_3D;
  group.position.set(cx, 0, cz);

  const getRoofTex = (col: string) => {
    let t = sharedRoofTexCache.get(col);
    if (!t) {
      t = createRoofTexture(col, maxAniso);
      sharedRoofTexCache.set(col, t);
    }
    return t;
  };

  const makeWindowMat = (tint = '#8DD3F5') => {
    const m = new THREE.MeshStandardMaterial({
      color: tint,
      roughness: 0.14,
      metalness: 0.3,
      emissive: new THREE.Color('#FFD166'),
      emissiveIntensity: 0,
    });
    windowMats.push(m);
    return m;
  };

  if (b.kind === 'ice_cream_truck') {
    // Box van body
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.96, 3.6, d * 0.88),
      new THREE.MeshStandardMaterial({ color: '#FFF8F0', roughness: 0.35, metalness: 0.08 })
    );
    body.position.y = 2.4;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Pink & teal stripe bands
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.97, 0.85, d * 0.9),
      new THREE.MeshStandardMaterial({ color: '#EC4899', roughness: 0.45 })
    );
    stripe.position.y = 1.65;
    group.add(stripe);

    // Windshield cab front (+X)
    const wind = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 1.35, d * 0.72),
      makeWindowMat('#7DD3FC')
    );
    wind.position.set(w * 0.48, 3.0, 0);
    group.add(wind);

    // Serving window on south side (+Z)
    const serve = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.45, 1.3, 0.18),
      makeWindowMat('#FEF08A')
    );
    serve.position.set(-w * 0.06, 2.75, d * 0.44);
    group.add(serve);

    // Striped canopy over serving window
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.5, 0.18, 1.1),
      new THREE.MeshStandardMaterial({ map: createAwningTexture('#EC4899'), roughness: 0.65 })
    );
    canopy.position.set(-w * 0.06, 3.55, d * 0.5);
    canopy.rotation.x = 0.25;
    canopy.castShadow = true;
    group.add(canopy);

    // 4 wheels
    const wheelGeo = new THREE.CylinderGeometry(0.75, 0.75, 0.45, 14);
    wheelGeo.rotateX(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.88 });
    const hubMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.25, metalness: 0.8 });
    for (const [wx, wz] of [
      [-w * 0.3, -d * 0.44],
      [w * 0.28, -d * 0.44],
      [-w * 0.3, d * 0.44],
      [w * 0.28, d * 0.44],
    ]) {
      const tire = new THREE.Mesh(wheelGeo, wheelMat);
      tire.position.set(wx, 0.75, wz);
      tire.castShadow = true;
      group.add(tire);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.5, 10).rotateX(Math.PI / 2), hubMat);
      hub.position.set(wx, 0.75, wz);
      group.add(hub);
    }

    // Giant rooftop ice cream cone topper!
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.62, 1.6, 12),
      new THREE.MeshStandardMaterial({ color: '#D99B52', roughness: 0.8 })
    );
    cone.position.set(-w * 0.1, 4.9, 0);
    cone.rotation.z = Math.PI;
    cone.castShadow = true;
    group.add(cone);
    const scoop = new THREE.Mesh(
      new THREE.SphereGeometry(0.72, 12, 10),
      new THREE.MeshStandardMaterial({ color: '#F472B6', roughness: 0.5 })
    );
    scoop.position.set(-w * 0.1, 5.85, 0);
    scoop.castShadow = true;
    group.add(scoop);

    return { group, windowMats };
  }

  if (b.kind === 'fort_wall' || b.kind === 'fort_tower') {
    const h = b.kind === 'fort_tower' ? 6.2 : 3.2;
    const mat = new THREE.MeshStandardMaterial({
      map: cardboardTex,
      color: b.wallColor,
      roughness: 0.92,
    });
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    box.position.y = h / 2;
    box.castShadow = true;
    box.receiveShadow = true;
    group.add(box);

    // Battlement crenels along top
    const crenelMat = new THREE.MeshStandardMaterial({ color: '#B07B45', roughness: 0.9 });
    const count = Math.max(2, Math.floor(Math.max(w, d) / 2.2));
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count - 0.5;
      const cw = w >= d ? 1.1 : w * 0.9;
      const cd = w >= d ? d * 0.9 : 1.1;
      const cr = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.75, cd), crenelMat);
      cr.position.set(w >= d ? t * w * 0.88 : 0, h + 0.37, w >= d ? 0 : t * d * 0.88);
      cr.castShadow = true;
      group.add(cr);
    }

    if (b.kind === 'fort_tower') {
      // Red Rocket flag pole
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.1, 3.8, 8),
        new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.8 })
      );
      pole.position.y = h + 1.9;
      group.add(pole);
      const flag = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 1.2, 0.12),
        new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.65 })
      );
      flag.position.set(1.1, h + 3.1, 0);
      flag.castShadow = true;
      group.add(flag);
    }
    return { group, windowMats };
  }

  if (b.kind === 'greenhouse') {
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(w, 1.1, d),
      new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.85 })
    );
    base.position.y = 0.55;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.96, 3.6, d * 0.96),
      new THREE.MeshStandardMaterial({
        color: '#C7F9CC',
        transparent: true,
        opacity: 0.48,
        roughness: 0.12,
        metalness: 0.1,
      })
    );
    glass.position.y = 2.9;
    group.add(glass);

    const roof = new THREE.Mesh(
      new THREE.CylinderGeometry(d * 0.48, d * 0.48, w * 0.98, 12, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({
        color: '#A7F3D0',
        transparent: true,
        opacity: 0.5,
        roughness: 0.15,
      })
    );
    roof.rotation.z = Math.PI / 2;
    roof.rotation.x = Math.PI / 2;
    roof.position.y = 4.7;
    group.add(roof);

    // Frame mullions
    const frameMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.45, metalness: 0.4 });
    for (let i = -2; i <= 2; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.7, d * 0.98), frameMat);
      bar.position.set((i / 2.2) * (w / 2), 2.9, 0);
      group.add(bar);
    }
    return { group, windowMats };
  }

  if (b.kind === 'treehouse') {
    const legMat = new THREE.MeshStandardMaterial({ color: '#6D4C2F', roughness: 0.9 });
    const railMat = new THREE.MeshStandardMaterial({ color: '#9C6B3B', roughness: 0.85 });
    const deckMat = new THREE.MeshStandardMaterial({ color: '#8C6239', roughness: 0.84 });

    // Thick living oak trunk supporting the clubhouse!
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.45, 4.4, 10), new THREE.MeshStandardMaterial({ color: '#5C3D24', roughness: 0.95 }));
    trunk.position.set(-w * 0.28, 2.2, -d * 0.22);
    trunk.castShadow = true;
    group.add(trunk);

    // Big leafy canopy overhanging the roof
    const canopyMat = new THREE.MeshStandardMaterial({ color: '#3F7D2E', roughness: 0.86 });
    for (const [cx, cy, cz, cr] of [
      [-w * 0.34, 8.8, -d * 0.28, 3.2],
      [-w * 0.1, 9.6, -d * 0.32, 2.5],
      [-w * 0.42, 8.2, 0.2, 2.3],
    ]) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(cr, 1), canopyMat);
      puff.position.set(cx, cy, cz);
      puff.castShadow = true;
      group.add(puff);
    }

    // 4 sturdy support stilts
    for (const [lx, lz] of [
      [-w * 0.38, -d * 0.36],
      [w * 0.38, -d * 0.36],
      [-w * 0.38, d * 0.36],
      [w * 0.38, d * 0.36],
    ]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 3.7, 8), legMat);
      post.position.set(lx, 1.85, lz);
      post.castShadow = true;
      group.add(post);
    }

    // Wooden porch deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w * 1.12, 0.38, d * 1.12), deckMat);
    deck.position.y = 3.7;
    deck.castShadow = true;
    deck.receiveShadow = true;
    group.add(deck);

    // Porch railings around front & sides (leaving gap for front ladder)
    const railH = 0.82;
    const frontRailL = new THREE.Mesh(new THREE.BoxGeometry(w * 0.38, 0.14, 0.16), railMat);
    frontRailL.position.set(-w * 0.35, 3.7 + railH, d * 0.52);
    group.add(frontRailL);
    const frontRailR = frontRailL.clone();
    frontRailR.position.x = w * 0.35;
    group.add(frontRailR);
    for (const rx of [-w * 0.52, w * 0.52]) {
      const sRail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, d * 1.04), railMat);
      sRail.position.set(rx, 3.7 + railH, 0);
      group.add(sRail);
    }

    // Wooden ladder down front porch (+Z)
    for (const lx of [-0.65, 0.65]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.1, 8), railMat);
      rail.position.set(lx, 1.95, d * 0.56);
      rail.rotation.x = -0.14;
      rail.castShadow = true;
      group.add(rail);
    }
    for (let i = 0; i < 6; i++) {
      const rung = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.12), railMat);
      const ry = 0.55 + i * 0.62;
      rung.position.set(0, ry, d * 0.6 - i * 0.085);
      group.add(rung);
    }

    // Cozy clubhouse cabin
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.82, 3.3, d * 0.72),
      new THREE.MeshStandardMaterial({ color: '#B58352', roughness: 0.84 })
    );
    cabin.position.set(0, 5.55, -d * 0.06);
    cabin.castShadow = true;
    group.add(cabin);

    // Warm glowing window on front cabin wall
    const warmWin = makeWindowMat('#FDE047');
    warmWin.emissiveIntensity = 0.55;
    const winMesh = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.35, 0.18), warmWin);
    winMesh.position.set(w * 0.22, 5.7, d * 0.31);
    group.add(winMesh);

    // Cute clubhouse door
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.3, 0.18), new THREE.MeshStandardMaterial({ color: '#6D4C2F', roughness: 0.78 }));
    door.position.set(-w * 0.14, 5.05, d * 0.31);
    group.add(door);

    // Warm hanging porch lantern
    const lantern = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 10, 8),
      new THREE.MeshStandardMaterial({ color: '#FEF08A', emissive: new THREE.Color('#F59E0B'), emissiveIntensity: 1.8 })
    );
    lantern.position.set(w * 0.34, 4.95, d * 0.48);
    group.add(lantern);

    // 3 exterior trophy card display plaques mounted along the front porch!
    const plaqueColors = ['#38BDF8', '#C084FC', '#FACC15'];
    for (let i = 0; i < 3; i++) {
      const px = -w * 0.38 + i * (w * 0.16);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.86, 0.1), new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.5 }));
      frame.position.set(px, 4.35, d * 0.55);
      group.add(frame);
      const card = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.68, 0.12),
        new THREE.MeshStandardMaterial({ color: plaqueColors[i], emissive: new THREE.Color(plaqueColors[i]), emissiveIntensity: 0.4, roughness: 0.2, metalness: 0.6 })
      );
      card.position.set(px, 4.35, d * 0.56);
      group.add(card);
    }

    // Clubhouse pitched roof
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(w, d) * 0.74, 2.55, 4),
      new THREE.MeshStandardMaterial({ color: b.roofColor, roughness: 0.8 })
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.set(0, 8.45, -d * 0.06);
    roof.castShadow = true;
    group.add(roof);

    if (b.label) {
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(Math.min(w * 0.72, 6.2), 1.45),
        new THREE.MeshStandardMaterial({
          map: createSignTexture(b.label, '#FDE047', '#1E293B', '#78350F'),
          roughness: 0.5,
        })
      );
      sign.position.set(0, 7.25, d * 0.34);
      group.add(sign);
    }
    return { group, windowMats };
  }

  // Standard buildings: house, school, market, scoop, garage, shed
  const wallH =
    b.kind === 'school'
      ? 9.2
      : b.kind === 'market' || b.kind === 'scoop'
        ? 7.2
        : b.kind === 'garage'
          ? 5.0
          : b.kind === 'shed'
            ? 4.0
            : 6.4;

  // Foundation plinth so walls feel grounded on grass
  const foundation = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.4, 0.55, d + 0.4),
    new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.9 })
  );
  foundation.position.y = 0.27;
  foundation.receiveShadow = true;
  group.add(foundation);

  // Main wall block
  const wallMat = new THREE.MeshStandardMaterial({
    color: b.wallColor,
    roughness: 0.86,
    metalness: 0.02,
  });
  const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), wallMat);
  wallMesh.position.y = wallH / 2 + 0.45;
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  group.add(wallMesh);

  // Roof shape
  const roofMat = new THREE.MeshStandardMaterial({
    map: getRoofTex(b.roofColor),
    roughness: 0.84,
    metalness: 0.04,
  });
  if (b.kind === 'school' || b.kind === 'market' || b.kind === 'scoop') {
    const parapet = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.65, 0.85, d + 0.65),
      roofMat
    );
    parapet.position.y = wallH + 0.78;
    parapet.castShadow = true;
    parapet.receiveShadow = true;
    group.add(parapet);

    // Decorative roof edge trim
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.85, 0.26, d + 0.85),
      new THREE.MeshStandardMaterial({ color: b.trimColor, roughness: 0.55 })
    );
    trim.position.y = wallH + 1.25;
    group.add(trim);

    if (b.kind === 'school') {
      // Bell tower / clock cupola
      const tower = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 3.2, 3.4),
        new THREE.MeshStandardMaterial({ color: '#FFFDF5', roughness: 0.7 })
      );
      tower.position.y = wallH + 2.8;
      tower.castShadow = true;
      group.add(tower);
      const spire = new THREE.Mesh(
        new THREE.ConeGeometry(2.6, 2.8, 4),
        new THREE.MeshStandardMaterial({ color: '#1F6F4A', roughness: 0.7 })
      );
      spire.rotation.y = Math.PI / 4;
      spire.position.y = wallH + 5.7;
      spire.castShadow = true;
      group.add(spire);
    }
  } else {
    // Pitched hipped roof for houses, garages, sheds!
    const roofH = Math.min(4.6, Math.max(2.0, Math.min(w, d) * 0.34));
    const prism = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(w, d) * 0.76, roofH, 4),
      roofMat
    );
    prism.rotation.y = Math.PI / 4;
    prism.scale.set((w + 1.3) / (Math.max(w, d) * 1.07), 1, (d + 1.3) / (Math.max(w, d) * 1.07));
    prism.position.y = wallH + 0.45 + roofH / 2 - 0.1;
    prism.castShadow = true;
    prism.receiveShadow = true;
    group.add(prism);

    // Chimney
    if (b.chimney) {
      const ch = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 2.8, 1.15),
        new THREE.MeshStandardMaterial({ color: '#9A4435', roughness: 0.9 })
      );
      ch.position.set(w * 0.25, wallH + 0.45 + roofH * 0.65, -d * 0.18);
      ch.castShadow = true;
      group.add(ch);
    }
  }

  // Doors & windows on front (+Z) AND back (-Z) sides so street view looks rich from every block!
  const doorMat = new THREE.MeshStandardMaterial({
    color: b.kind === 'market' || b.kind === 'scoop' ? '#1E293B' : '#7C4326',
    roughness: 0.72,
  });
  const winFrameMat = new THREE.MeshStandardMaterial({ color: '#FFFDF5', roughness: 0.6 });
  const wMat = makeWindowMat(b.kind === 'school' ? '#BAE6FD' : '#7DD3FC');

  for (const side of [1, -1]) {
    const fz = side * (d / 2 + 0.08);
    // Door
    const doorW = b.kind === 'garage' ? w * 0.56 : 1.75;
    const doorH = b.kind === 'garage' ? 3.2 : 3.0;
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(doorW, doorH, 0.22),
      b.kind === 'garage' ? new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.65 }) : doorMat
    );
    door.position.set(0, doorH / 2 + 0.45, fz);
    group.add(door);

    // Windows flanking the door
    const winCount = Math.max(2, Math.floor(w / 5.2));
    for (let i = 0; i < winCount; i++) {
      const wx = ((i + 0.5) / winCount - 0.5) * w * 0.84;
      if (Math.abs(wx) < doorW * 0.7) continue;
      const winW = b.kind === 'market' || b.kind === 'scoop' ? 2.6 : 1.7;
      const winH = b.kind === 'market' || b.kind === 'scoop' ? 2.4 : 1.85;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.3, winH + 0.3, 0.16), winFrameMat);
      frame.position.set(wx, Math.min(wallH * 0.56, 3.6) + 0.45, fz);
      group.add(frame);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(winW, winH, 0.22), wMat);
      pane.position.set(wx, Math.min(wallH * 0.56, 3.6) + 0.45, fz + side * 0.02);
      group.add(pane);
    }

    // Side awning on storefronts / houses with awningColor
    if (side === 1 && (b.awningColor || b.kind === 'market' || b.kind === 'scoop' || b.kind === 'school')) {
      const aw = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.72, 0.26, 2.0),
        new THREE.MeshStandardMaterial({
          map: createAwningTexture(b.awningColor || '#E11D48'),
          roughness: 0.72,
        })
      );
      aw.position.set(0, 4.1, d / 2 + 0.95);
      aw.rotation.x = 0.26;
      aw.castShadow = true;
      group.add(aw);
    }
  }

  // East/West side windows so turning corners looks detailed too!
  for (const xSide of [1, -1]) {
    const fx = xSide * (w / 2 + 0.08);
    if (d > 6) {
      for (const offset of [-d * 0.24, d * 0.24]) {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.0, 2.0), winFrameMat);
        frame.position.set(fx, 3.5, offset);
        group.add(frame);
        const pane = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.7, 1.7), wMat);
        pane.position.set(fx + xSide * 0.02, 3.5, offset);
        group.add(pane);
      }
    }
  }

  // Crisp storefront / building sign above awning
  if (b.label) {
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.min(w * 0.78, 9.5), 2.1),
      new THREE.MeshStandardMaterial({
        map: createSignTexture(
          b.label,
          b.kind === 'school' ? '#1F6F4A' : '#FFFDF5',
          b.kind === 'school' ? '#FFFDF5' : '#1E293B',
          b.trimColor || '#1E293B'
        ),
        roughness: 0.55,
      })
    );
    sign.position.set(0, Math.min(wallH - 0.5, 5.75), d / 2 + 0.22);
    group.add(sign);
  }

  return { group, windowMats };
}

export interface CharacterRig {
  root: THREE.Group;
  body: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftCalf?: THREE.Mesh;
  rightCalf?: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  lArmMesh?: THREE.Mesh;
  rArmMesh?: THREE.Mesh;
  head: THREE.Group;
  hatSlot: THREE.Group;
  glassesSlot: THREE.Group;
  topDetailSlot: THREE.Group;
  weaponMeshes: Record<WeaponId, THREE.Group>;
  shirtMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  shoeMat: THREE.MeshStandardMaterial;
  soleMat?: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  leftEyeMat: THREE.MeshStandardMaterial;
  rightEyeMat: THREE.MeshStandardMaterial;
  hpBarBg?: THREE.Mesh;
  hpBarFill?: THREE.Mesh;
  shadow: THREE.Mesh;
}

export function buildBlaster3D(weapon: WeaponId): THREE.Group {
  const g = new THREE.Group();
  if (weapon === 'slingshot') {
    const wood = new THREE.MeshStandardMaterial({ color: '#8C5225', roughness: 0.85 });
    const band = new THREE.MeshStandardMaterial({ color: '#FDE047', roughness: 0.55 });
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.42, 8), wood);
    handle.position.y = -0.1;
    g.add(handle);
    const prongL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.34, 8), wood);
    prongL.position.set(0.04, 0.16, -0.12);
    prongL.rotation.x = -0.4;
    g.add(prongL);
    const prongR = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.34, 8), wood);
    prongR.position.set(0.04, 0.16, 0.12);
    prongR.rotation.x = 0.4;
    g.add(prongR);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.36), band);
    strap.position.set(-0.02, 0.25, 0);
    g.add(strap);
  } else if (weapon === 'watergun') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.24, 0.2),
      new THREE.MeshStandardMaterial({ color: '#0EA5E9', roughness: 0.28, metalness: 0.08 })
    );
    body.position.set(0.28, 0.02, 0);
    g.add(body);
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.44, 10),
      new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.25, transparent: true, opacity: 0.9 })
    );
    tank.rotation.z = Math.PI / 2;
    tank.position.set(0.22, 0.24, 0);
    g.add(tank);
    const nozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.08, 0.22, 8),
      new THREE.MeshStandardMaterial({ color: '#F97316', roughness: 0.35 })
    );
    nozzle.rotation.z = -Math.PI / 2;
    nozzle.position.set(0.75, 0.04, 0);
    g.add(nozzle);
  } else {
    // Nerf blaster
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.26, 0.22),
      new THREE.MeshStandardMaterial({ color: '#F97316', roughness: 0.36 })
    );
    body.position.set(0.3, 0.02, 0);
    g.add(body);
    const barrel = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.16, 0.18),
      new THREE.MeshStandardMaterial({ color: '#1E3A8A', roughness: 0.42 })
    );
    barrel.position.set(0.68, 0.04, 0);
    g.add(barrel);
    const tip = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.16),
      new THREE.MeshStandardMaterial({ color: '#38BDF8', roughness: 0.3 })
    );
    tip.position.set(0.92, 0.04, 0);
    g.add(tip);
    const mag = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.3, 0.16),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.65 })
    );
    mag.position.set(0.25, -0.2, 0);
    g.add(mag);
  }
  return g;
}

export function buildCharacter3D(options: {
  shirtColor: string;
  hairColor: string;
  hatColor?: string;
  skinColor?: string;
  scale?: number;
  isPlayer?: boolean;
  role?: NpcRole;
  shadowTex: THREE.CanvasTexture;
  showHpBar?: boolean;
}): CharacterRig {
  const s = options.scale ?? 1;
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(s);
  root.add(body);

  // Soft grounded contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1 * s, 2.1 * s),
    new THREE.MeshBasicMaterial({ map: options.shadowTex, transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  root.add(shadow);

  const isZmb = options.role === 'zombie';
  const skinMat = new THREE.MeshStandardMaterial({
    color: isZmb ? '#74A13B' : options.skinColor ?? '#D9A077',
    roughness: 0.62,
    metalness: 0.02,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: options.shirtColor,
    roughness: 0.72,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: isZmb ? '#3F5D24' : '#334155',
    roughness: 0.82,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: options.isPlayer ? '#E11D48' : '#1E293B',
    roughness: 0.45,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: '#FFFDF5',
    roughness: 0.8,
  });

  // Sculpted rounded human legs (Capsule upper/thigh + optional bare calf when wearing shorts + rounded sneakers!)
  const legGeo = new THREE.CapsuleGeometry(0.145, 0.52, 6, 12);
  const calfGeo = new THREE.CapsuleGeometry(0.122, 0.28, 6, 10);
  const shoeUpperGeo = new THREE.SphereGeometry(0.16, 10, 8);
  const soleGeo = new THREE.CylinderGeometry(0.16, 0.17, 0.065, 10);

  const buildLeg = (zOff: number) => {
    const leg = new THREE.Mesh(legGeo, pantsMat);
    leg.position.set(0, 0.47, zOff);
    leg.castShadow = true;

    const calf = new THREE.Mesh(calfGeo, skinMat);
    calf.position.set(0, -0.17, 0);
    calf.visible = false;
    leg.add(calf);

    const shoe = new THREE.Mesh(shoeUpperGeo, shoeMat);
    shoe.scale.set(1.55, 0.72, 1.0);
    shoe.position.set(0.09, -0.35, 0);
    shoe.castShadow = true;
    leg.add(shoe);

    const sole = new THREE.Mesh(soleGeo, soleMat);
    sole.scale.set(1.52, 1, 1.02);
    sole.position.set(0.09, -0.43, 0);
    leg.add(sole);

    body.add(leg);
    return { leg, calf };
  };

  const leftBuilt = buildLeg(-0.19);
  const rightBuilt = buildLeg(0.19);
  const leftLeg = leftBuilt.leg;
  const rightLeg = rightBuilt.leg;
  const leftCalf = leftBuilt.calf;
  const rightCalf = rightBuilt.calf;

  // Rounded hips / pelvis bridge so legs join smoothly into torso
  const hips = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), pantsMat);
  hips.scale.set(0.76, 0.65, 1.12);
  hips.position.set(0, 0.84, 0);
  hips.castShadow = true;
  body.add(hips);

  // Tapered human torso (wider shoulders, slim athletic waist!)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.28, 0.78, 14), shirtMat);
  torso.scale.set(0.72, 1.0, 1.12);
  torso.position.set(0, 1.24, 0);
  torso.castShadow = true;
  body.add(torso);

  // Rounded chest / shoulder cap
  const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.56, 6, 12), shirtMat);
  shoulders.rotation.x = Math.PI / 2;
  shoulders.scale.set(0.95, 1.0, 0.9);
  shoulders.position.set(0, 1.54, 0);
  shoulders.castShadow = true;
  body.add(shoulders);

  const topDetailSlot = new THREE.Group();
  topDetailSlot.position.set(0, 1.24, 0);
  body.add(topDetailSlot);

  // Rounded kid backpack on the player (readable from behind!)
  if (options.isPlayer) {
    const pack = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.22, 0.34, 6, 10),
      new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.62 })
    );
    pack.scale.set(0.75, 1.0, 1.28);
    pack.position.set(-0.34, 1.28, 0);
    pack.castShadow = true;
    body.add(pack);
    const pocket = new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 10, 8),
      new THREE.MeshStandardMaterial({ color: '#0284C7', roughness: 0.55 })
    );
    pocket.scale.set(0.55, 0.9, 1.1);
    pocket.position.set(-0.48, 1.16, 0);
    body.add(pocket);
  }

  // Smooth rounded arms with hands
  const armGeo = new THREE.CapsuleGeometry(0.105, 0.44, 6, 10);
  const leftArm = new THREE.Group();
  leftArm.position.set(0, 1.52, -0.46);
  const lArmMesh = new THREE.Mesh(armGeo, shirtMat);
  lArmMesh.position.y = -0.25;
  lArmMesh.castShadow = true;
  leftArm.add(lArmMesh);
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), skinMat);
  lHand.position.y = -0.56;
  leftArm.add(lHand);
  body.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.05, 1.52, 0.46);
  const rArmMesh = new THREE.Mesh(armGeo, shirtMat);
  rArmMesh.position.y = -0.25;
  rArmMesh.castShadow = true;
  rightArm.add(rArmMesh);
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), skinMat);
  rHand.position.y = -0.56;
  rightArm.add(rHand);

  // Blaster mount on right hand
  const blasterMount = new THREE.Group();
  blasterMount.position.set(0.16, -0.54, 0);
  rightArm.add(blasterMount);

  const weaponMeshes: Record<WeaponId, THREE.Group> = {
    slingshot: buildBlaster3D('slingshot'),
    watergun: buildBlaster3D('watergun'),
    nerf: buildBlaster3D('nerf'),
  };
  for (const k of ['slingshot', 'watergun', 'nerf'] as WeaponId[]) {
    weaponMeshes[k].visible = options.isPlayer ? k === 'slingshot' : false;
    blasterMount.add(weaponMeshes[k]);
  }
  body.add(rightArm);

  // Slender neck connecting torso & sculpted head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.22, 10), skinMat);
  neck.position.set(0, 1.72, 0);
  body.add(neck);

  // Sculpted oval human head!
  const head = new THREE.Group();
  head.position.set(0, 2.04, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.35, 18, 14), skinMat);
  skull.scale.set(0.95, 1.05, 0.94);
  skull.castShadow = true;
  head.add(skull);

  // Cute rounded ears
  const earGeo = new THREE.SphereGeometry(0.085, 8, 8);
  const lEar = new THREE.Mesh(earGeo, skinMat);
  lEar.position.set(-0.02, 0.0, -0.32);
  lEar.scale.set(0.65, 1.05, 0.55);
  head.add(lEar);
  const rEar = lEar.clone();
  rEar.position.z = 0.32;
  head.add(rEar);

  // Subtle sculpted nose (+X front!)
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), skinMat);
  nose.position.set(0.33, -0.02, 0);
  head.add(nose);

  // Rounded hair cap hugging top & back of skull
  const hairMat = new THREE.MeshStandardMaterial({ color: options.hairColor, roughness: 0.78 });
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.365, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hair.scale.set(0.96, 1.05, 0.95);
  hair.position.set(-0.03, 0.04, 0);
  hair.rotation.z = 0.16;
  head.add(hair);

  const hatSlot = new THREE.Group();
  head.add(hatSlot);
  const glassesSlot = new THREE.Group();
  head.add(glassesSlot);

  if (options.hatColor && !options.isPlayer) {
    const capMat = new THREE.MeshStandardMaterial({ color: options.hatColor, roughness: 0.55 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.375, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), capMat);
    dome.scale.set(0.98, 0.96, 0.97);
    dome.position.y = 0.11;
    hatSlot.add(dome);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.31, 0.05, 12), capMat);
    brim.scale.set(1.1, 1, 0.96);
    brim.position.set(0.27, 0.16, 0);
    brim.rotation.z = -0.1;
    hatSlot.add(brim);
  }

  // Expressive rounded eyes (+X facing!)
  const leftEyeMat = new THREE.MeshStandardMaterial({
    color: isZmb ? '#FEF08A' : '#0F172A',
    emissive: new THREE.Color(isZmb ? '#EAB308' : '#000000'),
    emissiveIntensity: isZmb ? 2.2 : 0,
    roughness: 0.16,
  });
  const rightEyeMat = leftEyeMat.clone();
  const eyeGeo = new THREE.SphereGeometry(0.052, 8, 8);
  const lEye = new THREE.Mesh(eyeGeo, leftEyeMat);
  lEye.position.set(0.305, 0.055, -0.12);
  head.add(lEye);
  const rEye = new THREE.Mesh(eyeGeo, rightEyeMat);
  rEye.position.set(0.305, 0.055, 0.12);
  head.add(rEye);

  // Subtle smile / expression line
  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.075, 0.016, 6, 12, Math.PI * 0.72),
    new THREE.MeshBasicMaterial({ color: isZmb ? '#365314' : '#7C2D12' })
  );
  mouth.position.set(0.295, -0.11, 0);
  mouth.rotation.y = Math.PI / 2;
  mouth.rotation.z = isZmb ? Math.PI * 0.14 : Math.PI * 1.14;
  head.add(mouth);

  if (isZmb) {
    leftArm.rotation.z = Math.PI / 2;
    rightArm.rotation.z = Math.PI / 2;
  }

  body.add(head);

  let hpBarBg: THREE.Mesh | undefined;
  let hpBarFill: THREE.Mesh | undefined;
  if (options.showHpBar) {
    hpBarBg = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 0.22),
      new THREE.MeshBasicMaterial({ color: '#0F172A', side: THREE.DoubleSide })
    );
    hpBarBg.position.y = 2.9 * s;
    hpBarBg.visible = false;
    root.add(hpBarBg);
    hpBarFill = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 0.13),
      new THREE.MeshBasicMaterial({ color: '#EF4444', side: THREE.DoubleSide })
    );
    hpBarFill.position.set(0, 2.9 * s, 0.02);
    hpBarFill.visible = false;
    root.add(hpBarFill);
  }

  return {
    root,
    body,
    leftLeg,
    rightLeg,
    leftCalf,
    rightCalf,
    leftArm,
    rightArm,
    lArmMesh,
    rArmMesh,
    head,
    hatSlot,
    glassesSlot,
    topDetailSlot,
    weaponMeshes,
    shirtMat,
    pantsMat,
    shoeMat,
    soleMat,
    skinMat,
    leftEyeMat,
    rightEyeMat,
    hpBarBg,
    hpBarFill,
    shadow,
  };
}

function clearGroup(g: THREE.Group): void {
  while (g.children.length > 0) {
    const child = g.children[0];
    g.remove(child);
    if (child instanceof THREE.Mesh) {
      child.geometry?.dispose();
    }
  }
}

export function applyPlayerAppearance(rig: CharacterRig, app: PlayerAppearance): void {
  // 0. Diverse natural skin tone applied live!
  if (app.skinColor) {
    rig.skinMat.color.set(app.skinColor);
  }

  // 1. Shirt / Top base color & sleeve style
  rig.shirtMat.color.set(app.topColor);
  const armMat = app.topStyle === 'jersey' ? rig.skinMat : rig.shirtMat;
  if (rig.lArmMesh) rig.lArmMesh.material = armMat;
  if (rig.rArmMesh) rig.rArmMesh.material = armMat;

  clearGroup(rig.topDetailSlot);
  if (app.topStyle === 'jersey') {
    const trimMat = new THREE.MeshStandardMaterial({ color: '#FFFDF5', roughness: 0.6 });
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.34, 0.11, 14), trimMat);
    stripe.scale.set(0.74, 1, 1.13);
    stripe.position.y = 0.02;
    rig.topDetailSlot.add(stripe);

    const numCanvas = document.createElement('canvas');
    numCanvas.width = 64;
    numCanvas.height = 64;
    const nc = numCanvas.getContext('2d')!;
    nc.clearRect(0, 0, 64, 64);
    nc.fillStyle = '#FFFDF5';
    nc.font = '800 44px system-ui, sans-serif';
    nc.textAlign = 'center';
    nc.textBaseline = 'middle';
    nc.fillText('23', 32, 34);
    const numTex = new THREE.CanvasTexture(numCanvas);
    numTex.colorSpace = THREE.SRGBColorSpace;
    const badge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.42),
      new THREE.MeshBasicMaterial({ map: numTex, transparent: true })
    );
    badge.rotation.y = Math.PI / 2;
    badge.position.set(0.28, 0.08, 0);
    rig.topDetailSlot.add(badge);
  } else if (app.topStyle === 'polo') {
    const collarMat = new THREE.MeshStandardMaterial({ color: '#FFFDF5', roughness: 0.6 });
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.055, 8, 16), collarMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.42, 0);
    rig.topDetailSlot.add(collar);
    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.12), collarMat);
    placket.position.set(0.25, 0.24, 0);
    rig.topDetailSlot.add(placket);
    const btnMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.35 });
    for (const by of [0.28, 0.17]) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), btnMat);
      btn.position.set(0.28, by, 0);
      rig.topDetailSlot.add(btn);
    }
  }

  // 2. Bottoms: Jeans vs Shorts
  rig.pantsMat.color.set(app.bottomColor);
  const isShorts = app.bottomStyle === 'shorts';
  if (rig.leftCalf) rig.leftCalf.visible = isShorts;
  if (rig.rightCalf) rig.rightCalf.visible = isShorts;

  // 3. Sneakers & soles
  rig.shoeMat.color.set(app.sneakerColor);
  if (rig.soleMat) rig.soleMat.color.set(app.sneakerSoleColor);

  // 4. Hats (shaped smoothly to hug rounded skull!)
  clearGroup(rig.hatSlot);
  if (app.hatStyle !== 'none') {
    const hatMat = new THREE.MeshStandardMaterial({ color: app.hatColor, roughness: 0.58 });
    if (app.hatStyle === 'cap' || app.hatStyle === 'backcap') {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), hatMat);
      dome.scale.set(0.98, 0.96, 0.97);
      dome.position.y = 0.11;
      dome.castShadow = true;
      rig.hatSlot.add(dome);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.31, 0.055, 14), hatMat);
      brim.scale.set(1.12, 1, 0.96);
      const dir = app.hatStyle === 'cap' ? 1 : -1;
      brim.position.set(0.28 * dir, 0.16, 0);
      brim.rotation.z = -0.1 * dir;
      rig.hatSlot.add(brim);
    } else if (app.hatStyle === 'bucket') {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.37, 0.3, 14), hatMat);
      crown.position.y = 0.31;
      crown.castShadow = true;
      rig.hatSlot.add(crown);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.56, 0.12, 16), hatMat);
      brim.position.y = 0.17;
      rig.hatSlot.add(brim);
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.375, 0.375, 0.065, 16),
        new THREE.MeshStandardMaterial({ color: '#FFFDF5', roughness: 0.55 })
      );
      band.position.y = 0.22;
      rig.hatSlot.add(band);
    } else if (app.hatStyle === 'beanie') {
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.09, 8, 18), hatMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = 0.2;
      rig.hatSlot.add(cuff);
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.37, 14, 10), hatMat);
      top.scale.set(0.96, 0.9, 0.96);
      top.position.y = 0.28;
      top.castShadow = true;
      rig.hatSlot.add(top);
      const pom = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 8),
        new THREE.MeshStandardMaterial({ color: '#FFFDF5', roughness: 0.9 })
      );
      pom.position.y = 0.63;
      rig.hatSlot.add(pom);
    }
  }

  // 5. Sunglasses hugging rounded face
  clearGroup(rig.glassesSlot);
  if (app.glassesStyle !== 'none') {
    const lensColor =
      app.glassesStyle === 'sport'
        ? '#06B6D4'
        : app.glassesStyle === 'aviator'
          ? '#1E293B'
          : '#0F172A';
    const frameColor =
      app.glassesStyle === 'aviator'
        ? '#FBBF24'
        : app.glassesStyle === 'retro'
          ? '#FFFDF5'
          : '#0F172A';
    const lensMat = new THREE.MeshStandardMaterial({
      color: lensColor,
      roughness: 0.08,
      metalness: app.glassesStyle === 'sport' ? 0.85 : 0.65,
    });
    const frameMat = new THREE.MeshStandardMaterial({ color: frameColor, roughness: 0.3, metalness: 0.45 });

    if (app.glassesStyle === 'sport') {
      const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.365, 0.365, 0.14, 16, 1, true, -0.78, 1.56), lensMat);
      visor.rotation.y = Math.PI / 2;
      visor.position.set(0.01, 0.055, 0);
      rig.glassesSlot.add(visor);
    } else {
      const lFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.045, 12).rotateZ(Math.PI / 2), frameMat);
      lFrame.position.set(0.31, 0.055, -0.125);
      rig.glassesSlot.add(lFrame);
      const rFrame = lFrame.clone();
      rFrame.position.z = 0.125;
      rig.glassesSlot.add(rFrame);
      const lLens = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.055, 12).rotateZ(Math.PI / 2), lensMat);
      lLens.position.set(0.315, 0.055, -0.125);
      rig.glassesSlot.add(lLens);
      const rLens = lLens.clone();
      rLens.position.z = 0.125;
      rig.glassesSlot.add(rLens);
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.025, 0.12), frameMat);
      bridge.position.set(0.33, 0.08, 0);
      rig.glassesSlot.add(bridge);
    }
  }
}

export function buildVehicle3D(type: VehicleType, color: string, accent: string, shadowTex: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color, roughness: 0.34, metalness: 0.45 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.4 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.88 });
  const metalMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.25, metalness: 0.82 });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(type === 'skateboard' ? 2.4 : 3.2, type === 'skateboard' ? 1.2 : 1.4),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  g.add(shadow);

  if (type === 'bike') {
    const wheelGeo = new THREE.TorusGeometry(0.56, 0.12, 8, 18);
    const front = new THREE.Mesh(wheelGeo, tireMat);
    front.position.set(1.05, 0.68, 0);
    front.castShadow = true;
    g.add(front);
    const rear = new THREE.Mesh(wheelGeo, tireMat);
    rear.position.set(-1.05, 0.68, 0);
    rear.castShadow = true;
    g.add(rear);

    const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.4, 8), frameMat);
    topTube.rotation.z = Math.PI / 2;
    topTube.position.set(0, 1.38, 0);
    topTube.castShadow = true;
    g.add(topTube);

    const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.45, 8), frameMat);
    downTube.rotation.z = 0.72;
    downTube.position.set(0.28, 1.0, 0);
    g.add(downTube);

    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.35, 8), metalMat);
    fork.rotation.z = 0.22;
    fork.position.set(0.88, 1.25, 0);
    g.add(fork);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.3), accentMat);
    seat.position.set(-0.55, 1.56, 0);
    g.add(seat);

    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.05, 8), metalMat);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(0.76, 1.88, 0);
    g.add(bar);
  } else if (type === 'scooter') {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 0.56), frameMat);
    deck.position.set(-0.1, 0.3, 0);
    deck.castShadow = true;
    g.add(deck);
    const wGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.16, 12).rotateX(Math.PI / 2);
    const fw = new THREE.Mesh(wGeo, accentMat);
    fw.position.set(0.82, 0.26, 0);
    g.add(fw);
    const rw = new THREE.Mesh(wGeo, accentMat);
    rw.position.set(-0.92, 0.26, 0);
    g.add(rw);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.72, 8), metalMat);
    stem.rotation.z = 0.16;
    stem.position.set(0.7, 1.12, 0);
    stem.castShadow = true;
    g.add(stem);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.88, 8), accentMat);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(0.56, 1.94, 0);
    g.add(bar);
  } else {
    // Skateboard
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.11, 0.62), frameMat);
    deck.position.y = 0.26;
    deck.castShadow = true;
    g.add(deck);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.03, 0.56), tireMat);
    grip.position.y = 0.33;
    g.add(grip);
    const wGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.1, 10).rotateX(Math.PI / 2);
    for (const [wx, wz] of [
      [-0.64, -0.26],
      [-0.64, 0.26],
      [0.64, -0.26],
      [0.64, 0.26],
    ]) {
      const wh = new THREE.Mesh(wGeo, accentMat);
      wh.position.set(wx, 0.11, wz);
      g.add(wh);
    }
  }
  return g;
}

export function buildProp3D(p: Prop): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.65 });
  if (p.kind === 'mailbox') {
    const post = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 1.65, 0.24),
      new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.88 })
    );
    post.position.y = 0.82;
    post.castShadow = true;
    g.add(post);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.5, 0.5), mat);
    box.position.y = 1.72;
    box.castShadow = true;
    g.add(box);
    const flag = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.34, 0.08),
      new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.45 })
    );
    flag.position.set(0.12, 1.9, 0.3);
    g.add(flag);
  } else if (p.kind === 'cone') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.12, 0.8), mat);
    base.position.y = 0.06;
    g.add(base);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.95, 10), mat);
    cone.position.y = 0.58;
    cone.castShadow = true;
    g.add(cone);
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.22, 0.18, 10),
      new THREE.MeshStandardMaterial({ color: '#FFFDF5', roughness: 0.5 })
    );
    band.position.y = 0.65;
    g.add(band);
  } else if (p.kind === 'trashcan') {
    const can = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.48, 1.35, 12),
      new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.4, metalness: 0.65 })
    );
    can.position.y = 0.68;
    can.castShadow = true;
    g.add(can);
    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 0.58, 0.18, 12),
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.35, metalness: 0.7 })
    );
    lid.position.y = 1.42;
    g.add(lid);
  } else if (p.kind === 'hydrant') {
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.36, 1.15, 10),
      new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.42, metalness: 0.2 })
    );
    cyl.position.y = 0.58;
    cyl.castShadow = true;
    g.add(cyl);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), cyl.material);
    cap.position.y = 1.18;
    g.add(cap);
  } else if (p.kind === 'sodacan') {
    const can = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.95, 12),
      new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.22, metalness: 0.75 })
    );
    can.position.y = 0.48;
    can.castShadow = true;
    g.add(can);
    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.34, 0.08, 12),
      new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.18, metalness: 0.9 })
    );
    top.position.y = 0.96;
    g.add(top);
  } else if (p.kind === 'bench') {
    const wood = new THREE.MeshStandardMaterial({ color: '#A97142', roughness: 0.85 });
    const legMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.5, metalness: 0.5 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.18, 0.9), wood);
    seat.position.y = 0.72;
    seat.castShadow = true;
    g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.78, 0.16), wood);
    back.position.set(0, 1.2, -0.36);
    back.castShadow = true;
    g.add(back);
    for (const lx of [-1.05, 1.05]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 0.75), legMat);
      leg.position.set(lx, 0.36, 0);
      g.add(leg);
    }
  } else if (p.kind === 'tire') {
    const tire = new THREE.Mesh(
      new THREE.TorusGeometry(0.65, 0.26, 10, 16),
      new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.9 })
    );
    tire.rotation.x = Math.PI / 2;
    tire.position.y = 0.28;
    tire.castShadow = true;
    g.add(tire);
  } else {
    // box / crate
    const sz = Math.max(0.9, p.r * SCALE_3D * 1.45);
    const box = new THREE.Mesh(new THREE.BoxGeometry(sz, sz, sz), mat);
    box.position.y = sz / 2;
    box.castShadow = true;
    g.add(box);
  }
  return g;
}

export function buildPickup3D(pk: Pickup): THREE.Group {
  const g = new THREE.Group();
  if (pk.kind === 'coin') {
    const coin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 0.16, 14).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color: '#FBBF24',
        emissive: new THREE.Color('#B45309'),
        emissiveIntensity: 0.35,
        roughness: 0.2,
        metalness: 0.88,
      })
    );
    coin.position.y = 0.95;
    g.add(coin);
  } else if (pk.kind === 'cooler') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 1.05, 1.05),
      new THREE.MeshStandardMaterial({ color: '#0EA5E9', roughness: 0.35 })
    );
    body.position.y = 0.72;
    g.add(body);
    const lid = new THREE.Mesh(
      new THREE.BoxGeometry(1.56, 0.22, 1.1),
      new THREE.MeshStandardMaterial({ color: '#FFFDF5', roughness: 0.3 })
    );
    lid.position.y = 1.32;
    g.add(lid);
  } else if (pk.kind === 'crown') {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.65, 0.55, 6),
      new THREE.MeshStandardMaterial({
        color: '#FACC15',
        emissive: new THREE.Color('#CA8A04'),
        emissiveIntensity: 0.5,
        roughness: 0.18,
        metalness: 0.92,
      })
    );
    base.position.y = 1.1;
    g.add(base);
  } else if (pk.kind === 'card') {
    // Shiny floating foil Sports Card pickup tinted by rarity!
    const col = RARITY_COLORS[pk.rarity ?? 'common'];
    const border = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 1.42, 0.12),
      new THREE.MeshStandardMaterial({
        color: col,
        emissive: new THREE.Color(col),
        emissiveIntensity: 0.65,
        roughness: 0.15,
        metalness: 0.85,
      })
    );
    border.position.y = 1.35;
    g.add(border);
    const face = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 1.18, 0.16),
      new THREE.MeshStandardMaterial({
        color: '#FFFDF5',
        emissive: new THREE.Color(col),
        emissiveIntensity: 0.25,
        roughness: 0.2,
      })
    );
    face.position.y = 1.35;
    g.add(face);
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.25, 20),
      new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.22;
    g.add(halo);
  } else {
    const color =
      pk.kind === 'water'
        ? '#38BDF8'
        : pk.kind === 'darts'
          ? '#F97316'
          : pk.kind === 'acorns'
            ? '#A16207'
            : '#4ADE80';
    const item = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.92, 0.75),
      new THREE.MeshStandardMaterial({
        color,
        emissive: new THREE.Color(color),
        emissiveIntensity: 0.22,
        roughness: 0.35,
      })
    );
    item.position.y = 0.85;
    g.add(item);
  }
  return g;
}
