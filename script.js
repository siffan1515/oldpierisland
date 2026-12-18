import * as THREE from 'three';

// === 0. 全域設定與統一狀態 ===
const CONFIG = {
    minDist: 18,
    maxDist: 65,
    minRotX: -1.5,
    maxRotX: 1.45,
    defaultRot: { x: 0.58, y: 0.55 },
    desktopDist: 28,
    mobilePortraitDist: 44,
    mobileLandscapeDist: 28
};

const MODES = {
    sunny: {
        riverY: 0.08, pondY: 0.25, gateY: 1.32, rain: false, cloud: 0xffffff,
        riverPct: '24%', pondPct: '32%', gateText: '閘門：開啟排水', gateClosed: false
    },
    storm: {
        riverY: 0.68, pondY: 0.78, gateY: 0.52, rain: true, cloud: 0x64748b,
        riverPct: '92%', pondPct: '86%', gateText: '🔒 閘門：關閉防倒灌', gateClosed: true
    },
    drain: {
        riverY: 0.14, pondY: 0.42, gateY: 1.32, rain: false, cloud: 0xe2e8f0,
        riverPct: '35%', pondPct: '55%', gateText: '閘門：開啟放水', gateClosed: false
    }
};

const LANDMARKS = [
    {
        id: 'pond',
        chip: '💧 調節池',
        title: '💧 調節池（生態滲透池）',
        rot: { x: 0.72, y: 0.75 },
        desc: '舊港島的「超級大海綿」！晴天是招潮蟹與水筆仔的生態小公園；暴雨漲潮時會把雨水裝進來排隊，等退潮再放回頭前溪。'
    },
    {
        id: 'gates',
        chip: '🚪 防潮閘門',
        title: '🚪 防潮閘門（2 座）',
        rot: { x: 0.45, y: 1.35 },
        desc: '守在排水出口的「單向防盜門」！外河漲潮時水壓會把門壓緊關閉、防止倒灌；退潮時則會自動打開排水。'
    },
    {
        id: 'drain',
        chip: '〰️ 堤後排水',
        title: '〰️ 堤後排水溝（340m）',
        rot: { x: 0.85, y: 0.25 },
        desc: '緊貼在環島護岸內側的「排水高速公路」，負責收集島上居民的雨水，引導到調節池或防潮閘門。'
    },
    {
        id: 'temple',
        chip: '⛩️ 安瀾宮',
        title: '⛩️ 安瀾宮',
        rot: { x: 0.55, y: -0.65 },
        desc: '舊港里的信仰中心，廟名「安瀾」代表居民祈求風平浪靜、出入平安的心願。'
    },
    {
        id: 'bridge',
        chip: '🌉 舊港大橋',
        title: '🌉 舊港大橋',
        rot: { x: 0.5, y: -1.15 },
        desc: '連接舊港島與新竹市區的重要橋樑，站在橋上就能看見頭前溪奔流入海的景色！'
    }
];

function detectBestMode() {
    const ua = navigator.userAgent;
    const isTouch = navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
    const isPhone = /Android|iPhone|iPod|Mobile/i.test(ua);
    const isIPad = /iPad/i.test(ua) || (ua.includes('Macintosh') && isTouch);
    return (isPhone || isIPad || (isTouch && window.innerWidth <= 1024)) ? 'mobile' : 'desktop';
}

function getDefaultDistance(mode = state.deviceMode) {
    if (mode === 'desktop') return CONFIG.desktopDist;
    return window.innerHeight > window.innerWidth ? CONFIG.mobilePortraitDist : CONFIG.mobileLandscapeDist;
}

const state = {
    deviceMode: detectBestMode(),
    camDistance: CONFIG.desktopDist,
    targetCamDistance: CONFIG.desktopDist,
    targetRotX: CONFIG.defaultRot.x,
    targetRotY: CONFIG.defaultRot.y,
    targetRiverY: MODES.sunny.riverY,
    targetPondY: MODES.sunny.pondY,
    targetGateY: MODES.sunny.gateY,
    targetCloudColor: new THREE.Color(MODES.sunny.cloud),
    isDragging: false,
    pointerDownPos: { x: 0, y: 0 },
    lastPointerPos: { x: 0, y: 0 },
    initialPinchDist: null,
    activeLandmarkId: null
};
state.camDistance = state.targetCamDistance = getDefaultDistance(state.deviceMode);

