import * as THREE from 'three';

/**
 * Compute angular span handling wrap-around past 360 degrees.
 */
export function getAngleSpanDeg(startAngle, endAngle) {
  let span = endAngle - startAngle;
  if (span <= 0) span += 360;
  return span;
}

/**
 * Create a merged BufferGeometry for a realistic contoured stadium seat
 * (pedestal + contoured cushion pan + curved backrest + armrests).
 * Local +Z faces the pitch.
 */
function createSeatGeometry() {
  const pedestal = new THREE.BoxGeometry(0.24, 0.22, 0.24);
  pedestal.translate(0, 0.11, -0.04);

  const seatPan = new THREE.BoxGeometry(0.9, 0.14, 0.74);
  seatPan.translate(0, 0.27, 0.06);

  const backrest = new THREE.BoxGeometry(0.9, 0.74, 0.14);
  backrest.rotateX(-0.16);
  backrest.translate(0, 0.66, -0.32);

  const armLeft = new THREE.BoxGeometry(0.08, 0.22, 0.52);
  armLeft.translate(-0.44, 0.42, 0.02);

  const armRight = new THREE.BoxGeometry(0.08, 0.22, 0.52);
  armRight.translate(0.44, 0.42, 0.02);

  return mergeGeometriesSimple([pedestal, seatPan, backrest, armLeft, armRight]);
}

function mergeGeometriesSimple(geometries) {
  const converted = geometries.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  for (const g of converted) {
    totalVerts += g.attributes.position.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  let offset = 0;

  for (const g of converted) {
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    positions.set(pos.array, offset * 3);
    if (norm) normals.set(norm.array, offset * 3);
    offset += pos.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Rich procedural cricket outfield texture with mowed stripes, radial rings,
 * 30-yard fielding circle, sponsor pitch mat, and crisp creases.
 */
function createFieldTexture(config) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 2048;
  const ctx = canvas.getContext('2d');

  const cx = 1024;
  const cy = 1024;

  ctx.fillStyle = config.theme.turf;
  ctx.fillRect(0, 0, 2048, 2048);

  // Crisp alternating mower stripes
  const stripeCount = 32;
  const stripeW = 2048 / stripeCount;
  ctx.fillStyle = config.theme.turfStripe;
  for (let i = 0; i < stripeCount; i += 2) {
    ctx.fillRect(i * stripeW, 0, stripeW, 2048);
  }

  // Cross-mowed concentric subtle circles
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 22;
  for (let r = 180; r <= 940; r += 110) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Outer white boundary rope line
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 910, 910, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 30-yard fielding restriction circle
  const pitchPixelLen = (config.field.pitchLength / (config.field.radiusZ * 2)) * 1820;
  const circleRadius = 415;
  const halfPitch = pitchPixelLen * 0.42;

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 6;
  ctx.setLineDash([22, 18]);
  ctx.beginPath();
  ctx.arc(cx, cy - halfPitch, circleRadius, Math.PI, 0, false);
  ctx.lineTo(cx + circleRadius, cy + halfPitch);
  ctx.arc(cx, cy + halfPitch, circleRadius, 0, Math.PI, false);
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);

  // Close-infield ring & central square
  const pw = (config.field.pitchWidth / (config.field.radiusX * 2)) * 1820;
  const pl = pitchPixelLen;

  // Pitch square grass trim
  ctx.fillStyle = 'rgba(22, 101, 52, 0.35)';
  ctx.fillRect(cx - pw * 3.8, cy - pl * 0.56, pw * 7.6, pl * 1.12);

  // Practice adjacent pitches
  ctx.fillStyle = 'rgba(196, 168, 124, 0.28)';
  ctx.fillRect(cx - pw * 2.2, cy - pl * 0.5, pw * 0.88, pl);
  ctx.fillRect(cx + pw * 1.32, cy - pl * 0.5, pw * 0.88, pl);

  // Main match pitch
  const pitchGrad = ctx.createLinearGradient(cx - pw * 0.6, cy, cx + pw * 0.6, cy);
  pitchGrad.addColorStop(0, '#bfa074');
  pitchGrad.addColorStop(0.5, config.theme.pitch);
  pitchGrad.addColorStop(1, '#bfa074');
  ctx.fillStyle = pitchGrad;
  ctx.fillRect(cx - pw * 0.58, cy - pl * 0.52, pw * 1.16, pl * 1.04);

  // Bowler rough / footmarks
  ctx.fillStyle = 'rgba(110, 82, 52, 0.32)';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx - pw * 0.24, cy + dir * pl * 0.35, pw * 0.2, pl * 0.08, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + pw * 0.24, cy + dir * pl * 0.35, pw * 0.2, pl * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // White pitch markings (bowling, popping, return, wide guidelines)
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  for (const dir of [-1, 1]) {
    const bowlY = cy + dir * (pl * 0.41);
    const popY = cy + dir * (pl * 0.33);
    const backY = cy + dir * (pl * 0.48);

    ctx.beginPath();
    ctx.moveTo(cx - pw * 0.46, bowlY);
    ctx.lineTo(cx + pw * 0.46, bowlY);
    ctx.moveTo(cx - pw * 0.68, popY);
    ctx.lineTo(cx + pw * 0.68, popY);
    ctx.moveTo(cx - pw * 0.46, backY);
    ctx.lineTo(cx - pw * 0.46, popY);
    ctx.moveTo(cx + pw * 0.46, backY);
    ctx.lineTo(cx + pw * 0.46, popY);
    // Wide lines
    ctx.moveTo(cx - pw * 0.36, bowlY);
    ctx.lineTo(cx - pw * 0.36, popY);
    ctx.moveTo(cx + pw * 0.36, bowlY);
    ctx.lineTo(cx + pw * 0.36, popY);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Animated LED perimeter advertising ribbon texture.
 */
function createLedRibbonTexture(primaryColor, accentColor, stadiumShortName) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, 2048, 96);

  const grad = ctx.createLinearGradient(0, 0, 2048, 0);
  grad.addColorStop(0, primaryColor);
  grad.addColorStop(0.35, accentColor);
  grad.addColorStop(0.7, '#ec4899');
  grad.addColorStop(1, primaryColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2048, 8);
  ctx.fillRect(0, 88, 2048, 8);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px Inter, sans-serif';
  ctx.textBaseline = 'middle';
  const msg = `INDIAN CRICKET PREMIER NIGHT  ★  ${stadiumShortName.toUpperCase()}  ★  LIVE 3D EYE-VIEW  ★  TATA / STAR BROADCAST  ★  `;
  ctx.fillText(msg + msg, 24, 49);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(5, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Create a glowing giant stadium Jumbotron scoreboard texture.
 */
function createScoreboardTexture(config) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#091124');
  bg.addColorStop(1, '#111d38');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);

  // Header bar
  ctx.fillStyle = config.theme.primary;
  ctx.fillRect(0, 0, 1024, 72);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px Inter, sans-serif';
  ctx.fillText(`${config.name.toUpperCase()}  •  LIVE MATCHDAY`, 36, 48);

  // Match title
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 40px Inter, sans-serif';
  ctx.fillText(config.matchInfo.title.toUpperCase(), 36, 140);

  // Score block
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.fillRect(36, 178, 952, 188);
  ctx.strokeStyle = config.theme.accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 178, 952, 188);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 92px Inter, sans-serif';
  ctx.fillText('186 / 3', 68, 286);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 42px Inter, sans-serif';
  ctx.fillText('OVERS  17.4  |  CRR 10.53', 440, 250);

  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 34px Inter, sans-serif';
  ctx.fillText('LAST 6 BALLS:  1  4  6  •  2  6', 440, 318);

  // Footer ticker
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 420, 1024, 92);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 28px Inter, sans-serif';
  ctx.fillText(`POWERED BY STADIUM3D INDIA  •  CAPACITY ${config.capacity.toLocaleString('en-IN')}  •  DJ FAN ZONE LIVE`, 36, 476);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Create a glowing glass Broadcast / Commentary Box interior texture.
 */
function createCommentaryGlassTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0c1930';
  ctx.fillRect(0, 0, 512, 256);

  // Warm interior studio glow behind glass panes
  const glow = ctx.createLinearGradient(0, 40, 0, 256);
  glow.addColorStop(0, 'rgba(56, 189, 248, 0.25)');
  glow.addColorStop(0.5, 'rgba(251, 191, 36, 0.35)');
  glow.addColorStop(1, 'rgba(15, 23, 42, 0.95)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 512, 256);

  // Window mullions & studio monitors
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 10;
  for (let x = 0; x <= 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  ctx.fillStyle = '#38bdf8';
  for (let x = 20; x < 500; x += 64) {
    ctx.fillRect(x, 168, 24, 16);
  }
  // Commentator silhouettes
  ctx.fillStyle = '#090d16';
  for (let x = 32; x < 500; x += 128) {
    ctx.beginPath();
    ctx.arc(x, 138, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 16, 152, 32, 48);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Create glowing DJ Stage equalizer / neon graphic texture.
 */
function createDjStageTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#09051a';
  ctx.fillRect(0, 0, 512, 256);

  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#ec4899');
  grad.addColorStop(0.5, '#8b5cf6');
  grad.addColorStop(1, '#38bdf8');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 240);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DJ FAN ZONE', 256, 72);

  // Equalizer bars graphics
  const colors = ['#ec4899', '#f59e0b', '#38bdf8', '#22c55e', '#a855f7'];
  for (let i = 0; i < 18; i++) {
    const bh = 40 + ((i * 37) % 105);
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(36 + i * 25, 224 - bh, 16, bh);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Build realistic 3D pitch stumps, 15 players/umpires, Spidercam, Sightscreens, and Team Dugouts.
 */
function buildLiveFieldAndDugouts(config, track) {
  const group = new THREE.Group();
  const halfLen = config.field.pitchLength * 0.5;
  const stumpZ = halfLen * 0.82;

  const stumpMat = track(new THREE.MeshStandardMaterial({ color: '#fef08a', roughness: 0.35 }));
  const bailMat = track(new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#ef4444',
    emissiveIntensity: 0.6
  }));

  const stumpGeo = track(new THREE.CylinderGeometry(0.035, 0.038, 0.6, 8));
  const bailGeo = track(new THREE.CylinderGeometry(0.02, 0.02, 0.15, 6));
  bailGeo.rotateZ(Math.PI / 2);

  for (const dir of [-1, 1]) {
    const z = dir * stumpZ;
    for (const xOffset of [-0.14, 0, 0.14]) {
      const stump = new THREE.Mesh(stumpGeo, stumpMat);
      stump.position.set(xOffset, 0.3, z);
      stump.castShadow = true;
      group.add(stump);
    }
    for (const bx of [-0.07, 0.07]) {
      const bail = new THREE.Mesh(bailGeo, bailMat);
      bail.position.set(bx, 0.61, z);
      group.add(bail);
    }
  }

  // Stylized cricketer builder
  const skinMat = track(new THREE.MeshStandardMaterial({ color: '#d9b18f', roughness: 0.6 }));
  const batMat = track(new THREE.MeshStandardMaterial({ color: '#f3d9b1', roughness: 0.5 }));
  const battingTeamMat = track(new THREE.MeshStandardMaterial({ color: config.theme.primary, roughness: 0.55 }));
  const fieldingTeamMat = track(new THREE.MeshStandardMaterial({ color: config.theme.accent, roughness: 0.55 }));
  const umpireMat = track(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 }));
  const capMat = track(new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.6 }));

  const torsoGeo = track(new THREE.CapsuleGeometry(0.16, 0.5, 4, 8));
  const headGeo = track(new THREE.SphereGeometry(0.125, 10, 10));
  const batGeo = track(new THREE.BoxGeometry(0.08, 0.58, 0.03));

  const addPlayer = (x, z, mat, hasBat = false, hasHelmet = false) => {
    const p = new THREE.Group();
    const torso = new THREE.Mesh(torsoGeo, mat);
    torso.position.y = 0.62;
    torso.castShadow = true;
    const head = new THREE.Mesh(headGeo, hasHelmet ? mat : skinMat);
    head.position.y = 1.12;
    p.add(torso, head);
    if (hasBat) {
      const bat = new THREE.Mesh(batGeo, batMat);
      bat.position.set(0.18, 0.42, 0.14);
      bat.rotation.x = 0.25;
      p.add(bat);
    }
    p.position.set(x, 0, z);
    p.lookAt(0, 0, 0);
    group.add(p);
  };

  // Batsmen, keeper, bowler, umpires
  addPlayer(0.22, stumpZ - 0.9, battingTeamMat, true, true);
  addPlayer(-0.55, -stumpZ + 0.5, battingTeamMat, true, true);
  addPlayer(0, stumpZ + 2.0, fieldingTeamMat, false, false);
  addPlayer(0.18, -stumpZ - 2.6, fieldingTeamMat, false, false);
  addPlayer(-0.1, -stumpZ - 0.8, umpireMat, false, false);
  addPlayer(-10.5, stumpZ - 0.4, umpireMat, false, false);

  // Realistic 9 outfielders / ring fielders distributed across the oval
  const fielderCoords = [
    [-1.4, stumpZ + 2.6], // Slip
    [-4.2, stumpZ + 1.4], // Gully
    [-14, 3],             // Point
    [-13, -7],            // Cover
    [-6, -15],            // Mid-off
    [6, -15],             // Mid-on
    [15, -4],             // Mid-wicket
    [22, 10],             // Deep square leg
    [-25, 22]             // Deep third man
  ];
  for (const [fx, fz] of fielderCoords) {
    addPlayer(fx, fz, fieldingTeamMat);
  }

  // Spidercam suspended above pitch center with 4 corner cables
  const spiderPod = new THREE.Group();
  const podBody = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.45, 12, 12)),
    track(new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.6, roughness: 0.3 }))
  );
  const podLens = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.18, 0.22, 0.35, 10)),
    capMat
  );
  podLens.position.y = -0.35;
  spiderPod.add(podBody, podLens);
  spiderPod.position.set(0, 19, 1.5);
  group.add(spiderPod);

  const cableMat = track(new THREE.LineBasicMaterial({ color: '#94a3b8', transparent: true, opacity: 0.32 }));
  for (const [cx, cz] of [[42, 42], [-42, 42], [42, -42], [-42, -42]]) {
    const cableGeo = track(new THREE.BufferGeometry().setFromPoints([
      spiderPod.position,
      new THREE.Vector3(cx, 38, cz)
    ]));
    group.add(new THREE.Line(cableGeo, cableMat));
  }

  // Sightscreens at both ends beyond the boundary
  const sightMat = track(new THREE.MeshStandardMaterial({ color: '#0b0f19', roughness: 0.85 }));
  const sightFrameMat = track(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 }));
  const screenGeo = track(new THREE.BoxGeometry(11.5, 4.8, 0.55));
  const frameGeo = track(new THREE.BoxGeometry(12.2, 5.4, 0.35));

  for (const dir of [-1, 1]) {
    const z = dir * (config.field.radiusZ + 2.5);
    const frame = new THREE.Mesh(frameGeo, sightFrameMat);
    frame.position.set(0, 2.7, z + dir * 0.14);
    const screen = new THREE.Mesh(screenGeo, sightMat);
    screen.position.set(0, 2.7, z);
    group.add(frame, screen);
  }

  // Two Covered Team Dugouts flanking the Pavilion sightscreen (-Z)
  const dugoutRoofMat = track(new THREE.MeshPhysicalMaterial({
    color: '#bae6fd',
    transparent: true,
    opacity: 0.45,
    roughness: 0.2
  }));
  const dugoutFrameMat = track(new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.6, roughness: 0.35 }));
  const homeSeatMat = track(new THREE.MeshStandardMaterial({ color: config.theme.primary, roughness: 0.5 }));
  const awaySeatMat = track(new THREE.MeshStandardMaterial({ color: config.theme.accent, roughness: 0.5 }));

  for (const side of [-1, 1]) {
    const dGroup = new THREE.Group();
    const base = new THREE.Mesh(track(new THREE.BoxGeometry(8.5, 0.35, 2.6)), dugoutFrameMat);
    base.position.y = 0.18;
    const backWall = new THREE.Mesh(track(new THREE.BoxGeometry(8.5, 2.2, 0.18)), dugoutFrameMat);
    backWall.position.set(0, 1.3, -1.2);
    const canopy = new THREE.Mesh(track(new THREE.BoxGeometry(8.7, 0.14, 2.9)), dugoutRoofMat);
    canopy.position.set(0, 2.45, 0.1);
    canopy.rotation.x = 0.12;
    dGroup.add(base, backWall, canopy);

    const seatMatChoice = side < 0 ? homeSeatMat : awaySeatMat;
    const dSeatGeo = track(new THREE.BoxGeometry(0.65, 0.75, 0.55));
    for (let s = -3; s <= 3; s++) {
      const ds = new THREE.Mesh(dSeatGeo, seatMatChoice);
      ds.position.set(s * 1.05, 0.72, -0.55);
      dGroup.add(ds);
    }

    dGroup.position.set(side * 12.5, 0, -(config.field.radiusZ + 2.3));
    dGroup.lookAt(0, 0, 0);
    group.add(dGroup);
  }

  return { group, spiderPod };
}

