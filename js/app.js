import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { STADIUM_BY_ID } from './stadiums/index.js';
import { buildProceduralStadium } from './stadium-builder.js';
import {
  fetchMatchDetail,
  fetchMatches,
  subscribeToBookedSeats,
  formatMatchDate,
  isSupabaseConfigured
} from './api.js';

const CHECKOUT_DRAFT_KEY = 'stadium3d_checkout_draft';
const MAX_SELECTABLE_SEATS = 10;
const METERS_PER_UNIT = 1.45;
const BASE_BOWL_FOV = 46;
const BASE_EYE_FOV = 58;

// DOM References
const canvas = document.getElementById('stadium-canvas');
const sceneOverlay = document.getElementById('scene-overlay');
const sceneStatusText = document.getElementById('scene-status-text');
const seatTooltip = document.getElementById('seat-tooltip');

const stadiumTabs = Array.from(document.querySelectorAll('.stadium-tab[data-stadium]'));

const stadiumNameEl = document.getElementById('stadium-name');
const stadiumEstEl = document.getElementById('stadium-est');
const stadiumMetaEl = document.getElementById('stadium-meta');
const stadiumDescEl = document.getElementById('stadium-desc');
const matchTitleEl = document.getElementById('match-title');
const matchDateEl = document.getElementById('match-date');
const hudStadiumInfo = document.getElementById('hud-stadium-info');

const cameraBar = document.getElementById('camera-bar');
const cameraPresetsEl = document.getElementById('camera-presets');
const controlsHintEl = document.getElementById('controls-hint');

const btnAutoEyeView = document.getElementById('btn-auto-eyeview');
const btnResetView = document.getElementById('btn-reset-view');

// Eye-View HUD
const eyeViewHud = document.getElementById('eye-view-hud');
const eyeSeatTitleEl = document.getElementById('eye-seat-title');
const eyeSeatPriceEl = document.getElementById('eye-seat-price');
const telDistanceEl = document.getElementById('tel-distance');
const telElevationEl = document.getElementById('tel-elevation');
const telAngleEl = document.getElementById('tel-angle');
const telQualityEl = document.getElementById('tel-quality');
const btnExitEyeView = document.getElementById('btn-exit-eyeview');
const btnEyePrevSeat = document.getElementById('btn-eye-prev-seat');
const btnEyeNextSeat = document.getElementById('btn-eye-next-seat');
const btnEyeRowDown = document.getElementById('btn-eye-row-down');
const btnEyeRowUp = document.getElementById('btn-eye-row-up');
const btnEyeToggleSelect = document.getElementById('btn-eye-toggle-select');

// Sidebar: Stands, Matrix & Cart
const standsListEl = document.getElementById('stands-list');
const btnClearFilter = document.getElementById('btn-clear-filter');
const matrixStandLabelEl = document.getElementById('matrix-stand-label');
const matrixStandPriceEl = document.getElementById('matrix-stand-price');
const seatMatrixEl = document.getElementById('seat-matrix');

const selectedCountEl = document.getElementById('selected-count');
const btnClearSeats = document.getElementById('btn-clear-seats');
const selectedSeatsListEl = document.getElementById('selected-seats-list');
const subtotalAmountEl = document.getElementById('subtotal-amount');
const feeAmountEl = document.getElementById('fee-amount');
const totalAmountEl = document.getElementById('total-amount');
const btnSeatView = document.getElementById('btn-seat-view');
const btnBookNow = document.getElementById('btn-book-now');
const btnResetDemo = document.getElementById('btn-reset-demo');

const bookingModal = document.getElementById('booking-modal');
const modalSubtitleEl = document.getElementById('modal-subtitle');
const modalSummaryEl = document.getElementById('modal-summary');
const btnCloseModal = document.getElementById('btn-close-modal');

// Application State
const state = {
  stadiumId: 'wankhede',
  matchId: null,
  useRealDb: false,
  unsubscribeRealtime: null,
  stadiumConfig: STADIUM_BY_ID['wankhede'],
  seats: [],
  seatMesh: null,
  ledTex: null,
  djCones: [],
  equalizerBars: [],
  spiderPod: null,
  stadiumRoot: null,
  customModelGroup: null,
  disposeCurrentStadium: null,

  selectedSeatIds: new Set(),
  hoveredSeatIndex: -1,
  activeStandFilter: null,
  matrixStandId: null,
  autoEyeView: true,

  // Eye-view state
  inEyeView: false,
  eyeSeat: null,
  eyeYawOffset: 0,
  eyePitchOffset: 0,
  eyeBaseYaw: 0,
  eyeBasePitch: 0,
  eyeFov: BASE_EYE_FOV,
  savedBowlCam: null,

  // Camera transition animation
  camAnim: null,
  pointerDownPos: { x: 0, y: 0 },
  isEyeDragging: false,
  lastDragPos: { x: 0, y: 0 },
  dragDistance: 0
};

// Three.js Core
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#070b14');
scene.fog = new THREE.FogExp2('#070b14', 0.0026);

const camera = new THREE.PerspectiveCamera(BASE_BOWL_FOV, 1, 0.25, 420);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.075;
controls.maxPolarAngle = Math.PI * 0.475;
controls.minPolarAngle = 0.18;

// Scene Lighting
const hemiLight = new THREE.HemisphereLight('#dbeafe', '#0f172a', 0.85);
scene.add(hemiLight);