// === 1. DOM 參照 ===
const ui = {
    container: document.getElementById('three-container'),
    zoomSlider: document.getElementById('zoom-slider'),
    zoomInBtn: document.getElementById('zoom-in-btn'),
    zoomOutBtn: document.getElementById('zoom-out-btn'),
    resetViewBtn: document.getElementById('reset-view-btn'),
    riverMeter: document.getElementById('river-meter'),
    pondMeter: document.getElementById('pond-meter'),
    gateBadge: document.getElementById('gate-badge'),
    infoSheet: document.getElementById('info-sheet'),
    infoTitle: document.getElementById('info-title'),
    infoDesc: document.getElementById('info-desc'),
    closeSheetBtn: document.getElementById('close-sheet-btn'),
    landmarkStrip: document.getElementById('landmark-strip'),
    video: document.getElementById('ar-video'),
    handCanvas: document.getElementById('hand-canvas'),
    pinchStatus: document.getElementById('pinch-status'),
    pinchText: document.getElementById('pinch-text'),
    startOverlay: document.getElementById('start-overlay'),
    startBtn: document.getElementById('start-ar-btn')
};

function haptic(ms = 18) {
    if (navigator.vibrate) navigator.vibrate(ms);
}

// === 2. Three.js 場景與燈光 ===
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 150);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
ui.container.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xfffdf5, 0x4b6a4f, 1.05));
const dirLight = new THREE.DirectionalLight(0xfff3d6, 1.35);
dirLight.position.set(14, 24, 16);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(1024, 1024);
dirLight.shadow.bias = -0.001;
scene.add(dirLight);

const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.45);
rimLight.position.set(-14, 10, -14);
scene.add(rimLight);

const bottomLight = new THREE.DirectionalLight(0xdbeafe, 0.75);
bottomLight.position.set(0, -18, 6);
scene.add(bottomLight);

function updateCameraPosition() {
    camera.position.set(0, state.camDistance * 0.38, state.camDistance);
    camera.lookAt(0, 0, 0);
}
updateCameraPosition();

// === 3. 舊港島 3D 模型建置 ===
const islandGroup = new THREE.Group();
islandGroup.rotation.set(state.targetRotX, state.targetRotY, 0);
scene.add(islandGroup);

const clickableObjects = [];
function markClickable(obj, landmarkId) {
    obj.traverse(child => {
        if (child.isMesh) {
            child.userData.landmarkId = landmarkId;
            clickableObjects.push(child);
        }
    });
}

// A. 浮空島底部（地質分層＋含水層＋岩盤＋卵石＋樹根）
const baseSoil = new THREE.Mesh(
    new THREE.CylinderGeometry(10.6, 10.0, 0.9, 48),
    new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.95 })
);
baseSoil.position.y = -0.75;
baseSoil.receiveShadow = true;
islandGroup.add(baseSoil);

const aquifer = new THREE.Mesh(
    new THREE.CylinderGeometry(9.95, 8.8, 0.85, 40),
    new THREE.MeshStandardMaterial({
        color: 0x0ea5e9, emissive: 0x0369a1, emissiveIntensity: 0.25,
        transparent: true, opacity: 0.72, roughness: 0.25
    })
);
aquifer.position.y = -1.62;
islandGroup.add(aquifer);

const bedrock = new THREE.Mesh(
    new THREE.CylinderGeometry(8.7, 2.2, 2.6, 18),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.95, flatShading: true })
);
bedrock.position.y = -3.35;
islandGroup.add(bedrock);

const underRockMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9, flatShading: true });
[
    [3.2, -2.9, 2.1, 1.3], [-3.8, -3.1, -1.5, 1.4], [0.5, -4.5, 1.2, 1.6],
    [-2.2, -2.7, 3.6, 1.1], [4.5, -2.6, -2.4, 1.2], [-1.0, -3.4, -4.2, 1.3]
].forEach(([x, y, z, s]) => {
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(s * 0.7, 0), underRockMat);
    stone.position.set(x, y, z);
    stone.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
    islandGroup.add(stone);
});

const rootMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.9 });
[
    [-4.2, -2.2, -3.1, 0.3], [-3.4, -2.4, -3.8, -0.2],
    [2.1, -2.5, 1.6, 0.25], [0.2, -3.8, -0.6, -0.15]
].forEach(([x, y, z, tilt]) => {
    const root = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.04, 2.6, 6), rootMat);
    root.position.set(x, y - 0.8, z);
    root.rotation.set(tilt, 0, tilt * 1.2);
    islandGroup.add(root);
});

const baseBorder = new THREE.Mesh(
    new THREE.TorusGeometry(10.6, 0.16, 12, 64),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 })
);
baseBorder.rotation.x = Math.PI / 2;
baseBorder.position.y = -0.32;
islandGroup.add(baseBorder);

