import * as THREE from 'three';

// === 0. 智慧自動識別裝置（免手動切換，自動套用最適合的版本） ===
function detectBestMode() {
    const ua = navigator.userAgent;
    const isTouchDevice = navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
    const isPhoneUA = /Android|iPhone|iPod|Mobile/i.test(ua);
    // 相容新版 iPadOS（偽裝成 Macintosh 但具備多點觸控）
    const isIPad = /iPad/i.test(ua) || (ua.includes('Macintosh') && isTouchDevice);
    const isSmallScreen = window.innerWidth <= 1024;

    if (isPhoneUA || isIPad || (isTouchDevice && isSmallScreen)) {
        return 'mobile';
    }
    return 'desktop';
}

let currentMode = detectBestMode();

// === 1. 根據直式/橫式螢幕自動計算合適的相機距離 ===
function getDefaultDistance() {
    if (currentMode === 'desktop') return 28;
    const isPortrait = window.innerHeight > window.innerWidth;
    return isPortrait ? 44 : 28;
}

const container = document.getElementById('three-container');
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 150);
let camDistance = getDefaultDistance();

function updateCameraPosition() {
    camera.position.set(0, camDistance * 0.38, camDistance);
    camera.lookAt(0, 0, 0);
}
updateCameraPosition();

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

// === 溫潤日光與柔和陰影 ===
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

// 底部補光（翻看島底時不會一片死黑）
const bottomLight = new THREE.DirectionalLight(0xdbeafe, 0.75);
bottomLight.position.set(0, -18, 6);
scene.add(bottomLight);

// === 舊港島模型群組 ===
const islandGroup = new THREE.Group();
const defaultRotX = 0.58;
const defaultRotY = 0.55;
islandGroup.rotation.set(defaultRotX, defaultRotY, 0);
scene.add(islandGroup);

let targetRiverY = 0.08;
let targetPondY = 0.25;
let targetGateY = 1.32;
let targetCloudColor = new THREE.Color(0xffffff);

// === A. 精緻浮空島底部（地質分層＋含水層＋倒錐岩盤＋樹根） ===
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
        color: 0x0ea5e9,
        emissive: 0x0369a1,
        emissiveIntensity: 0.25,
        transparent: true,
        opacity: 0.72,
        roughness: 0.25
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

// === B. 頭前溪（半透明波光水面） ===
const riverMat = new THREE.MeshStandardMaterial({
    color: 0x2aa8d8,
    transparent: true,
    opacity: 0.78,
    roughness: 0.15,
    metalness: 0.2
});
const river = new THREE.Mesh(new THREE.CylinderGeometry(10.45, 10.45, 0.35, 48), riverMat);
river.position.y = targetRiverY;
river.receiveShadow = true;
islandGroup.add(river);

// === C. 舊港島主體（沙灘底＋翠綠草皮雙層） ===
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

// === D. 環島護岸與散步步道 ===
const leveePoints = islandShape.getPoints(48).map(p => new THREE.Vector3(p.x, 1.12, p.y));
const levee = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leveePoints, true), 64, 0.36, 8, true),
    new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.7 })
);
levee.scale.set(1, 0.6, 1);
levee.position.y = 0.46;
levee.castShadow = levee.receiveShadow = true;
islandGroup.add(levee);

// === E. 調節池（生態滲透池＋鵝卵石＋小木棧道） ===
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
pondWater.position.set(-3.6, targetPondY + 0.35, -3.5);
islandGroup.add(pondWater);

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

// === F. 堤後排水溝 ===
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

// === G. 2 座防潮閘門 ===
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
});

// === H. 精緻建築（安瀾宮、島港豐巢、聚落小屋） ===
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

// === I. 舊港大橋 ===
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

// === J. 紅樹林樹叢 ===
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

// === K. 漂浮 3D 小雲朵 ===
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

// === L. 降雨粒子 ===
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

// === 2. 縮放控制（滑桿 / 按鈕 / 雙指縮放 / 電腦滾輪） ===
const zoomSlider = document.getElementById('zoom-slider');
zoomSlider.value = Math.round(camDistance);

function setDistance(val) {
    camDistance = Math.max(18, Math.min(65, val));
    zoomSlider.value = Math.round(camDistance);
    updateCameraPosition();
}