/**
 * Build the multi-story glass Broadcast & Commentary Box + Hospitality Suites
 * towering above the Pavilion end (270 deg / -Z).
 */
function buildCommentaryBox(config, aspectRatio, track) {
  const pavStand = config.stands[0];
  const outerR = pavStand.innerRadius + pavStand.rows * pavStand.seatDepth + 3.2;
  const baseElevation = pavStand.elevationStart + pavStand.rows * pavStand.rowRise + 1.8;
  const zPos = -outerR * aspectRatio;

  const group = new THREE.Group();
  const structureMat = track(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.55, metalness: 0.35 }));
  const trimMat = track(new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.65, roughness: 0.3 }));
  const glassTex = track(createCommentaryGlassTexture());
  const glassMat = track(new THREE.MeshStandardMaterial({
    map: glassTex,
    emissiveMap: glassTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0.75,
    roughness: 0.15,
    metalness: 0.2
  }));

  // Main multi-level media & commentary building
  const lowerHull = new THREE.Mesh(track(new THREE.BoxGeometry(34, 4.4, 7.5)), structureMat);
  lowerHull.position.set(0, baseElevation + 2.2, zPos - 2.8);
  group.add(lowerHull);

  // Cantilevered VIP & Broadcast Commentary Deck
  const upperHull = new THREE.Mesh(track(new THREE.BoxGeometry(30, 4.8, 8.2)), structureMat);
  upperHull.position.set(0, baseElevation + 6.8, zPos - 2.2);
  group.add(upperHull);

  // Panoramic angled glass facade facing the pitch (+Z)
  const glassFacade = new THREE.Mesh(track(new THREE.PlaneGeometry(28.5, 3.8)), glassMat);
  glassFacade.position.set(0, baseElevation + 6.9, zPos + 1.95);
  glassFacade.rotation.x = 0.09; // Anti-glare downward tilt toward pitch
  group.add(glassFacade);

  // Lower Hospitality Suite Windows
  const lowerGlass = new THREE.Mesh(track(new THREE.PlaneGeometry(31.5, 2.6)), glassMat);
  lowerGlass.position.set(0, baseElevation + 2.4, zPos + 1.0);
  group.add(lowerGlass);

  // Illuminated "COMMENTARY & BROADCAST" rooftop signage
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 1024;
  signCanvas.height = 128;
  const sctx = signCanvas.getContext('2d');
  sctx.fillStyle = '#090d16';
  sctx.fillRect(0, 0, 1024, 128);
  sctx.fillStyle = config.theme.accent;
  sctx.fillRect(0, 0, 1024, 10);
  sctx.fillRect(0, 118, 1024, 10);
  sctx.fillStyle = '#ffffff';
  sctx.font = 'bold 48px Inter, sans-serif';
  sctx.textAlign = 'center';
  sctx.textBaseline = 'middle';
  sctx.fillText('BROADCAST & COMMENTARY BOX', 512, 66);

  const signTex = track(new THREE.CanvasTexture(signCanvas));
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signMat = track(new THREE.MeshStandardMaterial({
    map: signTex,
    emissiveMap: signTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0.7
  }));
  const signMesh = new THREE.Mesh(track(new THREE.BoxGeometry(24, 2.4, 0.6)), signMat);
  signMesh.position.set(0, baseElevation + 10.6, zPos + 1.5);
  group.add(signMesh);

  // Roof deck & broadcast satellite/microwave dishes
  const roofCap = new THREE.Mesh(track(new THREE.BoxGeometry(32, 0.6, 9.2)), trimMat);
  roofCap.position.set(0, baseElevation + 9.4, zPos - 2.2);
  group.add(roofCap);

  const dishGeo = track(new THREE.ConeGeometry(1.1, 0.7, 14, 1, true));
  for (const dx of [-11, -7.5, 8.5, 11.5]) {
    const dish = new THREE.Mesh(dishGeo, trimMat);
    dish.position.set(dx, baseElevation + 10.5, zPos - 3.6);
    dish.rotation.x = Math.PI * 0.65;
    group.add(dish);
  }

  return group;
}