// B. 頭前溪
const river = new THREE.Mesh(
    new THREE.CylinderGeometry(10.45, 10.45, 0.35, 48),
    new THREE.MeshStandardMaterial({ color: 0x2aa8d8, transparent: true, opacity: 0.78, roughness: 0.15, metalness: 0.2 })
);
river.position.y = state.targetRiverY;
river.receiveShadow = true;
islandGroup.add(river);

// C. 舊港島主體
const islandShape = new THREE.Shape();
islandShape.moveTo(-6.2, -7.2);
islandShape.quadraticCurveTo(-8.2, -2.0, -7.2, 3.0);
islandShape.quadraticCurveTo(-5.0, 6.8, 3.8, 7.2);
islandShape.quadraticCurveTo(8.0, 6.0, 7.8, 1.5);
islandShape.quadraticCurveTo(6.5, -4.5, -0.5, -7.5);
islandShape.quadraticCurveTo(-4.0, -8.5, -6.2, -7.2);

const sandBeach = new THREE.Mesh(
    new THREE.ExtrudeGeometry(islandShape, { depth: 0.75, bevelEnabled: true, bevelSegments: 3, bevelSize: 0.55, bevelThickness: 0.18 }),
    new THREE.MeshStandardMaterial({ color: 0xe6cfa8, roughness: 0.95 })
);
sandBeach.rotation.x = Math.PI / 2;
sandBeach.position.y = 0.65;
sandBeach.receiveShadow = true;
islandGroup.add(sandBeach);

const island = new THREE.Mesh(
    new THREE.ExtrudeGeometry(islandShape, { depth: 0.55, bevelEnabled: true, bevelSegments: 3, bevelSize: 0.25, bevelThickness: 0.15 }),
    new THREE.MeshStandardMaterial({ color: 0x76b865, roughness: 0.88 })
);
island.rotation.x = Math.PI / 2;
island.position.y = 0.95;
island.receiveShadow = true;
island.castShadow = true;
islandGroup.add(island);

// D. 環島護岸
const leveePoints = islandShape.getPoints(48).map(p => new THREE.Vector3(p.x, 1.12, p.y));
const levee = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leveePoints, true), 64, 0.36, 8, true),
    new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.7 })
);
levee.scale.set(1, 0.6, 1);
levee.position.y = 0.46;
levee.castShadow = levee.receiveShadow = true;
islandGroup.add(levee);

// E. 調節池（可點擊）
const pondBasin = new THREE.Mesh(
    new THREE.CylinderGeometry(2.7, 2.05, 0.45, 28),
    new THREE.MeshStandardMaterial({ color: 0x8d7b60, roughness: 1 })
);
pondBasin.scale.set(1.25, 1, 0.95);
pondBasin.position.set(-3.6, 0.8, -3.5);
pondBasin.receiveShadow = true;
islandGroup.add(pondBasin);

const pondWater = new THREE.Mesh(
    new THREE.CylinderGeometry(2.5, 2.1, 0.55, 28),
    new THREE.MeshStandardMaterial({ color: 0x1fb6c9, transparent: true, opacity: 0.86, roughness: 0.12, metalness: 0.15 })
);
pondWater.scale.set(1.22, 1, 0.92);
pondWater.position.set(-3.6, state.targetPondY + 0.35, -3.5);
islandGroup.add(pondWater);
markClickable(pondBasin, 'pond');
markClickable(pondWater, 'pond');

const rockMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 });
[[-5.8, -3.8], [-5.5, -2.5], [-2.0, -5.0], [-1.3, -3.6], [-4.5, -5.2]].forEach(([x, z], i) => {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28 + (i % 2) * 0.12, 1), rockMat);
    rock.position.set(x, 1.0, z);
    rock.scale.y = 0.65;
    rock.castShadow = true;
    islandGroup.add(rock);
});

const deck = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.15, 1.4),
    new THREE.MeshStandardMaterial({ color: 0xb07237, roughness: 0.85 })
);
deck.position.set(-5.6, 1.18, -6.8);
deck.rotation.y = 0.55;
deck.castShadow = true;
islandGroup.add(deck);

// F. 堤後排水溝（可點擊）
const drainFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.88, 0.14, 7.3),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.8 })
);
drainFrame.position.set(-1.6, 0.96, 0.2);
drainFrame.rotation.y = 0.42;
islandGroup.add(drainFrame);

const drainWater = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.17, 7.1),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.2 })
);
drainWater.position.set(-1.6, 0.98, 0.2);
drainWater.rotation.y = 0.42;
islandGroup.add(drainWater);
markClickable(drainFrame, 'drain');
markClickable(drainWater, 'drain');