// 套用智慧偵測的裝置模式
function applyDeviceMode(mode) {
    currentMode = mode;
    document.body.classList.toggle('desktop-mode', mode === 'desktop');
    setDistance(mode === 'desktop' ? 28 : getDefaultDistance());
}
applyDeviceMode(currentMode);

zoomSlider.addEventListener('input', e => setDistance(Number(e.target.value)));
document.getElementById('zoom-in-btn').addEventListener('click', () => setDistance(camDistance - 5));
document.getElementById('zoom-out-btn').addEventListener('click', () => setDistance(camDistance + 5));
document.getElementById('reset-view-btn').addEventListener('click', () => {
    islandGroup.rotation.set(defaultRotX, defaultRotY, 0);
    setDistance(getDefaultDistance());
});

// 電腦版專屬：滑鼠滾輪縮放
renderer.domElement.addEventListener('wheel', e => {
    if (currentMode === 'desktop') {
        e.preventDefault();
        setDistance(camDistance + e.deltaY * 0.025);
    }
}, { passive: false });

// 電腦版專屬：鍵盤 1 / 2 / 3 切換天氣，R 重置視角
window.addEventListener('keydown', e => {
    if (currentMode !== 'desktop') return;
    if (e.key === '1') document.querySelector('.mode-btn[data-mode="sunny"]')?.click();
    if (e.key === '2') document.querySelector('.mode-btn[data-mode="storm"]')?.click();
    if (e.key === '3') document.querySelector('.mode-btn[data-mode="drain"]')?.click();
    if (e.key.toLowerCase() === 'r') document.getElementById('reset-view-btn')?.click();
});

// === 3. 天氣情境切換 ＋ 水位儀表板連動 ===
const riverMeter = document.getElementById('river-meter');
const pondMeter = document.getElementById('pond-meter');
const gateBadge = document.getElementById('gate-badge');
const infoSheet = document.getElementById('info-sheet');
const infoTitle = document.getElementById('info-title');
const infoDesc = document.getElementById('info-desc');
const closeSheetBtn = document.getElementById('close-sheet-btn');
const landmarkStrip = document.getElementById('landmark-strip');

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

function haptic() {
    if (navigator.vibrate) navigator.vibrate(18);
}

document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        haptic();
        const modeKey = btn.dataset.mode;
        const m = MODES[modeKey];
        document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        targetRiverY = m.riverY;
        targetPondY = m.pondY;
        targetGateY = m.gateY;
        targetCloudColor.setHex(m.cloud);
        rain.visible = m.rain;

        // 電腦版同步切換天空暗色／晴天漸層
        document.body.classList.toggle('is-storm', modeKey === 'storm');

        if (riverMeter) riverMeter.style.width = m.riverPct;
        if (pondMeter) pondMeter.style.width = m.pondPct;
        if (gateBadge) {
            gateBadge.textContent = m.gateText;
            gateBadge.className = `gate-badge ${m.gateClosed ? 'closed' : 'open'}`;
        }
    });
});

// 地標圖鑑卡片
const LANDMARKS = [
    {
        chip: '💧 調節池',
        title: '💧 調節池（生態滲透池）',
        rot: { x: 0.72, y: 0.75 },
        desc: '舊港島的「超級大海綿」！晴天是招潮蟹與水筆仔的生態小公園；暴雨漲潮時會把雨水裝進來排隊，等退潮再放回頭前溪。'
    },
    {
        chip: '🚪 防潮閘門',
        title: '🚪 防潮閘門（2 座）',
        rot: { x: 0.45, y: 1.35 },
        desc: '守在排水出口的「單向防盜門」！外河漲潮時水壓會把門壓緊關閉、防止倒灌；退潮時則會自動打開排水。'
    },
    {
        chip: '〰️ 堤後排水',
        title: '〰️ 堤後排水溝（340m）',
        rot: { x: 0.85, y: 0.25 },
        desc: '緊貼在環島護岸內側的「排水高速公路」，負責收集島上居民的雨水，引導到調節池或防潮閘門。'
    },
    {
        chip: '⛩️ 安瀾宮',
        title: '⛩️ 安瀾宮',
        rot: { x: 0.55, y: -0.65 },
        desc: '舊港里的信仰中心，廟名「安瀾」代表居民祈求風平浪靜、出入平安的心願。'
    },
    {
        chip: '🌉 舊港大橋',
        title: '🌉 舊港大橋',
        rot: { x: 0.5, y: -1.15 },
        desc: '連接舊港島與新竹市區的重要橋樑，站在橋上就能看見頭前溪奔流入海的景色！'
    }
];