/**
 * Build Giant Jumbotron Scoreboard towering above the North Stand (90 deg / +Z).
 */
function buildGiantScoreboard(config, aspectRatio, track) {
  const northStand = config.stands[2] || config.stands[0];
  const outerR = northStand.innerRadius + northStand.rows * northStand.seatDepth + 3.5;
  const topY = northStand.elevationStart + northStand.rows * northStand.rowRise + 7.8;
  const zPos = outerR * aspectRatio;

  const group = new THREE.Group();
  const steelMat = track(new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.7, roughness: 0.35 }));
  const screenTex = track(createScoreboardTexture(config));
  const screenMat = track(new THREE.MeshStandardMaterial({
    map: screenTex,
    emissiveMap: screenTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0.85,
    roughness: 0.25
  }));

  // Twin steel gantry columns
  const colGeo = track(new THREE.BoxGeometry(1.1, topY + 6, 1.1));
  for (const cx of [-9.5, 9.5]) {
    const col = new THREE.Mesh(colGeo, steelMat);
    col.position.set(cx, (topY + 6) * 0.5, zPos + 1.2);
    group.add(col);
  }

  // Housing frame & glowing LED display facing the pitch (-Z)
  const housing = new THREE.Mesh(track(new THREE.BoxGeometry(24, 11.6, 1.4)), steelMat);
  housing.position.set(0, topY + 5.8, zPos + 0.6);
  group.add(housing);

  const display = new THREE.Mesh(track(new THREE.PlaneGeometry(22.6, 10.4)), screenMat);
  display.position.set(0, topY + 5.8, zPos - 0.14);
  display.rotation.y = Math.PI;
  group.add(display);

  return { group, screenTex };
}

/**
 * Build an atmospheric DJ Section & Fan Party Deck in the Northeast bay (45 deg)
 * with speaker stacks, animated equalizer screen, dance crowd, and sweeping stage spotlights.
 */