// G. 2 座防潮閘門（可點擊）
const gates = [];
[{ x: -6.9, z: -2.4, rot: 0.15 }, { x: -6.6, z: 0.2, rot: -0.1 }].forEach(gp => {
    const frame = new THREE.Group();
    frame.position.set(gp.x, 0.2, gp.z);
    frame.rotation.y = gp.rot;

    const pMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6 });
    const leftP = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.2, 0.35), pMat);
    leftP.position.set(0, 1.05, -0.58);
    const rightP = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.2, 0.35), pMat);
    rightP.position.set(0, 1.05, 0.58);
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.38, 1.6), pMat);
    topBeam.position.set(0, 2.05, 0);
    leftP.castShadow = rightP.castShadow = topBeam.castShadow = true;

    const door = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 1.15, 0.88),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.35, roughness: 0.35 })
    );
    door.position.set(0, 1.15, 0);
    door.castShadow = true;
    gates.push(door);

    frame.add(leftP, rightP, topBeam, door);
    islandGroup.add(frame);
    markClickable(frame, 'gates');
});

// H. 安瀾宮（可點擊）與聚落小屋
const temple = new THREE.Group();
temple.position.set(2.5, 0.95, 1.0);
const tBase = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, 1.7), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
tBase.position.y = 0.11;
const tBody = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.85, 1.3), new THREE.MeshStandardMaterial({ color: 0xfef3c7 }));
tBody.position.y = 0.62;
const tRoof1 = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.45, 4), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 }));
tRoof1.position.y = 1.22;
tRoof1.rotation.y = Math.PI / 4;
const tRoof2 = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.4, 4), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5 }));
tRoof2.position.y = 1.56;
tRoof2.rotation.y = Math.PI / 4;
[tBase, tBody, tRoof1, tRoof2].forEach(m => { m.castShadow = true; m.receiveShadow = true; });
temple.add(tBase, tBody, tRoof1, tRoof2);
islandGroup.add(temple);
markClickable(temple, 'temple');

function addHouse(x, z, w, h, d, wallColor, roofColor, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, 0.95, z);
    g.rotation.y = rotY;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.75 }));
    body.position.y = h / 2;
    body.castShadow = body.receiveShadow = true;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.82, h * 0.55, 4), new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.6 }));
    roof.position.y = h + h * 0.24;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.28, h * 0.28, d + 0.04), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    win.position.y = h * 0.52;
    g.add(body, roof, win);
    islandGroup.add(g);
}
addHouse(1.5, 4.2, 1.45, 0.85, 1.2, 0xf3e5ab, 0x0f766e, 0.2);
addHouse(4.2, -0.5, 1.0, 0.72, 1.0, 0xffffff, 0x64748b, -0.1);
addHouse(3.8, 2.2, 1.1, 0.88, 1.0, 0xf1f5f9, 0xd97706, 0.15);
addHouse(0.8, 2.1, 0.9, 0.65, 1.0, 0xfef9c3, 0x475569, -0.2);
addHouse(4.8, 3.6, 0.95, 0.75, 0.9, 0xe2e8f0, 0x3b82f6, 0.3);

// I. 舊港大橋（可點擊）
const bridgeGroup = new THREE.Group();
bridgeGroup.position.set(8.2, 1.72, 4.6);
bridgeGroup.rotation.y = -0.35;
const deckMesh = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.24, 1.7), new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.6 }));
deckMesh.castShadow = true;
const railMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
const rail1 = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.25, 0.12), railMat);
rail1.position.set(0, 0.24, 0.78);
const rail2 = rail1.clone();
rail2.position.z = -0.78;
bridgeGroup.add(deckMesh, rail1, rail2);
for (let i = -3; i <= 3; i += 2) {
    const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 2.4, 10), new THREE.MeshStandardMaterial({ color: 0x64748b }));
    pier.position.set(i * 1.4, -1.2, 0);
    bridgeGroup.add(pier);
}
islandGroup.add(bridgeGroup);
markClickable(bridgeGroup, 'bridge');