LANDMARKS.forEach(lm => {
    const chip = document.createElement('button');
    chip.className = 'lm-chip';
    chip.textContent = lm.chip;
    chip.addEventListener('click', () => {
        haptic();
        document.querySelectorAll('.lm-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        infoTitle.textContent = lm.title;
        infoDesc.textContent = lm.desc;
        infoSheet.hidden = false;

        islandGroup.rotation.x = lm.rot.x;
        islandGroup.rotation.y = lm.rot.y;
    });
    landmarkStrip.appendChild(chip);
});

closeSheetBtn.addEventListener('click', () => {
    infoSheet.hidden = true;
    document.querySelectorAll('.lm-chip').forEach(c => c.classList.remove('active'));
});

// === 4. 觸控旋轉 ＋ 雙指縮放 ===
let isDragging = false, lastX = 0, lastY = 0;
let initialPinchDist = null;

renderer.domElement.addEventListener('touchstart', e => {
    if (e.touches.length === 1) {
        isDragging = true; lastX = e.touches[0].clientX; lastY = e.touches[0].clientY;
    } else if (e.touches.length === 2) {
        isDragging = false;
        initialPinchDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
        );
    }
}, { passive: true });

renderer.domElement.addEventListener('touchmove', e => {
    if (e.touches.length === 1 && isDragging) {
        islandGroup.rotation.y += (e.touches[0].clientX - lastX) * 0.008;
        islandGroup.rotation.x = Math.max(-1.5, Math.min(1.45, islandGroup.rotation.x + (e.touches[0].clientY - lastY) * 0.006));
        lastX = e.touches[0].clientX; lastY = e.touches[0].clientY;
    } else if (e.touches.length === 2 && initialPinchDist !== null) {
        const newDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
        );
        setDistance(camDistance + (initialPinchDist - newDist) * 0.08);
        initialPinchDist = newDist;
    }
}, { passive: true });

renderer.domElement.addEventListener('touchend', () => { isDragging = false; initialPinchDist = null; });

renderer.domElement.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') { isDragging = true; lastX = e.clientX; lastY = e.clientY; }
});
window.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' && isDragging) {
        islandGroup.rotation.y += (e.clientX - lastX) * 0.008;
        islandGroup.rotation.x = Math.max(-1.5, Math.min(1.45, islandGroup.rotation.x + (e.clientY - lastY) * 0.006));
        lastX = e.clientX; lastY = e.clientY;
    }
});
window.addEventListener('pointerup', () => isDragging = false);

// === 5. 後鏡頭 AR + AI 捏合手勢偵測 ===
const video = document.getElementById('ar-video');
const handCanvas = document.getElementById('hand-canvas');
const ctx = handCanvas.getContext('2d');
const pinchStatus = document.getElementById('pinch-status');
const pinchText = document.getElementById('pinch-text');
const startOverlay = document.getElementById('start-overlay');
const startBtn = document.getElementById('start-ar-btn');

let handPoseModel = null, isDetecting = false, isPinching = false, prevPinchX = null, prevPinchY = null;

function setPinchUI(text, stateClass = '') {
    if (pinchText) pinchText.textContent = text;
    else pinchStatus.textContent = text;
    pinchStatus.className = 'status-pill' + (stateClass ? ` ${stateClass}` : '');
}

function getDist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function getKeypoint(hand, name, idx) {
    return hand[name] || (hand.keypoints && hand.keypoints[idx]) || null;
}

async function detectLoop() {
    if (!isDetecting || !handPoseModel) return;
    try {
        if (video.readyState >= 2) {
            drawAndControlHand(await handPoseModel.detect(video));
        }
    } catch (err) { console.warn(err); }
    requestAnimationFrame(detectLoop);
}