const mainSunLight = new THREE.DirectionalLight('#fffbeb', 1.65);
mainSunLight.position.set(42, 75, 48);
mainSunLight.castShadow = true;
mainSunLight.shadow.mapSize.set(2048, 2048);
mainSunLight.shadow.camera.near = 10;
mainSunLight.shadow.camera.far = 220;
const d = 80;
mainSunLight.shadow.camera.left = -d;
mainSunLight.shadow.camera.right = d;
mainSunLight.shadow.camera.top = d;
mainSunLight.shadow.camera.bottom = -d;
scene.add(mainSunLight);

const fillLight = new THREE.DirectionalLight('#93c5fd', 0.7);
fillLight.position.set(-55, 45, -50);
scene.add(fillLight);

const pitchSpotLight = new THREE.PointLight('#ffffff', 1.2, 110, 0.8);
pitchSpotLight.position.set(0, 32, 0);
scene.add(pitchSpotLight);

// Raycaster & reusable color objects
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
const tempColor = new THREE.Color();
const COLOR_SELECTED = new THREE.Color('#f59e0b');
const COLOR_HOVER = new THREE.Color('#ffffff');
const COLOR_BOOKED = new THREE.Color('#334155');
const COLOR_EYE_TARGET = new THREE.Color('#38bdf8');

// ---------- Helpers ----------