// J. 紅樹林樹叢
function addTree(x, z, scale = 1, tint = 0x2f855a) {
    const g = new THREE.Group();
    g.position.set(x, 0.95, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * scale, 0.12 * scale, 0.55 * scale, 6), new THREE.MeshStandardMaterial({ color: 0x6d4c41 }));
    trunk.position.y = 0.25 * scale;
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46 * scale, 1), new THREE.MeshStandardMaterial({ color: tint, roughness: 0.8 }));
    leaf.position.y = 0.72 * scale;
    leaf.castShadow = true;
    g.add(trunk, leaf);
    islandGroup.add(g);
}
[
    [-5.8, -4.6, 1.0, 0x2f855a], [-5.2, -5.8, 0.85, 0x38a169], [-2.0, -5.9, 1.1, 0x276749],
    [-1.0, -4.2, 0.9, 0x2f855a], [-5.5, -1.2, 1.05, 0x38a169], [-3.8, 2.4, 0.95, 0x276749],
    [-2.5, 4.5, 1.1, 0x2f855a], [0.2, -2.5, 0.85, 0x48bb78], [5.5, -2.8, 1.0, 0x2f855a], [5.8, -1.2, 0.9, 0x38a169]
].forEach(([x, z, s, c]) => addTree(x, z, s, c));

// K. 漂浮 3D 小雲朵
const clouds = [];
const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, transparent: true, opacity: 0.9 });
function addCloud(x, y, z, s = 1) {
    const cg = new THREE.Group();
    cg.position.set(x, y, z);
    [[0, 0, 0, 0.7], [0.65, -0.1, 0.1, 0.55], [-0.6, -0.12, -0.1, 0.5]].forEach(([px, py, pz, r]) => {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(r * s, 12, 12), cloudMat);
        puff.position.set(px * s, py * s, pz * s);
        cg.add(puff);
    });
    cg.userData = { baseX: x, speed: 0.35 + Math.random() * 0.25, phase: Math.random() * Math.PI * 2 };
    clouds.push(cg);
    islandGroup.add(cg);
}
addCloud(-4.5, 6.2, -2.5, 1.05);
addCloud(3.8, 6.8, -1.5, 1.15);
addCloud(0.5, 6.0, 3.8, 0.9);

// L. 降雨粒子
const rainCount = 650;
const rainGeo = new THREE.BufferGeometry();
const rainPositions = new Float32Array(rainCount * 3);
for (let i = 0; i < rainCount; i++) {
    rainPositions[i * 3] = (Math.random() - 0.5) * 20;
    rainPositions[i * 3 + 1] = Math.random() * 12;
    rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 20;
}
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: 0xbae6fd, size: 0.15, transparent: true, opacity: 0.85 }));
rain.visible = false;
islandGroup.add(rain);

// === 4. 核心控制函式 ===
function clampRotX(val) {
    return Math.max(CONFIG.minRotX, Math.min(CONFIG.maxRotX, val));
}

function setDistance(val, instant = false) {
    const clamped = Math.max(CONFIG.minDist, Math.min(CONFIG.maxDist, val));
    state.targetCamDistance = clamped;
    ui.zoomSlider.value = Math.round(clamped);
    if (instant) {
        state.camDistance = clamped;
        updateCameraPosition();
    }
}

function applyDeviceMode(mode) {
    state.deviceMode = mode;
    document.body.classList.toggle('desktop-mode', mode === 'desktop');
    setDistance(getDefaultDistance(mode), true);
}

function setWeatherMode(modeKey) {
    const m = MODES[modeKey];
    if (!m) return;
    haptic();
    document.querySelectorAll('.mode-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === modeKey));
    state.targetRiverY = m.riverY;
    state.targetPondY = m.pondY;
    state.targetGateY = m.gateY;
    state.targetCloudColor.setHex(m.cloud);
    rain.visible = m.rain;
    document.body.classList.toggle('is-storm', modeKey === 'storm');

    if (ui.riverMeter) ui.riverMeter.style.width = m.riverPct;
    if (ui.pondMeter) ui.pondMeter.style.width = m.pondPct;
    if (ui.gateBadge) {
        ui.gateBadge.textContent = m.gateText;
        ui.gateBadge.className = `gate-badge ${m.gateClosed ? 'closed' : 'open'}`;
    }
}

function selectLandmark(landmarkId) {
    const lm = LANDMARKS.find(item => item.id === landmarkId);
    if (!lm) return;
    haptic();
    state.activeLandmarkId = lm.id;
    document.querySelectorAll('.lm-chip').forEach(c => c.classList.toggle('active', c.dataset.id === lm.id));
    ui.infoTitle.textContent = lm.title;
    ui.infoDesc.textContent = lm.desc;
    ui.infoSheet.hidden = false;
    state.targetRotX = clampRotX(lm.rot.x);
    state.targetRotY = lm.rot.y;
}

function clearLandmarkSelection() {
    state.activeLandmarkId = null;
    ui.infoSheet.hidden = true;
    document.querySelectorAll('.lm-chip').forEach(c => c.classList.remove('active'));
}

// 初始化 UI
applyDeviceMode(state.deviceMode);

LANDMARKS.forEach(lm => {
    const chip = document.createElement('button');
    chip.className = 'lm-chip';
    chip.dataset.id = lm.id;
    chip.textContent = lm.chip;
    chip.addEventListener('click', () => selectLandmark(lm.id));
    ui.landmarkStrip.appendChild(chip);
});

ui.closeSheetBtn.addEventListener('click', clearLandmarkSelection);
ui.zoomSlider.addEventListener('input', e => setDistance(Number(e.target.value), true));
ui.zoomInBtn.addEventListener('click', () => setDistance(state.targetCamDistance - 5));
ui.zoomOutBtn.addEventListener('click', () => setDistance(state.targetCamDistance + 5));
ui.resetViewBtn.addEventListener('click', () => {
    state.targetRotX = CONFIG.defaultRot.x;
    state.targetRotY = CONFIG.defaultRot.y;
    setDistance(getDefaultDistance());
    clearLandmarkSelection();
});
document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.addEventListener('click', () => setWeatherMode(btn.dataset.mode));
});