function buildDjSection(config, aspectRatio, track) {
  const angleRad = THREE.MathUtils.degToRad(45);
  const deckR = config.stands[1].innerRadius + 4.5;
  const dx = Math.cos(angleRad) * deckR;
  const dz = Math.sin(angleRad) * deckR * aspectRatio;
  const deckY = 5.4;

  const group = new THREE.Group();
  group.position.set(dx, 0, dz);
  group.lookAt(0, 0, 0);

  const stageMat = track(new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.5, roughness: 0.4 }));
  const trussMat = track(new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.8, roughness: 0.25 }));
  const speakerMat = track(new THREE.MeshStandardMaterial({ color: '#090d16', roughness: 0.7 }));
  const neonPinkMat = track(new THREE.MeshStandardMaterial({
    color: '#ec4899',
    emissive: '#ec4899',
    emissiveIntensity: 1.5
  }));
  const neonCyanMat = track(new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#38bdf8',
    emissiveIntensity: 1.5
  }));

  // Elevated party deck platform
  const platform = new THREE.Mesh(track(new THREE.BoxGeometry(11.5, deckY, 8.2)), stageMat);
  platform.position.y = deckY * 0.5;
  group.add(platform);

  // Neon rim strips around deck
  const rim = new THREE.Mesh(track(new THREE.BoxGeometry(11.7, 0.24, 8.4)), neonPinkMat);
  rim.position.y = deckY - 0.1;
  group.add(rim);

  // DJ Booth console + glowing backdrop screen
  const djTex = track(createDjStageTexture());
  const djScreenMat = track(new THREE.MeshStandardMaterial({
    map: djTex,
    emissiveMap: djTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0.9
  }));
  const backdrop = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 3.6, 0.4)), djScreenMat);
  backdrop.position.set(0, deckY + 2.2, -1.6);
  group.add(backdrop);

  const consoleBox = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 1.25, 1.2)), stageMat);
  consoleBox.position.set(0, deckY + 0.65, 0.2);
  group.add(consoleBox);

  const consoleGlow = new THREE.Mesh(track(new THREE.BoxGeometry(3.8, 0.35, 0.12)), neonCyanMat);
  consoleGlow.position.set(0, deckY + 0.9, 0.82);
  group.add(consoleGlow);

  // Speaker line-array stacks flanking the DJ booth
  const spkGeo = track(new THREE.BoxGeometry(1.4, 3.8, 1.4));
  for (const sx of [-4.4, 4.4]) {
    const stack = new THREE.Mesh(spkGeo, speakerMat);
    stack.position.set(sx, deckY + 1.9, -0.5);
    group.add(stack);

    const wooferRing = new THREE.Mesh(track(new THREE.RingGeometry(0.28, 0.4, 16)), neonPinkMat);
    wooferRing.position.set(sx, deckY + 2.4, 0.22);
    group.add(wooferRing);
  }

  // Overhead truss arch
  const archTop = new THREE.Mesh(track(new THREE.BoxGeometry(10.8, 0.35, 0.35)), trussMat);
  archTop.position.set(0, deckY + 4.8, -0.4);
  group.add(archTop);
  for (const px of [-5.2, 5.2]) {
    const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 4.8, 0.32)), trussMat);
    post.position.set(px, deckY + 2.4, -0.4);
    group.add(post);
  }

  // Animated 3D equalizer pillars on deck
  const equalizerBars = [];
  const barGeo = track(new THREE.BoxGeometry(0.36, 1.0, 0.36));
  for (let i = 0; i < 6; i++) {
    const bar = new THREE.Mesh(barGeo, i % 2 === 0 ? neonPinkMat : neonCyanMat);
    bar.position.set(-1.5 + i * 0.6, deckY + 1.4, -0.4);
    group.add(bar);
    equalizerBars.push(bar);
  }

  // Party crowd silhouettes on front terrace
  const crowdMat = track(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.7 }));
  const personGeo = track(new THREE.CapsuleGeometry(0.16, 0.46, 4, 6));
  for (let i = 0; i < 12; i++) {
    const person = new THREE.Mesh(personGeo, crowdMat);
    person.position.set(-4.2 + (i % 6) * 1.65, deckY + 0.55, 1.8 + Math.floor(i / 6) * 1.1);
    group.add(person);
  }

  // Sweeping translucent DJ laser/light cones flaring upward from the truss
  const djCones = [];
  const coneGeo = track(new THREE.ConeGeometry(3.2, 18, 16, 1, true));
  coneGeo.rotateX(Math.PI);
  coneGeo.translate(0, 9, 0);
  const coneColors = ['#ec4899', '#38bdf8', '#a855f7'];
  for (let i = 0; i < 3; i++) {
    const coneMat = track(new THREE.MeshBasicMaterial({
      color: coneColors[i],
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    }));
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(-2.5 + i * 2.5, deckY + 4.7, -0.4);
    group.add(cone);
    djCones.push(cone);
  }

  return { group, djCones, equalizerBars };
}

/**
 * Build realistic floodlight stanchions with lattice-style masts, multi-lamp banks,
 * aircraft warning beacons, and subtle light cone halos.
 */
function buildFloodlightTowers(config, aspectRatio, track) {
  const group = new THREE.Group();
  const steelMat = track(new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.72, roughness: 0.32 }));
  const frameMat = track(new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.6, roughness: 0.4 }));
  const lampOnMat = track(new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#e0f2fe',
    emissiveIntensity: 2.4
  }));
  const beaconMat = track(new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#ef4444',
    emissiveIntensity: 2.0
  }));
  const beamMat = track(new THREE.MeshBasicMaterial({
    color: '#dbeafe',
    transparent: true,
    opacity: 0.055,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  }));

  const lampGeo = track(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 8));
  lampGeo.rotateX(Math.PI / 2);

  for (const fl of config.floodlights) {
    const rad = THREE.MathUtils.degToRad(fl.angle);
    const fx = Math.cos(rad) * fl.distance;
    const fz = Math.sin(rad) * fl.distance * aspectRatio;

    const tower = new THREE.Group();
    tower.position.set(fx, 0, fz);

    // Tapered main pylon + cross-bracing collar rings
    const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.55, 1.35, fl.height, 8)), steelMat);
    mast.position.y = fl.height * 0.5;
    tower.add(mast);

    const collarGeo = track(new THREE.CylinderGeometry(1.15, 1.15, 0.45, 8));
    for (const frac of [0.35, 0.65, 0.92]) {
      const collar = new THREE.Mesh(collarGeo, frameMat);
      collar.position.y = fl.height * frac;
      tower.add(collar);
    }

    // Floodlight head assembly aimed directly at pitch center
    const head = new THREE.Group();
    head.position.set(0, fl.height + 1.8, 0);
    head.lookAt(-fx, 1.5, -fz);

    const backing = new THREE.Mesh(track(new THREE.BoxGeometry(8.8, 4.6, 0.75)), frameMat);
    head.add(backing);

    // 6x3 grid of individual glowing stadium LED projector pods
    for (let r = -1; r <= 1; r++) {
      for (let c = -2.5; c <= 2.5; c += 1) {
        const pod = new THREE.Mesh(lampGeo, lampOnMat);
        pod.position.set(c * 1.35, r * 1.25, 0.42);
        head.add(pod);
      }
    }

    // Soft additive volumetric floodlight cone aimed toward pitch
    const beamGeo = track(new THREE.ConeGeometry(16, 48, 16, 1, true));
    beamGeo.translate(0, -24, 0);
    beamGeo.rotateX(-Math.PI / 2);
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(0, 0, 0.5);
    head.add(beam);

    // Red aircraft warning beacon atop tower
    const beacon = new THREE.Mesh(track(new THREE.SphereGeometry(0.36, 8, 8)), beaconMat);
    beacon.position.set(0, 2.8, 0);
    head.add(beacon);

    tower.add(head);
    group.add(tower);
  }

  return group;
}