function formatINR(amount) {
  return '₹' + Math.round(amount).toLocaleString('en-IN');
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ---------- Stadium Loading ----------

async function loadStadium(stadiumId, matchIdOverride = null) {
  const baseConfig = STADIUM_BY_ID[stadiumId];
  if (!baseConfig) return;

  exitSeatEyeView(true);
  if (state.unsubscribeRealtime) {
    state.unsubscribeRealtime();
    state.unsubscribeRealtime = null;
  }

  state.stadiumId = stadiumId;
  state.selectedSeatIds.clear();
  state.activeStandFilter = null;
  state.hoveredSeatIndex = -1;
  hideTooltip();

  sceneStatusText.textContent = `Loading ${baseConfig.name} in 3D…`;
  sceneOverlay.classList.remove('hidden');

  if (state.stadiumRoot) scene.remove(state.stadiumRoot);
  if (state.customModelGroup) {
    scene.remove(state.customModelGroup);
    state.customModelGroup = null;
  }
  if (state.disposeCurrentStadium) {
    state.disposeCurrentStadium();
    state.disposeCurrentStadium = null;
  }

  // Fetch real match metadata, authoritative stand prices, and live booked seats
  let matchId = matchIdOverride;
  let bookedSet = new Set();
  let config = structuredClone(baseConfig);
  let fromDatabase = false;

  try {
    if (!matchId) {
      const { matches } = await fetchMatches();
      const firstForStadium = matches.find((m) => m.stadium_id === stadiumId);
      matchId = firstForStadium?.id || `${stadiumId}-m1`;
    }
    const detail = await fetchMatchDetail(matchId);
    fromDatabase = detail.fromDatabase;
    bookedSet = detail.bookedSeatIds;
    state.matchId = detail.match.id;
    state.useRealDb = fromDatabase;

    // Overlay real match info & DB stand prices onto the 3D stadium config
    if (detail.match.stadium_id && STADIUM_BY_ID[detail.match.stadium_id] && detail.match.stadium_id !== stadiumId) {
      state.stadiumId = detail.match.stadium_id;
      config = structuredClone(STADIUM_BY_ID[detail.match.stadium_id]);
    }
    config.matchInfo = {
      title: detail.match.title,
      date: formatMatchDate(detail.match.match_date),
      format: detail.match.format
    };
    const dbStandMap = new Map(detail.stands.map((s) => [s.id, s]));
    config.stands = config.stands.map((st) => {
      const dbSt = dbStandMap.get(st.id);
      if (!dbSt) return st;
      return {
        ...st,
        name: dbSt.name,
        tier: dbSt.tier,
        price: dbSt.price,
        color: dbSt.color || st.color,
        rows: dbSt.rows || st.rows,
        seatsPerRow: dbSt.seats_per_row || st.seatsPerRow,
        hasRoof: typeof dbSt.has_roof === 'boolean' ? dbSt.has_roof : st.hasRoof
      };
    });
  } catch (err) {
    console.warn('Could not load match from DB, using local config:', err);
    bookedSet = new Set();
    state.useRealDb = false;
  }

  state.stadiumConfig = config;
  state.matrixStandId = config.stands[0]?.id || null;

  const built = buildProceduralStadium(config, bookedSet, {
    useRealBookedOnly: isSupabaseConfigured() && state.useRealDb
  });
  state.stadiumRoot = built.root;
  state.seatMesh = built.seatMesh;
  state.seats = built.seats;
  state.ledTex = built.ledTex;
  state.djCones = built.djCones || [];
  state.equalizerBars = built.equalizerBars || [];
  state.spiderPod = built.spiderPod || null;
  state.disposeCurrentStadium = built.dispose;
  scene.add(built.root);

  // Live Realtime updates when another fan holds or books a seat
  if (state.useRealDb && state.matchId) {
    state.unsubscribeRealtime = subscribeToBookedSeats(state.matchId, (payload) => {
      const evt = payload.eventType;
      const seatId = payload.new?.seat_id || payload.old?.seat_id;
      if (!seatId) return;
      const seat = state.seats.find((s) => s.id === seatId);
      if (!seat) return;

      if (evt === 'INSERT' || evt === 'UPDATE') {
        seat.isBooked = true;
        if (state.selectedSeatIds.has(seatId)) {
          state.selectedSeatIds.delete(seatId);
        }
      } else if (evt === 'DELETE') {
        seat.isBooked = false;
      }

      updateSeatColors();
      renderStandsList();
      renderSeatMatrix();
      renderCart();
      if (state.inEyeView && state.eyeSeat && state.eyeSeat.id === seatId) {
        const { eyePos } = computeSeatEyePose(seat);
        updateEyeViewHud(seat, eyePos);
      }
    });
  }

  if (btnResetDemo) {
    btnResetDemo.textContent = state.useRealDb
      ? 'Live DB Mode · Refresh Booked Seats'
      : 'Demo Mode (Supabase not configured) · Refresh';
  }

  tryLoadOptionalGlb(config.modelPath);

  camera.fov = BASE_BOWL_FOV;
  camera.updateProjectionMatrix();
  controls.minDistance = config.camera.minDistance;
  controls.maxDistance = config.camera.maxDistance;
  camera.position.set(...config.camera.initialPosition);
  controls.target.set(...config.camera.target);
  controls.enabled = true;
  controls.update();

  updateSeatColors();
  updateUIForStadium(config);
  renderCameraPresets(config);
  renderStandsList();
  renderSeatMatrix();
  renderCart();

  requestAnimationFrame(() => {
    sceneOverlay.classList.add('hidden');
  });
}

async function tryLoadOptionalGlb(modelPath) {
  if (!modelPath) return;
  try {
    const headResp = await fetch(modelPath, { method: 'HEAD' });
    if (!headResp.ok) return;
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const loader = new GLTFLoader();
    loader.load(
      modelPath,
      (gltf) => {
        if (state.stadiumConfig.modelPath !== modelPath) return;
        state.customModelGroup = gltf.scene;
        scene.add(gltf.scene);
      },
      undefined,
      () => {}
    );
  } catch {
    // Optional model not present
  }
}

// ---------- Seat Color Rendering ----------

function updateSeatColors() {
  if (!state.seatMesh) return;
  const seats = state.seats;

  for (let i = 0; i < seats.length; i++) {
    const seat = seats[i];
    const dimmed = state.activeStandFilter && seat.standId !== state.activeStandFilter;

    if (state.inEyeView && state.eyeSeat && state.eyeSeat.index === i) {
      tempColor.copy(COLOR_EYE_TARGET);
    } else if (i === state.hoveredSeatIndex && !seat.isBooked) {
      tempColor.copy(COLOR_HOVER);
    } else if (state.selectedSeatIds.has(seat.id)) {
      tempColor.copy(COLOR_SELECTED);
    } else if (seat.isBooked) {
      tempColor.copy(COLOR_BOOKED);
    } else {
      tempColor.set(seat.color);
      const rowBoost = 0.88 + (seat.row / Math.max(1, seat.totalRows)) * 0.22;
      tempColor.multiplyScalar(rowBoost);
    }

    if (dimmed && !state.selectedSeatIds.has(seat.id)) {
      tempColor.multiplyScalar(0.28);
    }

    state.seatMesh.setColorAt(i, tempColor);
  }

  if (state.seatMesh.instanceColor) {
    state.seatMesh.instanceColor.needsUpdate = true;
  }
}

// ---------- Camera Animation & Seat Eye-View ----------

function animateCameraTo(endPos, endTarget, endFov = BASE_BOWL_FOV, durationMs = 750, onDone = null) {
  controls.enabled = false;
  state.camAnim = {
    startTime: performance.now(),
    duration: durationMs,
    startPos: camera.position.clone(),
    endPos: endPos.clone(),
    startTarget: controls.target.clone(),
    endTarget: endTarget.clone(),
    startFov: camera.fov,
    endFov,
    onDone
  };
}

function computeSeatEyePose(seat) {
  const pitchCenter = new THREE.Vector3(0, 0.75, 0);
  const toPitch = new THREE.Vector3().subVectors(pitchCenter, seat.position);
  const flatToPitch = new THREE.Vector3(toPitch.x, 0, toPitch.z).normalize();

  const eyePos = seat.position.clone()
    .add(new THREE.Vector3(0, 0.98, 0))
    .addScaledVector(flatToPitch, 0.35);

  const lookDir = new THREE.Vector3().subVectors(pitchCenter, eyePos).normalize();
  const baseYaw = Math.atan2(lookDir.x, lookDir.z);
  const basePitch = Math.asin(THREE.MathUtils.clamp(lookDir.y, -0.95, 0.95));

  return { eyePos, pitchCenter, baseYaw, basePitch };
}

function getSightlineDescription(thetaDeg) {
  const rad = THREE.MathUtils.degToRad(thetaDeg);
  const cos = Math.abs(Math.cos(rad));
  if (cos < 0.28) return 'Straight Down Pitch';
  if (cos > 0.88) return 'Square of Wicket';
  if (thetaDeg > 180 && thetaDeg < 270) return 'Bowler’s Arm / Long-Off';
  if (thetaDeg >= 270 && thetaDeg < 360) return 'Bowler’s Arm / Long-On';
  if (thetaDeg >= 0 && thetaDeg < 90) return 'Deep Mid-Wicket / Cow Corner';
  return 'Deep Cover / Fine Leg';
}

function enterSeatEyeView(seat, instantMove = false) {
  if (!seat) return;

  if (!state.inEyeView) {
    state.savedBowlCam = {
      pos: camera.position.clone(),
      target: controls.target.clone(),
      fov: camera.fov
    };
  }

  state.inEyeView = true;
  state.eyeSeat = seat;
  state.eyeYawOffset = 0;
  state.eyePitchOffset = 0;
  state.eyeFov = BASE_EYE_FOV;

  // Keep right-side stand matrix synchronized with the inspected seat's stand
  if (state.matrixStandId !== seat.standId) {
    state.matrixStandId = seat.standId;
    renderStandsList();
  }

  const { eyePos, pitchCenter, baseYaw, basePitch } = computeSeatEyePose(seat);
  state.eyeBaseYaw = baseYaw;
  state.eyeBasePitch = basePitch;

  controls.enabled = false;
  hideTooltip();

  updateEyeViewHud(seat, eyePos);
  eyeViewHud.classList.remove('hidden');
  hudStadiumInfo.classList.add('hidden');
  cameraBar.classList.add('hidden');
  controlsHintEl.textContent = 'Drag to look around from your seat · Scroll to zoom pitch · Esc to return to 3D Bowl';
  updateSeatColors();
  renderSeatMatrix();

  if (instantMove) {
    camera.position.copy(eyePos);
    camera.fov = BASE_EYE_FOV;
    camera.updateProjectionMatrix();
    applyEyeLookDirection();
  } else {
    animateCameraTo(eyePos, pitchCenter, BASE_EYE_FOV, 780, () => {
      applyEyeLookDirection();
    });
  }
}

function applyEyeLookDirection() {
  if (!state.inEyeView) return;
  const yaw = state.eyeBaseYaw + state.eyeYawOffset;
  const pitch = THREE.MathUtils.clamp(state.eyeBasePitch + state.eyePitchOffset, -0.68, 0.72);

  const dir = new THREE.Vector3(
    Math.cos(pitch) * Math.sin(yaw),
    Math.sin(pitch),
    Math.cos(pitch) * Math.cos(yaw)
  );
  const target = camera.position.clone().add(dir.multiplyScalar(15));
  camera.lookAt(target);
}

function exitSeatEyeView(immediate = false) {
  if (!state.inEyeView) return;
  state.inEyeView = false;
  state.eyeSeat = null;
  state.isEyeDragging = false;

  eyeViewHud.classList.add('hidden');
  hudStadiumInfo.classList.remove('hidden');
  cameraBar.classList.remove('hidden');
  controlsHintEl.textContent = 'Drag to orbit · Scroll to zoom · Right-drag to pan · Click any seat in 3D or matrix for Eye-View';

  const restore = state.savedBowlCam || {
    pos: new THREE.Vector3(...state.stadiumConfig.camera.initialPosition),
    target: new THREE.Vector3(...state.stadiumConfig.camera.target),
    fov: BASE_BOWL_FOV
  };

  updateSeatColors();
  renderSeatMatrix();

  if (immediate) {
    state.camAnim = null;
    camera.position.copy(restore.pos);
    controls.target.copy(restore.target);
    camera.fov = restore.fov;
    camera.updateProjectionMatrix();
    controls.enabled = true;
    controls.update();
  } else {
    animateCameraTo(restore.pos, restore.target, restore.fov, 720, () => {
      controls.enabled = true;
      controls.update();
    });
  }
}

function updateEyeViewHud(seat, eyePos) {
  eyeSeatTitleEl.textContent = `${seat.standName} · Row ${seat.row} · Seat ${seat.seatNumber}`;
  eyeSeatPriceEl.textContent = formatINR(seat.price);

  const distUnits = Math.hypot(eyePos.x, eyePos.z);
  telDistanceEl.textContent = `${Math.round(distUnits * METERS_PER_UNIT)} m`;
  telElevationEl.textContent = `${(eyePos.y * METERS_PER_UNIT).toFixed(1)} m`;
  telAngleEl.textContent = getSightlineDescription(seat.thetaDeg);

  if (seat.hasRoof && seat.row >= seat.totalRows - 1) {
    telQualityEl.textContent = 'Shaded Canopy View';
  } else if (seat.row <= 2) {
    telQualityEl.textContent = 'Boundary-Side Close';
  } else {
    telQualityEl.textContent = 'Unobstructed';
  }

  btnEyePrevSeat.disabled = seat.seatNumber <= 1;
  btnEyeNextSeat.disabled = seat.seatNumber >= seat.seatsInRow;
  btnEyeRowDown.disabled = seat.row <= 1;
  btnEyeRowUp.disabled = seat.row >= seat.totalRows;

  if (seat.isBooked) {
    btnEyeToggleSelect.disabled = true;
    btnEyeToggleSelect.classList.remove('selected');
    btnEyeToggleSelect.textContent = 'Already Booked';
  } else if (state.selectedSeatIds.has(seat.id)) {
    btnEyeToggleSelect.disabled = false;
    btnEyeToggleSelect.classList.add('selected');
    btnEyeToggleSelect.textContent = '✓ Selected (Click to Remove)';
  } else {
    btnEyeToggleSelect.disabled = false;
    btnEyeToggleSelect.classList.remove('selected');
    btnEyeToggleSelect.textContent = `Select This Seat (${formatINR(seat.price)})`;
  }
}

function findAdjacentSeat(currentSeat, dRow, dSeat) {
  const targetRow = currentSeat.row + dRow;
  const targetSeatNum = currentSeat.seatNumber + dSeat;
  return state.seats.find(
    (s) => s.standId === currentSeat.standId && s.row === targetRow && s.seatNumber === targetSeatNum
  );
}

// ---------- UI Rendering (Stands, Matrix, Cart) ----------

function updateUIForStadium(config) {
  stadiumNameEl.textContent = config.name;
  stadiumEstEl.textContent = `Est. ${config.established}`;
  stadiumMetaEl.textContent = `${config.city} · Capacity ${config.capacity.toLocaleString('en-IN')}`;
  stadiumDescEl.textContent = config.description;
  matchTitleEl.textContent = config.matchInfo.title;
  matchDateEl.textContent = config.matchInfo.date;

  for (const tab of stadiumTabs) {
    tab.classList.toggle('active', tab.dataset.stadium === config.id);
  }
}

function renderCameraPresets(config) {
  cameraPresetsEl.innerHTML = '';
  const aspectRatio = config.field.radiusZ / config.field.radiusX;
  const djR = config.stands[1].innerRadius + 4.5;
  const djTarget = [Math.cos(Math.PI / 4) * djR, 7, Math.sin(Math.PI / 4) * djR * aspectRatio];
  const presets = [
    ...config.cameraPresets,
    { id: 'dj-zone', label: 'DJ Fan Zone', position: [12, 16, 16], target: djTarget }
  ];

  presets.forEach((preset, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-btn' + (idx === 0 ? ' active' : '');
    btn.textContent = preset.label;
    btn.addEventListener('click', () => {
      if (state.inEyeView) exitSeatEyeView(true);
      document.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      controls.enabled = true;
      animateCameraTo(
        new THREE.Vector3(...preset.position),
        new THREE.Vector3(...preset.target),
        BASE_BOWL_FOV,
        750
      );
    });
    cameraPresetsEl.appendChild(btn);
  });
}

function renderStandsList() {
  standsListEl.innerHTML = '';
  btnClearFilter.classList.toggle('hidden', !state.activeStandFilter);

  for (const stand of state.stadiumConfig.stands) {
    const standSeats = state.seats.filter((s) => s.standId === stand.id);
    const availCount = standSeats.filter((s) => !s.isBooked).length;
    const isActiveInMatrix = state.matrixStandId === stand.id;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'stand-card' + (isActiveInMatrix ? ' active' : '');
    btn.innerHTML = `
      <div class="stand-left">
        <span class="stand-swatch" style="background:${escapeHtml(stand.color)}"></span>
        <div style="min-width:0">
          <div class="stand-name">${escapeHtml(stand.name)}</div>
          <div class="stand-sub">${availCount} avail · ${escapeHtml(stand.tier)}</div>
        </div>
      </div>
      <div class="stand-price">${formatINR(stand.price)}</div>
    `;

    btn.addEventListener('click', () => {
      if (state.inEyeView) exitSeatEyeView(true);
      state.matrixStandId = stand.id;
      state.activeStandFilter = stand.id;
      renderStandsList();
      renderSeatMatrix();
      updateSeatColors();
      focusCameraOnStand(standSeats);
    });

    standsListEl.appendChild(btn);
  }
}

function renderSeatMatrix() {
  const stand = state.stadiumConfig.stands.find((st) => st.id === state.matrixStandId) || state.stadiumConfig.stands[0];
  if (!stand) {
    seatMatrixEl.innerHTML = '';
    return;
  }

  const standSeats = state.seats.filter((s) => s.standId === stand.id);
  const availCount = standSeats.filter((s) => !s.isBooked).length;

  matrixStandLabelEl.textContent = `${stand.name} · ${availCount} open · Click seat for Eye-View`;
  matrixStandPriceEl.textContent = formatINR(stand.price);

  // Group seats by row (Row 1 closest to pitch at top -> Row N at bottom)
  const rowsMap = new Map();
  for (const seat of standSeats) {
    if (!rowsMap.has(seat.row)) rowsMap.set(seat.row, []);
    rowsMap.get(seat.row).push(seat);
  }

  const rowNums = Array.from(rowsMap.keys()).sort((a, b) => a - b);
  seatMatrixEl.innerHTML = '';

  for (const rNum of rowNums) {
    const rowSeats = rowsMap.get(rNum).sort((a, b) => a.seatNumber - b.seatNumber);
    const rowDiv = document.createElement('div');
    rowDiv.className = 'matrix-row';

    const label = document.createElement('span');
    label.className = 'matrix-row-label';
    label.textContent = `R${rNum}`;
    rowDiv.appendChild(label);

    for (const seat of rowSeats) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'm-seat';
      btn.textContent = String(seat.seatNumber);

      if (seat.isBooked) {
        btn.classList.add('booked');
        btn.title = `${seat.standName} · Row ${seat.row} Seat ${seat.seatNumber} (Booked — click to preview Eye-View)`;
      } else if (state.selectedSeatIds.has(seat.id)) {
        btn.classList.add('selected');
        btn.title = `${seat.standName} · Row ${seat.row} Seat ${seat.seatNumber} (Selected — click for Eye-View)`;
      } else {
        btn.style.background = `${seat.color}38`;
        btn.style.borderColor = `${seat.color}aa`;
        btn.title = `${seat.standName} · Row ${seat.row} Seat ${seat.seatNumber} (${formatINR(seat.price)}) — Click for Eye-View`;
      }

      if (state.inEyeView && state.eyeSeat && state.eyeSeat.id === seat.id) {
        btn.classList.add('eye-active');
      }

      btn.addEventListener('mouseenter', () => {
        state.hoveredSeatIndex = seat.index;
        updateSeatColors();
      });

      btn.addEventListener('mouseleave', () => {
        if (state.hoveredSeatIndex === seat.index) {
          state.hoveredSeatIndex = -1;
          updateSeatColors();
        }
      });

      btn.addEventListener('click', () => {
        // Select available seat if not yet selected, then apply Eye-View immediately
        if (!seat.isBooked && !state.selectedSeatIds.has(seat.id)) {
          toggleSeatSelection(seat);
        }
        enterSeatEyeView(seat);
      });

      rowDiv.appendChild(btn);
    }

    seatMatrixEl.appendChild(rowDiv);
  }
}