function drawAndControlHand(results) {
    handCanvas.width = window.innerWidth;
    handCanvas.height = window.innerHeight;
    ctx.clearRect(0, 0, handCanvas.width, handCanvas.height);

    if (!results || results.length === 0) {
        isPinching = false; prevPinchX = prevPinchY = null;
        setPinchUI('將手放到鏡頭前', 'ready');
        return;
    }

    const hand = results[0];
    const wrist = getKeypoint(hand, 'wrist', 0);
    const middleBase = getKeypoint(hand, 'middle_finger_mcp', 9);
    const thumbTip = getKeypoint(hand, 'thumb_tip', 4);
    const indexTip = getKeypoint(hand, 'index_finger_tip', 8);
    if (!wrist || !middleBase || !thumbTip || !indexTip) return;

    const sx = handCanvas.width / (video.videoWidth || 320);
    const sy = handCanvas.height / (video.videoHeight || 240);
    const palmSize = getDist(wrist, middleBase);
    const pinchNow = getDist(thumbTip, indexTip) < palmSize * 0.52;

    const cx = ((thumbTip.x + indexTip.x) / 2) * sx;
    const cy = ((thumbTip.y + indexTip.y) / 2) * sy;

    if (hand.keypoints) {
        ctx.fillStyle = '#00ff88';
        for (const kp of hand.keypoints) {
            ctx.beginPath();
            ctx.arc(kp.x * sx, kp.y * sy, 4, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    ctx.beginPath();
    ctx.arc(thumbTip.x * sx, thumbTip.y * sy, 10, 0, Math.PI * 2);
    ctx.arc(indexTip.x * sx, indexTip.y * sy, 10, 0, Math.PI * 2);
    ctx.fillStyle = pinchNow ? '#00f5ff' : 'rgba(255,255,255,0.85)';
    ctx.fill();

    if (pinchNow) {
        ctx.beginPath();
        ctx.arc(cx, cy, 20, 0, Math.PI * 2);
        ctx.strokeStyle = '#00f5ff';
        ctx.lineWidth = 4;
        ctx.stroke();

        setPinchUI('捏合旋轉中！', 'pinching');

        if (isPinching && prevPinchX !== null) {
            islandGroup.rotation.y += (cx - prevPinchX) * 0.012;
            islandGroup.rotation.x = Math.max(-1.5, Math.min(1.45, islandGroup.rotation.x + (cy - prevPinchY) * 0.009));
        }
        prevPinchX = cx; prevPinchY = cy; isPinching = true;
    } else {
        setPinchUI('已看到手！捏合旋轉', 'ready');
        isPinching = false; prevPinchX = prevPinchY = null;
    }
}

startBtn.addEventListener('click', async () => {
    startBtn.textContent = '啟動鏡頭與 AI 中...';
    startBtn.disabled = true;
    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: 'environment' }, width: { ideal: 320 }, height: { ideal: 240 } },
            audio: false
        });
        video.srcObject = stream;
        video.width = 320;
        video.height = 240;
        await video.play();
        startOverlay.style.display = 'none';

        setPinchUI('下載 AI 模型中...');
        handPoseModel = await ml5.handPose({ maxHands: 1, flipped: false, runtime: 'mediapipe' });
        setPinchUI('AI 已啟動！請伸出手', 'ready');
        isDetecting = true;
        detectLoop();
    } catch (err) {
        console.error(err);
        startBtn.disabled = false;
        startBtn.textContent = '啟動失敗，點我重試';
        setPinchUI('錯誤：' + err.message);
    }
});

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    applyDeviceMode(detectBestMode());
});

// === 6. 動畫迴圈 ===
const clock = new THREE.Clock();
function animate() {
    requestAnimationFrame(animate);
    const t = clock.getElapsedTime();

    river.position.y += (targetRiverY + Math.sin(t * 1.8) * 0.025 - river.position.y) * 0.05;
    pondWater.position.y += ((targetPondY + 0.35) - pondWater.position.y) * 0.05;
    gates.forEach(g => g.position.y += (targetGateY - g.position.y) * 0.06);

    cloudMat.color.lerp(targetCloudColor, 0.04);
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