/**
 * Build night/twilight sky dome & distant urban skyline silhouettes.
 */
function buildAtmosphereAndSky(config, track) {
  const group = new THREE.Group();

  // Gradient twilight/night sky dome
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 64;
  skyCanvas.height = 512;
  const ctx = skyCanvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#030612');
  grad.addColorStop(0.52, '#0b142c');
  grad.addColorStop(0.84, '#1b1d42');
  grad.addColorStop(1, '#261a38');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 512);

  const skyTex = track(new THREE.CanvasTexture(skyCanvas));
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const skyDome = new THREE.Mesh(
    track(new THREE.SphereGeometry(260, 24, 16)),
    track(new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }))
  );
  group.add(skyDome);

  // Subtle starfield high in the night dome
  const starPositions = [];
  for (let i = 0; i < 320; i++) {
    const theta = (i * 137.5 * Math.PI) / 180;
    const phi = Math.acos(0.25 + ((i * 29) % 75) / 100);
    const r = 235;
    starPositions.push(
      r * Math.sin(phi) * Math.cos(theta),
      r * Math.cos(phi),
      r * Math.sin(phi) * Math.sin(theta)
    );
  }
  const starGeo = track(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(
    starGeo,
    track(new THREE.PointsMaterial({ color: '#e2e8f0', size: 0.9, transparent: true, opacity: 0.7, fog: false }))
  );
  group.add(stars);

  // Distant illuminated city skyline ring
  const outerR = Math.max(config.field.radiusX, config.field.radiusZ) + 74;
  const bldgMat = track(new THREE.MeshStandardMaterial({
    color: '#0f172a',
    emissive: '#1e293b',
    emissiveIntensity: 0.35,
    roughness: 0.85
  }));
  const winMat = track(new THREE.MeshBasicMaterial({ color: '#fef08a', transparent: true, opacity: 0.45 }));

  for (let i = 0; i < 42; i++) {
    const angle = (i / 42) * Math.PI * 2;
    const dist = outerR + (i % 4) * 14;
    const h = 10 + ((i * 19) % 24);
    const w = 5.5 + (i % 4) * 2.2;
    const bx = Math.cos(angle) * dist;
    const bz = Math.sin(angle) * dist;
    const bldg = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, w)), bldgMat);
    bldg.position.set(bx, h * 0.5 - 1, bz);
    group.add(bldg);

    if (i % 2 === 0) {
      const cap = new THREE.Mesh(track(new THREE.BoxGeometry(w * 0.6, 0.35, w * 0.6)), winMat);
      cap.position.set(bx, h - 0.8, bz);
      group.add(cap);
    }
  }

  return group;
}

/**
 * Build the complete realistic 3D stadium + seat catalog for a stadium config.
 */