function focusCameraOnStand(standSeats) {
  if (!standSeats.length) return;
  const mid = standSeats[Math.floor(standSeats.length / 2)];
  const radial = new THREE.Vector3(mid.position.x, 0, mid.position.z).normalize();
  const camPos = radial.clone().multiplyScalar(82).add(new THREE.Vector3(0, 34, 0));
  const target = mid.position.clone().multiplyScalar(0.35);
  target.y = 3;
  animateCameraTo(camPos, target, BASE_BOWL_FOV, 720);
}

function toggleSeatSelection(seat) {
  if (!seat || seat.isBooked) return false;

  if (state.selectedSeatIds.has(seat.id)) {
    state.selectedSeatIds.delete(seat.id);
  } else {
    if (state.selectedSeatIds.size >= MAX_SELECTABLE_SEATS) {
      alert(`You can book up to ${MAX_SELECTABLE_SEATS} seats per order.`);
      return false;
    }
    state.selectedSeatIds.add(seat.id);
  }

  updateSeatColors();
  renderSeatMatrix();
  renderCart();
  if (state.inEyeView && state.eyeSeat && state.eyeSeat.id === seat.id) {
    const { eyePos } = computeSeatEyePose(seat);
    updateEyeViewHud(seat, eyePos);
  }
  return true;
}