// === 5. 滑鼠／觸控／3D 點擊（Raycaster）互動 ===
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();

function getHitLandmark(clientX, clientY) {
    pointerNDC.x = (clientX / window.innerWidth) * 2 - 1;
    pointerNDC.y = -(clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObjects(clickableObjects, false);
    return hits.length > 0 ? hits[0].object.userData.landmarkId : null;
}

// 滑鼠拖曳、懸停指標與點擊
renderer.domElement.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse') return;
    state.isDragging = true;
    state.pointerDownPos = { x: e.clientX, y: e.clientY };
    state.lastPointerPos = { x: e.clientX, y: e.clientY };
});

window.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    if (state.isDragging) {
        state.targetRotY += (e.clientX - state.lastPointerPos.x) * 0.008;
        state.targetRotX = clampRotX(state.targetRotX + (e.clientY - state.lastPointerPos.y) * 0.006);
        state.lastPointerPos = { x: e.clientX, y: e.clientY };
    } else if (state.deviceMode === 'desktop') {
        const hitId = getHitLandmark(e.clientX, e.clientY);
        renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
    }
});

window.addEventListener('pointerup', e => {
    if (e.pointerType !== 'mouse' || !state.isDragging) return;
    state.isDragging = false;
    const moved = Math.hypot(e.clientX - state.pointerDownPos.x, e.clientY - state.pointerDownPos.y);
    if (moved < 6) {
        const hitId = getHitLandmark(e.clientX, e.clientY);
        if (hitId) selectLandmark(hitId);
    }
});

// 觸控旋轉、雙指縮放與點擊地標
renderer.domElement.addEventListener('touchstart', e => {
    if (e.touches.length === 1) {
        state.isDragging = true;
        state.pointerDownPos = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        state.lastPointerPos = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    } else if (e.touches.length === 2) {
        state.isDragging = false;
        state.initialPinchDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
        );
    }
}, { passive: true });

renderer.domElement.addEventListener('touchmove', e => {
    if (e.touches.length === 1 && state.isDragging) {
        state.targetRotY += (e.touches[0].clientX - state.lastPointerPos.x) * 0.008;
        state.targetRotX = clampRotX(state.targetRotX + (e.touches[0].clientY - state.lastPointerPos.y) * 0.006);
        state.lastPointerPos = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    } else if (e.touches.length === 2 && state.initialPinchDist !== null) {
        const newDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
        );
        setDistance(state.targetCamDistance + (state.initialPinchDist - newDist) * 0.08, true);
        state.initialPinchDist = newDist;
    }
}, { passive: true });

renderer.domElement.addEventListener('touchend', e => {
    if (e.changedTouches.length === 1 && state.isDragging) {
        const t = e.changedTouches[0];
        const moved = Math.hypot(t.clientX - state.pointerDownPos.x, t.clientY - state.pointerDownPos.y);
        if (moved < 8) {
            const hitId = getHitLandmark(t.clientX, t.clientY);
            if (hitId) selectLandmark(hitId);
        }
    }
    state.isDragging = false;
    state.initialPinchDist = null;
});

// 電腦版滾輪縮放與鍵盤快捷鍵
renderer.domElement.addEventListener('wheel', e => {
    if (state.deviceMode === 'desktop') {
        e.preventDefault();
        setDistance(state.targetCamDistance + e.deltaY * 0.025);
    }
}, { passive: false });