export function buildProceduralStadium(config, bookedSeatIdsSet, options = {}) {
  const useRealBookedOnly = Boolean(options.useRealBookedOnly);
  const root = new THREE.Group();
  const disposables = [];
  const track = (obj) => {
    disposables.push(obj);
    return obj;
  };

  // Sky dome & surrounding city skyline
  root.add(buildAtmosphereAndSky(config, track));

  // Stadium concrete ground plaza & outer ring road
  const apron = new THREE.Mesh(
    track(new THREE.CircleGeometry(210, 72)).rotateX(-Math.PI / 2),
    track(new THREE.MeshStandardMaterial({ color: '#090e1a', roughness: 0.95 }))
  );
  apron.position.y = -0.18;
  apron.receiveShadow = true;
  root.add(apron);

  // Cricket outfield ellipse
  const fieldTex = track(createFieldTexture(config));
  const fieldGeo = track(new THREE.CircleGeometry(1, 72));
  fieldGeo.rotateX(-Math.PI / 2);
  fieldGeo.scale(config.field.radiusX, 1, config.field.radiusZ);
  const fieldMat = track(new THREE.MeshStandardMaterial({ map: fieldTex, roughness: 0.86, metalness: 0.02 }));
  const fieldMesh = new THREE.Mesh(fieldGeo, fieldMat);
  fieldMesh.receiveShadow = true;
  root.add(fieldMesh);

  // Boundary cushion ring
  const cushionGeo = track(new THREE.BoxGeometry(2.1, 0.44, 0.64));
  const cushionCount = 96;
  const cushionMat = track(new THREE.MeshStandardMaterial({ roughness: 0.5 }));
  const cushions = new THREE.InstancedMesh(cushionGeo, cushionMat, cushionCount);
  const dummy = new THREE.Object3D();
  const c1 = new THREE.Color(config.theme.primary);
  const c2 = new THREE.Color(config.theme.accent);
  for (let i = 0; i < cushionCount; i++) {
    const a = (i / cushionCount) * Math.PI * 2;
    dummy.position.set(
      Math.cos(a) * (config.field.radiusX * 0.96),
      0.22,
      Math.sin(a) * (config.field.radiusZ * 0.96)
    );
    dummy.lookAt(0, 0.22, 0);
    dummy.updateMatrix();
    cushions.setMatrixAt(i, dummy.matrix);
    cushions.setColorAt(i, i % 2 === 0 ? c1 : c2);
  }
  cushions.instanceMatrix.needsUpdate = true;
  if (cushions.instanceColor) cushions.instanceColor.needsUpdate = true;
  root.add(cushions);

  // LED Advertising Perimeter Board Ring
  const ledTex = track(createLedRibbonTexture(config.theme.primary, config.theme.accent, config.shortName));
  const ledGeo = track(new THREE.CylinderGeometry(1, 1, 1.25, 72, 1, true));
  ledGeo.scale(config.field.radiusX + 1.85, 1, config.field.radiusZ + 1.85);
  const ledMat = track(new THREE.MeshStandardMaterial({
    map: ledTex,
    emissiveMap: ledTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0.68,
    side: THREE.DoubleSide,
    roughness: 0.25
  }));
  const ledRing = new THREE.Mesh(ledGeo, ledMat);
  ledRing.position.y = 0.64;
  root.add(ledRing);

  // Live field players, stumps, Spidercam, sightscreens & team dugouts
  const { group: fieldPropsGroup, spiderPod } = buildLiveFieldAndDugouts(config, track);
  root.add(fieldPropsGroup);

  // Concrete Bowl, Multi-Rib Roof Trusses, Fascia LED Rings, and Seats
  const bowlMat = track(new THREE.MeshStandardMaterial({ color: config.theme.bowlColor, roughness: 0.85, metalness: 0.08 }));
  const fasciaMat = track(new THREE.MeshStandardMaterial({
    color: config.theme.primary,
    emissive: config.theme.primary,
    emissiveIntensity: 0.35,
    roughness: 0.4
  }));
  const facadeMat = track(new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.78, metalness: 0.18 }));
  const roofMat = track(new THREE.MeshStandardMaterial({
    color: config.theme.roofColor,
    roughness: 0.42,
    metalness: 0.22,
    side: THREE.DoubleSide
  }));
  const trussMat = track(new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.72, roughness: 0.32 }));
  const railingMat = track(new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.75, roughness: 0.25 }));

  const seats = [];
  const aspectRatio = config.field.radiusZ / config.field.radiusX;

  for (const stand of config.stands) {
    const spanDeg = getAngleSpanDeg(stand.startAngle, stand.endAngle);
    const startRad = THREE.MathUtils.degToRad(stand.startAngle);
    const spanRad = THREE.MathUtils.degToRad(spanDeg);
    const segs = Math.max(14, Math.round(spanDeg / 3.5));

    // Concrete tiered deck rings + mid-tier fascia accent
    for (let r = 0; r < stand.rows; r++) {
      const innerR = stand.innerRadius + r * stand.seatDepth;
      const outerR = innerR + stand.seatDepth + 0.08;
      const y = stand.elevationStart + r * stand.rowRise;

      const treadGeo = track(createArcTreadGeometry(innerR, outerR, y, stand.rowRise + 0.45, startRad, spanRad, segs, aspectRatio));
      const treadMesh = new THREE.Mesh(treadGeo, bowlMat);
      treadMesh.receiveShadow = true;
      treadMesh.castShadow = true;
      root.add(treadMesh);
    }

    // Glowing front concourse wall fascia along Row 1
    const frontWallGeo = track(createArcWallGeometry(stand.innerRadius - 0.15, stand.elevationStart, startRad, spanRad, segs, aspectRatio));
    root.add(new THREE.Mesh(frontWallGeo, facadeMat));

    const frontRibbonGeo = track(createArcRibbonGeometry(stand.innerRadius - 0.18, stand.elevationStart - 0.65, 0.55, startRad, spanRad, segs, aspectRatio));
    root.add(new THREE.Mesh(frontRibbonGeo, fasciaMat));

    // Safety balustrade rail along Row 1 front edge
    const railGeo = track(createArcRibbonGeometry(stand.innerRadius - 0.12, stand.elevationStart + 0.2, 0.14, startRad, spanRad, segs, aspectRatio));
    root.add(new THREE.Mesh(railGeo, railingMat));

    // Exterior stadium wall behind last row
    const outerStandR = stand.innerRadius + stand.rows * stand.seatDepth + 1.4;
    const topY = stand.elevationStart + stand.rows * stand.rowRise + 1.4;
    const wallGeo = track(createArcWallGeometry(outerStandR, topY, startRad, spanRad, segs, aspectRatio));
    root.add(new THREE.Mesh(wallGeo, facadeMat));

    // Realistic cantilevered roof canopy with steel space-frame trusses
    if (stand.hasRoof) {
      const roofInnerR = stand.innerRadius + stand.rows * stand.seatDepth * 0.12;
      const roofOuterR = outerStandR + 2.8;
      const roofY = topY + 6.6;
      const roofGeo = track(createArcRoofGeometry(roofInnerR, roofOuterR, roofY, roofY - 1.4, startRad, spanRad, segs, aspectRatio));
      const roofMesh = new THREE.Mesh(roofGeo, roofMat);
      roofMesh.castShadow = true;
      root.add(roofMesh);

      // Inner roof fascia LED strip
      const roofFasciaGeo = track(createArcRibbonGeometry(roofInnerR, roofY - 0.35, 0.45, startRad, spanRad, segs, aspectRatio));
      root.add(new THREE.Mesh(roofFasciaGeo, fasciaMat));

      // Radial cantilever steel ribs & columns
      const ribCount = 7;
      for (let p = 0; p <= ribCount; p++) {
        const a = startRad + (p / ribCount) * spanRad;
        const ix = Math.cos(a) * roofInnerR;
        const iz = Math.sin(a) * roofInnerR * aspectRatio;
        const ox = Math.cos(a) * roofOuterR;
        const oz = Math.sin(a) * roofOuterR * aspectRatio;

        const ribLen = Math.hypot(ox - ix, oz - iz);
        const ribBeam = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.55, ribLen)), trussMat);
        ribBeam.position.set((ix + ox) * 0.5, roofY - 0.9, (iz + oz) * 0.5);
        ribBeam.lookAt(ix, roofY - 0.25, iz);
        root.add(ribBeam);

        // Outer structural steel column
        const pH = roofY - 1.3;
        const col = new THREE.Mesh(track(new THREE.CylinderGeometry(0.36, 0.48, pH, 8)), trussMat);
        col.position.set(Math.cos(a) * outerStandR, pH * 0.5, Math.sin(a) * outerStandR * aspectRatio);
        root.add(col);
      }
    }

    // Generate individual seats for this stand
    const marginRad = THREE.MathUtils.degToRad(2.2);
    const usableSpan = Math.max(0.05, spanRad - marginRad * 2);

    for (let r = 0; r < stand.rows; r++) {
      const rowRadius = stand.innerRadius + (r + 0.5) * stand.seatDepth;
      const seatY = stand.elevationStart + r * stand.rowRise + 0.05;

      for (let s = 0; s < stand.seatsPerRow; s++) {
        const t = stand.seatsPerRow === 1 ? 0.5 : s / (stand.seatsPerRow - 1);
        const theta = startRad + marginRad + t * usableSpan;
        const sx = Math.cos(theta) * rowRadius;
        const sz = Math.sin(theta) * rowRadius * aspectRatio;

        const seatId = `${stand.id}-R${r + 1}-S${s + 1}`;
        const hash = Math.abs(Math.sin((r + 1) * 12.9898 + (s + 1) * 78.233 + stand.price) * 43758.5453) % 1;
        const isPreBooked = !useRealBookedOnly && hash < (stand.bookedRatio || 0.25);

        seats.push({
          index: seats.length,
          id: seatId,
          standId: stand.id,
          standName: stand.name,
          tier: stand.tier,
          price: stand.price,
          color: stand.color,
          row: r + 1,
          seatNumber: s + 1,
          totalRows: stand.rows,
          seatsInRow: stand.seatsPerRow,
          hasRoof: !!stand.hasRoof,
          thetaDeg: ((THREE.MathUtils.radToDeg(theta) % 360) + 360) % 360,
          position: new THREE.Vector3(sx, seatY, sz),
          isBooked: isPreBooked || bookedSeatIdsSet.has(seatId)
        });
      }
    }
  }

  // InstancedMesh for all contoured 3D seats
  const seatGeo = track(createSeatGeometry());
  const seatMat = track(new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.14 }));
  const seatMesh = new THREE.InstancedMesh(seatGeo, seatMat, seats.length);
  seatMesh.castShadow = true;
  seatMesh.receiveShadow = true;

  for (let i = 0; i < seats.length; i++) {
    const seat = seats[i];
    dummy.position.copy(seat.position);
    dummy.lookAt(0, seat.position.y, 0);
    dummy.updateMatrix();
    seatMesh.setMatrixAt(i, dummy.matrix);
  }
  seatMesh.instanceMatrix.needsUpdate = true;
  root.add(seatMesh);

  // Iconic Broadcast & Commentary Box (Pavilion End)
  root.add(buildCommentaryBox(config, aspectRatio, track));

  // Giant Jumbotron Scoreboard (North End)
  const { group: scoreboardGroup } = buildGiantScoreboard(config, aspectRatio, track);
  root.add(scoreboardGroup);

  // DJ Section & Fan Party Deck (Northeast Bay)
  const { group: djGroup, djCones, equalizerBars } = buildDjSection(config, aspectRatio, track);
  root.add(djGroup);

  // Floodlight Towers & Volumetric Halos
  root.add(buildFloodlightTowers(config, aspectRatio, track));

  const dispose = () => {
    for (const d of disposables) {
      if (d && typeof d.dispose === 'function') d.dispose();
    }
  };

  return { root, seatMesh, seats, ledTex, djCones, equalizerBars, spiderPod, dispose };
}