function renderCart() {
  const selectedSeats = state.seats.filter((s) => state.selectedSeatIds.has(s.id));
  selectedCountEl.textContent = String(selectedSeats.length);
  btnClearSeats.disabled = selectedSeats.length === 0;
  btnSeatView.disabled = selectedSeats.length === 0;
  btnBookNow.disabled = selectedSeats.length === 0;

  if (selectedSeats.length === 0) {
    selectedSeatsListEl.innerHTML = `
      <div class="empty-state">
        Click any seat in the matrix above or in the 3D bowl to preview its real pitch eye-view and add it.
      </div>
    `;
    subtotalAmountEl.textContent = '₹0';
    feeAmountEl.textContent = '₹0';
    totalAmountEl.textContent = '₹0';
    return;
  }

  selectedSeatsListEl.innerHTML = '';
  let subtotal = 0;

  for (const seat of selectedSeats) {
    subtotal += seat.price;
    const item = document.createElement('div');
    item.className = 'cart-seat-item';
    item.innerHTML = `
      <div class="cart-seat-info">
        <div class="cart-seat-title">${escapeHtml(seat.standName)}</div>
        <div class="cart-seat-sub">Row ${seat.row} · Seat ${seat.seatNumber} · ${escapeHtml(seat.tier)}</div>
      </div>
      <div class="cart-seat-actions">
        <span class="cart-seat-price">${formatINR(seat.price)}</span>
        <button class="icon-btn view" type="button" title="See real pitch Eye-View from this seat">👁</button>
        <button class="icon-btn remove" type="button" title="Remove seat">✕</button>
      </div>
    `;

    item.querySelector('.view').addEventListener('click', () => {
      enterSeatEyeView(seat);
    });
    item.querySelector('.remove').addEventListener('click', () => {
      toggleSeatSelection(seat);
    });

    selectedSeatsListEl.appendChild(item);
  }

  const fee = Math.round(subtotal * 0.05);
  const total = subtotal + fee;
  subtotalAmountEl.textContent = formatINR(subtotal);
  feeAmountEl.textContent = formatINR(fee);
  totalAmountEl.textContent = formatINR(total);
}