window.addEventListener('keydown', e => {
    if (state.deviceMode !== 'desktop') return;
    if (e.key === '1') setWeatherMode('sunny');
    if (e.key === '2') setWeatherMode('storm');
    if (e.key === '3') setWeatherMode('drain');
    if (e.key.toLowerCase() === 'r') ui.resetViewBtn.click();
});

// === 6. 鏡頭與 AI 捏合手勢偵測（支援手機後鏡頭 ＋ 電腦前鏡頭） ===
const ctx = ui.handCanvas.getContext('2d');
const desktopCamBtn = document.getElementById('desktop-cam-btn');
let handPoseModel = null, isDetecting = false, isPinching = false, prevPinchX = null, prevPinchY = null;

function setPinchUI(text, stateClass = '') {
    if (ui.pinchText) ui.pinchText.textContent = text;
    ui.pinchStatus.className = 'status-pill' + (stateClass ? ` ${stateClass}` : '');
}

function getKeypoint(hand, name, idx) {
    return hand[name] || (hand.keypoints && hand.keypoints[idx]) || null;
}

async function startHandTracking(isDesktop = false) {
    const stream = await navigator.mediaDevices.getUserMedia({
        video: {
            facingMode: isDesktop ? 'user' : { ideal: 'environment' },
            width: { ideal: 320 },
            height: { ideal: 240 }
        },
        audio: false
    });
    ui.video.srcObject = stream;
    ui.video.width = 320;
    ui.video.height = 240;
    await ui.video.play();

    if (isDesktop) {
        document.body.classList.add('cam-active');
    } else {
        ui.startOverlay.style.display = 'none';
    }

    setPinchUI('下載 AI 模型中...');
    if (!handPoseModel) {
        handPoseModel = await ml5.handPose({ maxHands: 1, flipped: false, runtime: 'mediapipe' });
    }
    setPinchUI('AI 已啟動！請伸出手', 'ready');
    isDetecting = true;
    detectLoop();
}

function stopHandTracking() {
    isDetecting = false;
    isPinching = false;
    prevPinchX = prevPinchY = null;
    if (ui.video.srcObject) {
        ui.video.srcObject.getTracks().forEach(t => t.stop());
        ui.video.srcObject = null;
    }
    ctx.clearRect(0, 0, ui.handCanvas.width, ui.handCanvas.height);
    document.body.classList.remove('cam-active');
    setPinchUI('手勢鏡頭已關閉');
}

async function detectLoop() {
    if (!isDetecting || !handPoseModel) return;
    try {
        if (ui.video.readyState >= 2) {
            drawAndControlHand(await handPoseModel.detect(ui.video));
        }
    } catch (err) {
        console.warn(err);
    }
    requestAnimationFrame(detectLoop);
}