function createArcTreadGeometry(innerR, outerR, topY, height, startRad, spanRad, segs, aspectRatio) {
  const positions = [];
  const bottomY = Math.max(-0.1, topY - height);

  for (let i = 0; i < segs; i++) {
    const a0 = startRad + (i / segs) * spanRad;
    const a1 = startRad + ((i + 1) / segs) * spanRad;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);

    const ix0 = c0 * innerR, iz0 = s0 * innerR * aspectRatio;
    const ix1 = c1 * innerR, iz1 = s1 * innerR * aspectRatio;
    const ox0 = c0 * outerR, oz0 = s0 * outerR * aspectRatio;
    const ox1 = c1 * outerR, oz1 = s1 * outerR * aspectRatio;

    positions.push(
      ix0, topY, iz0,
      ox0, topY, oz0,
      ox1, topY, oz1,
      ix0, topY, iz0,
      ox1, topY, oz1,
      ix1, topY, iz1
    );

    positions.push(
      ix0, bottomY, iz0,
      ix0, topY, iz0,
      ix1, topY, iz1,
      ix0, bottomY, iz0,
      ix1, topY, iz1,
      ix1, bottomY, iz1
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function createArcWallGeometry(radius, height, startRad, spanRad, segs, aspectRatio) {
  const positions = [];
  for (let i = 0; i < segs; i++) {
    const a0 = startRad + (i / segs) * spanRad;
    const a1 = startRad + ((i + 1) / segs) * spanRad;
    const x0 = Math.cos(a0) * radius, z0 = Math.sin(a0) * radius * aspectRatio;
    const x1 = Math.cos(a1) * radius, z1 = Math.sin(a1) * radius * aspectRatio;

    positions.push(
      x0, 0, z0,
      x0, height, z0,
      x1, height, z1,
      x0, 0, z0,
      x1, height, z1,
      x1, 0, z1
    );
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function createArcRibbonGeometry(radius, bottomY, height, startRad, spanRad, segs, aspectRatio) {
  const positions = [];
  const topY = bottomY + height;
  for (let i = 0; i < segs; i++) {
    const a0 = startRad + (i / segs) * spanRad;
    const a1 = startRad + ((i + 1) / segs) * spanRad;
    const x0 = Math.cos(a0) * radius, z0 = Math.sin(a0) * radius * aspectRatio;
    const x1 = Math.cos(a1) * radius, z1 = Math.sin(a1) * radius * aspectRatio;

    positions.push(
      x0, bottomY, z0,
      x0, topY, z0,
      x1, topY, z1,
      x0, bottomY, z0,
      x1, topY, z1,
      x1, bottomY, z1
    );
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function createArcRoofGeometry(innerR, outerR, innerY, outerY, startRad, spanRad, segs, aspectRatio) {
  const positions = [];
  for (let i = 0; i < segs; i++) {
    const a0 = startRad + (i / segs) * spanRad;
    const a1 = startRad + ((i + 1) / segs) * spanRad;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);

    const ix0 = c0 * innerR, iz0 = s0 * innerR * aspectRatio;
    const ix1 = c1 * innerR, iz1 = s1 * innerR * aspectRatio;
    const ox0 = c0 * outerR, oz0 = s0 * outerR * aspectRatio;
    const ox1 = c1 * outerR, oz1 = s1 * outerR * aspectRatio;

    positions.push(
      ix0, innerY, iz0,
      ox0, outerY, oz0,
      ox1, outerY, oz1,
      ix0, innerY, iz0,
      ox1, outerY, oz1,
      ix1, innerY, iz1
    );
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}