// ---------- Tooltip & Pointer Raycasting ----------

function getSeatIndexAtPointer(clientX, clientY) {
  if (!state.seatMesh) return -1;
  const rect = canvas.getBoundingClientRect();
  pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObject(state.seatMesh, false);
  if (hits.length > 0 && typeof hits[0].instanceId === 'number') {
    return hits[0].instanceId;
  }
  return -1;
}

function showTooltip(seat, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const statusText = seat.isBooked
    ? '<span class="tt-status booked">Booked (Click for Eye-View)</span>'
    : state.selectedSeatIds.has(seat.id)
      ? '<span class="tt-status sel">Selected · Click to Eye-View</span>'
      : '<span class="tt-status avail">Available · Click for Eye-View</span>';

  seatTooltip.innerHTML = `
    <div class="tt-stand">${escapeHtml(seat.standName)}</div>
    <div class="tt-seat">Row ${seat.row} · Seat ${seat.seatNumber} (${escapeHtml(seat.tier)})</div>
    <div class="tt-meta">
      <span class="tt-price">${formatINR(seat.price)}</span>
      ${statusText}
    </div>
  `;
  seatTooltip.classList.remove('hidden');

  const pad = 14;
  let left = clientX - rect.left + pad;
  let top = clientY - rect.top + pad;
  if (left + 210 > rect.width) left = clientX - rect.left - 210;
  if (top + 85 > rect.height) top = clientY - rect.top - 85;
  seatTooltip.style.left = `${Math.max(8, left)}px`;
  seatTooltip.style.top = `${Math.max(8, top)}px`;
}