function drawAndControlHand(results) {
    // 手部骨架連線表（MediaPipe 21 個關鍵點）
    const HAND_CONNECTIONS = [
        [0, 1], [1, 2], [2, 3], [3, 4],       // 大拇指
        [0, 5], [5, 6], [6, 7], [7, 8],       // 食指
        [5, 9], [9, 10], [10, 11], [11, 12],  // 中指
        [9, 13], [13, 14], [14, 15], [15, 16],// 無名指
        [13, 17], [17, 18], [18, 19], [19, 20], // 小指
        [0, 17]                               // 手掌底邊
    ];

    function drawAndControlHand(results) {
        const isDesktop = state.deviceMode === 'desktop';
        const w = isDesktop ? 220 : window.innerWidth;
        const h = isDesktop ? 165 : window.innerHeight;
        ui.handCanvas.width = w;
        ui.handCanvas.height = h;
        ctx.clearRect(0, 0, w, h);

        if (!results || results.length === 0) {
            isPinching = false;
            prevPinchX = prevPinchY = null;
            setPinchUI('將手放到鏡頭前', 'ready');
            return;
        }

        const hand = results[0];
        const wrist = getKeypoint(hand, 'wrist', 0);
        const middleBase = getKeypoint(hand, 'middle_finger_mcp', 9);
        const thumbTip = getKeypoint(hand, 'thumb_tip', 4);
        const indexTip = getKeypoint(hand, 'index_finger_tip', 8);
        if (!wrist || !middleBase || !thumbTip || !indexTip) return;

        const sx = w / (ui.video.videoWidth || 320);
        const sy = h / (ui.video.videoHeight || 240);
        const palmSize = Math.hypot(wrist.x - middleBase.x, wrist.y - middleBase.y);
        const pinchNow = Math.hypot(thumbTip.x - indexTip.x, thumbTip.y - indexTip.y) < palmSize * 0.52;

        const tx = thumbTip.x * sx;
        const ty = thumbTip.y * sy;
        const ix = indexTip.x * sx;
        const iy = indexTip.y * sy;
        const cx = (tx + ix) / 2;
        const cy = (ty + iy) / 2;

        // 1. 畫出完整手部骨架連線
        if (hand.keypoints && hand.keypoints.length >= 21) {
            ctx.strokeStyle = pinchNow ? 'rgba(0, 245, 255, 0.85)' : 'rgba(0, 255, 136, 0.78)';
            ctx.lineWidth = isDesktop ? 2 : 3;
            ctx.beginPath();
            for (const [a, b] of HAND_CONNECTIONS) {
                const pA = hand.keypoints[a];
                const pB = hand.keypoints[b];
                if (!pA || !pB) continue;
                ctx.moveTo(pA.x * sx, pA.y * sy);
                ctx.lineTo(pB.x * sx, pB.y * sy);
            }
            ctx.stroke();

            // 2. 畫出 21 個關鍵點
            ctx.fillStyle = '#00ff88';
            for (const kp of hand.keypoints) {
                ctx.beginPath();
                ctx.arc(kp.x * sx, kp.y * sy, isDesktop ? 3 : 4.5, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // 3. 畫出拇指與食指之間的距離連線
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(ix, iy);
        ctx.strokeStyle = pinchNow ? '#00f5ff' : 'rgba(255, 255, 255, 0.75)';
        ctx.lineWidth = isDesktop ? 2.5 : 3.5;
        ctx.stroke();

        // 4. 高亮顯示拇指指尖與食指指尖
        ctx.beginPath();
        ctx.arc(tx, ty, isDesktop ? 6 : 10, 0, Math.PI * 2);
        ctx.arc(ix, iy, isDesktop ? 6 : 10, 0, Math.PI * 2);
        ctx.fillStyle = pinchNow ? '#00f5ff' : 'rgba(255, 255, 255, 0.9)';
        ctx.fill();

        // 5. 捏合光環與旋轉控制
        if (pinchNow) {
            ctx.beginPath();
            ctx.arc(cx, cy, isDesktop ? 13 : 22, 0, Math.PI * 2);
            ctx.strokeStyle = '#00f5ff';
            ctx.lineWidth = isDesktop ? 3 : 4;
            ctx.stroke();

            setPinchUI('捏合旋轉中！', 'pinching');
            if (isPinching && prevPinchX !== null) {
                const dir = isDesktop ? -1 : 1;
                const speed = isDesktop ? 0.025 : 0.012;
                state.targetRotY += (cx - prevPinchX) * speed * dir;
                state.targetRotX = clampRotX(state.targetRotX + (cy - prevPinchY) * (speed * 0.75));
            }
            prevPinchX = cx;
            prevPinchY = cy;
            isPinching = true;
        } else {
            setPinchUI('已看到手！捏合旋轉', 'ready');
            isPinching = false;
            prevPinchX = prevPinchY = null;
        }
    }
}

// === 7. 平滑動畫迴圈 ===
const clock = new THREE.Clock();
function animate() {
    requestAnimationFrame(animate);
    const t = clock.getElapsedTime();

    // 絲滑運鏡（旋轉＋縮放阻尼插值）
    islandGroup.rotation.x += (state.targetRotX - islandGroup.rotation.x) * 0.1;
    islandGroup.rotation.y += (state.targetRotY - islandGroup.rotation.y) * 0.1;
    state.camDistance += (state.targetCamDistance - state.camDistance) * 0.12;
    updateCameraPosition();

    // 水位與閘門動畫
    river.position.y += (state.targetRiverY + Math.sin(t * 1.8) * 0.025 - river.position.y) * 0.05;
    pondWater.position.y += ((state.targetPondY + 0.35) - pondWater.position.y) * 0.05;
    gates.forEach(g => g.position.y += (state.targetGateY - g.position.y) * 0.06);

    // 雲朵漂浮與降雨
    cloudMat.color.lerp(state.targetCloudColor, 0.04);
    clouds.forEach(c => {
        c.position.x = c.userData.baseX + Math.sin(t * c.userData.speed + c.userData.phase) * 0.8;
    });

    if (rain.visible) {
        const posArr = rain.geometry.attributes.position.array;
        for (let i = 0; i < rainCount; i++) {
            posArr[i * 3 + 1] -= 0.35;
            if (posArr[i * 3 + 1] < 0) posArr[i * 3 + 1] = 12;
        }
        rain.geometry.attributes.position.needsUpdate = true;
    }

    renderer.render(scene, camera);
}
animate();