function hideTooltip() {
  seatTooltip.classList.add('hidden');
}

canvas.addEventListener('pointerdown', (e) => {
  state.pointerDownPos = { x: e.clientX, y: e.clientY };
  state.dragDistance = 0;

  if (state.inEyeView) {
    state.isEyeDragging = true;
    state.lastDragPos = { x: e.clientX, y: e.clientY };
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (state.inEyeView) {
    if (state.isEyeDragging) {
      const dx = e.clientX - state.lastDragPos.x;
      const dy = e.clientY - state.lastDragPos.y;
      state.lastDragPos = { x: e.clientX, y: e.clientY };
      state.dragDistance += Math.hypot(dx, dy);

      state.eyeYawOffset = THREE.MathUtils.clamp(state.eyeYawOffset + dx * 0.0038, -1.65, 1.65);
      state.eyePitchOffset = THREE.MathUtils.clamp(state.eyePitchOffset + dy * 0.0032, -0.58, 0.72);
      if (!state.camAnim) {
        applyEyeLookDirection();
      }
    }
    return;
  }

  const idx = getSeatIndexAtPointer(e.clientX, e.clientY);
  if (idx !== state.hoveredSeatIndex) {
    state.hoveredSeatIndex = idx;
    updateSeatColors();
  }

  if (idx >= 0) {
    const seat = state.seats[idx];
    canvas.style.cursor = 'pointer';
    showTooltip(seat, e.clientX, e.clientY);
  } else {
    canvas.style.cursor = 'grab';
    hideTooltip();
  }
});

window.addEventListener('pointerup', (e) => {
  if (state.inEyeView) {
    const wasClick = state.isEyeDragging && state.dragDistance < 6;
    state.isEyeDragging = false;
    if (wasClick && e.target === canvas) {
      const idx = getSeatIndexAtPointer(e.clientX, e.clientY);
      if (idx >= 0 && state.seats[idx].id !== state.eyeSeat?.id) {
        enterSeatEyeView(state.seats[idx]);
      }
    }
    return;
  }

  if (e.target !== canvas) return;
  const dist = Math.hypot(e.clientX - state.pointerDownPos.x, e.clientY - state.pointerDownPos.y);
  if (dist > 6) return;

  const idx = getSeatIndexAtPointer(e.clientX, e.clientY);
  if (idx < 0) return;

  const seat = state.seats[idx];
  if (state.autoEyeView) {
    if (!seat.isBooked && !state.selectedSeatIds.has(seat.id)) {
      toggleSeatSelection(seat);
    }
    enterSeatEyeView(seat);
  } else {
    toggleSeatSelection(seat);
  }
});

canvas.addEventListener('dblclick', (e) => {
  if (state.inEyeView) return;
  const idx = getSeatIndexAtPointer(e.clientX, e.clientY);
  if (idx >= 0) {
    enterSeatEyeView(state.seats[idx]);
  }
});

canvas.addEventListener('wheel', (e) => {
  if (!state.inEyeView) return;
  e.preventDefault();
  state.eyeFov = THREE.MathUtils.clamp(state.eyeFov + e.deltaY * 0.025, 24, 70);
  camera.fov = state.eyeFov;
  camera.updateProjectionMatrix();
}, { passive: false });

canvas.addEventListener('pointerleave', () => {
  state.hoveredSeatIndex = -1;
  hideTooltip();
  updateSeatColors();
});

// ---------- Event Listeners ----------

stadiumTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    loadStadium(tab.dataset.stadium);
  });
});

btnAutoEyeView.addEventListener('click', () => {
  state.autoEyeView = !state.autoEyeView;
  btnAutoEyeView.classList.toggle('active', state.autoEyeView);
  btnAutoEyeView.setAttribute('aria-pressed', String(state.autoEyeView));
  btnAutoEyeView.innerHTML = `<span class="eye-icon">👁</span> Auto Eye-View: ${state.autoEyeView ? 'ON' : 'OFF'}`;
});

btnResetView.addEventListener('click', () => {
  if (state.inEyeView) exitSeatEyeView(true);
  const cfg = state.stadiumConfig;
  controls.enabled = true;
  animateCameraTo(
    new THREE.Vector3(...cfg.camera.initialPosition),
    new THREE.Vector3(...cfg.camera.target),
    BASE_BOWL_FOV,
    720
  );
});

btnClearFilter.addEventListener('click', () => {
  state.activeStandFilter = null;
  renderStandsList();
  updateSeatColors();
});

btnClearSeats.addEventListener('click', () => {
  state.selectedSeatIds.clear();
  updateSeatColors();
  renderSeatMatrix();
  renderCart();
  if (state.inEyeView && state.eyeSeat) {
    const { eyePos } = computeSeatEyePose(state.eyeSeat);
    updateEyeViewHud(state.eyeSeat, eyePos);
  }
});

btnSeatView.addEventListener('click', () => {
  const firstSelected = state.seats.find((s) => state.selectedSeatIds.has(s.id));
  if (firstSelected) enterSeatEyeView(firstSelected);
});

btnExitEyeView.addEventListener('click', () => {
  exitSeatEyeView(false);
});

btnEyePrevSeat.addEventListener('click', () => {
  if (!state.eyeSeat) return;
  const next = findAdjacentSeat(state.eyeSeat, 0, -1);
  if (next) enterSeatEyeView(next);
});

btnEyeNextSeat.addEventListener('click', () => {
  if (!state.eyeSeat) return;
  const next = findAdjacentSeat(state.eyeSeat, 0, 1);
  if (next) enterSeatEyeView(next);
});

btnEyeRowDown.addEventListener('click', () => {
  if (!state.eyeSeat) return;
  const next = findAdjacentSeat(state.eyeSeat, -1, 0);
  if (next) enterSeatEyeView(next);
});

btnEyeRowUp.addEventListener('click', () => {
  if (!state.eyeSeat) return;
  const next = findAdjacentSeat(state.eyeSeat, 1, 0);
  if (next) enterSeatEyeView(next);
});

btnEyeToggleSelect.addEventListener('click', () => {
  if (state.eyeSeat) {
    toggleSeatSelection(state.eyeSeat);
  }
});

btnBookNow.addEventListener('click', () => {
  const selected = state.seats.filter((s) => state.selectedSeatIds.has(s.id));
  if (selected.length === 0) return;

  const seatIds = selected.map((s) => s.id);
  const matchId = state.matchId || `${state.stadiumId}-m1`;

  // Save draft for checkout.html (server will always recompute authoritative prices!)
  try {
    sessionStorage.setItem(
      CHECKOUT_DRAFT_KEY,
      JSON.stringify({
        matchId,
        stadiumId: state.stadiumId,
        stadiumName: state.stadiumConfig.name,
        matchTitle: state.stadiumConfig.matchInfo.title,
        matchDate: state.stadiumConfig.matchInfo.date,
        seatIds,
        seats: selected.map((s) => ({
          id: s.id,
          standId: s.standId,
          standName: s.standName,
          tier: s.tier,
          row: s.row,
          seatNumber: s.seatNumber,
          price: s.price
        }))
      })
    );
  } catch {
    // Query string fallback still carries match & seatIds
  }

  const qs = new URLSearchParams({
    match: matchId,
    seats: seatIds.join(',')
  });
  window.location.href = `/checkout.html?${qs.toString()}`;
});

btnCloseModal.addEventListener('click', () => {
  bookingModal.classList.add('hidden');
});

bookingModal.addEventListener('click', (e) => {
  if (e.target === bookingModal) bookingModal.classList.add('hidden');
});

btnResetDemo.addEventListener('click', () => {
  loadStadium(state.stadiumId, state.matchId);
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!bookingModal.classList.contains('hidden')) {
      bookingModal.classList.add('hidden');
    } else if (state.inEyeView) {
      exitSeatEyeView(false);
    }
  }
});

// ---------- Resize & Animation Loop ----------

function handleResize() {
  const w = canvas.clientWidth || 1;
  const h = canvas.clientHeight || 1;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}

const resizeObserver = new ResizeObserver(handleResize);
resizeObserver.observe(canvas);
window.addEventListener('resize', handleResize);

function animate(now) {
  requestAnimationFrame(animate);

  if (state.ledTex) {
    state.ledTex.offset.x = (now * 0.00004) % 1;
  }

  // Animate DJ stage equalizer bars & sweeping party light cones
  const tSec = now * 0.001;
  for (let i = 0; i < state.equalizerBars.length; i++) {
    const bar = state.equalizerBars[i];
    const scaleY = 0.45 + 0.85 * Math.abs(Math.sin(tSec * 5.2 + i * 0.9));
    bar.scale.y = scaleY;
  }
  for (let i = 0; i < state.djCones.length; i++) {
    const cone = state.djCones[i];
    cone.rotation.z = Math.sin(tSec * 1.6 + i * 1.4) * 0.42;
    cone.rotation.x = Math.cos(tSec * 1.2 + i) * 0.25 + 0.28;
  }
  if (state.spiderPod) {
    state.spiderPod.position.x = Math.sin(tSec * 0.45) * 4.5;
    state.spiderPod.position.z = Math.cos(tSec * 0.35) * 6.5;
  }

  if (state.camAnim) {
    const elapsed = now - state.camAnim.startTime;
    const t = Math.min(1, elapsed / state.camAnim.duration);
    const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    camera.position.lerpVectors(state.camAnim.startPos, state.camAnim.endPos, ease);
    controls.target.lerpVectors(state.camAnim.startTarget, state.camAnim.endTarget, ease);
    camera.fov = THREE.MathUtils.lerp(state.camAnim.startFov, state.camAnim.endFov, ease);
    camera.updateProjectionMatrix();
    camera.lookAt(controls.target);

    if (t >= 1) {
      const done = state.camAnim.onDone;
      state.camAnim = null;
      if (!state.inEyeView) {
        controls.enabled = true;
        controls.update();
      }
      if (done) done();
    }
  } else if (!state.inEyeView) {
    controls.update();
  }

  renderer.render(scene, camera);
}

// Initialize from URL ?match=<id> or ?stadium=<id>
handleResize();
const initialParams = new URLSearchParams(window.location.search);
const initialMatch = initialParams.get('match');
const initialStadiumParam = initialParams.get('stadium');
const initialStadium = initialStadiumParam && STADIUM_BY_ID[initialStadiumParam] ? initialStadiumParam : 'wankhede';
loadStadium(initialStadium, initialMatch);
requestAnimationFrame(animate);
