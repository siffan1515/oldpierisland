import * as THREE from 'three';

// === 1. 根據直式/橫式螢幕自動計算合適的相機距離 ===
function getDefaultDistance() {
    const isPortrait = window.innerHeight > window.innerWidth;
    return isPortrait ? 44 : 28; // 手機直式拉遠到 44，才看得到整座島！
}

const container = document.getElementById('three-container');
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 150);
let camDistance = getDefaultDistance();

function updateCameraPosition() {
    camera.position.set(0, camDistance * 0.36, camDistance);
    camera.lookAt(0, 0, 0);
}
updateCameraPosition();

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(0x000000, 0);
container.appendChild(renderer.domElement);

// 燈光
scene.add(new THREE.HemisphereLight(0xffffff, 0x3b4d3f, 1.15));
const dirLight = new THREE.DirectionalLight(0xfff7e6, 1.25);
dirLight.position.set(12, 20, 14);
scene.add(dirLight);

// 把整個舊港島放進一個 Group（預設微俯視角度，清楚看到調節池與閘門）
const islandGroup = new THREE.Group();
const defaultRotX = 0.58;
const defaultRotY = 0.55;
islandGroup.rotation.set(defaultRotX, defaultRotY, 0);
scene.add(islandGroup);

// 狀態參數
let targetRiverY = 0.05;
let targetPondY = 0.25;
let targetGateY = 1.3;

// 頭前溪底座（半透明圓盤）
const riverMat = new THREE.MeshStandardMaterial({
    color: 0x3898c4,
    transparent: true,
    opacity: 0.72,
    roughness: 0.2
});
const river = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 10.5, 0.3, 40), riverMat);
river.position.y = targetRiverY;
islandGroup.add(river);

// 舊港島主體
const islandShape = new THREE.Shape();
islandShape.moveTo(-6.2, -7.2);
islandShape.quadraticCurveTo(-8.2, -2.0, -7.2, 3.0);
islandShape.quadraticCurveTo(-5.0, 6.8, 3.8, 7.2);
islandShape.quadraticCurveTo(8.0, 6.0, 7.8, 1.5);
islandShape.quadraticCurveTo(6.5, -4.5, -0.5, -7.5);
islandShape.quadraticCurveTo(-4.0, -8.5, -6.2, -7.2);

const island = new THREE.Mesh(
    new THREE.ExtrudeGeometry(islandShape, {
        depth: 0.95,
        bevelEnabled: true,
        bevelSegments: 3,
        steps: 1,
        bevelSize: 0.35,
        bevelThickness: 0.2
    }),
    new THREE.MeshStandardMaterial({ color: 0x6ea662, roughness: 0.9 })
);
island.rotation.x = Math.PI / 2;
island.position.y = 0.85;
islandGroup.add(island);

// 環島護岸
const leveePoints = islandShape.getPoints(48).map(p => new THREE.Vector3(p.x, 1.05, p.y));
const levee = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leveePoints, true), 64, 0.38, 6, true),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.75 })
);
levee.scale.set(1, 0.65, 1);
levee.position.y = 0.42;
islandGroup.add(levee);

// 調節池
const pondBasin = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 2.0, 0.45, 24),
    new THREE.MeshStandardMaterial({ color: 0x7a6a53, roughness: 1 })
);
pondBasin.scale.set(1.25, 1, 0.95);
pondBasin.position.set(-3.6, 0.72, -3.5);
islandGroup.add(pondBasin);

const pondWater = new THREE.Mesh(
    new THREE.CylinderGeometry(2.45, 2.1, 0.6, 24),
    new THREE.MeshStandardMaterial({ color: 0x22a6b3, transparent: true, opacity: 0.85, roughness: 0.2 })
);
pondWater.scale.set(1.22, 1, 0.92);
pondWater.position.set(-3.6, targetPondY + 0.32, -3.5);
islandGroup.add(pondWater);

// 堤後排水溝
const drain = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.16, 7.2),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.3 })
);
drain.position.set(-1.6, 0.9, 0.2);
drain.rotation.y = 0.42;
islandGroup.add(drain);

// 2 座防潮閘門
const gates = [];
[{ x: -6.9, z: -2.4, rot: 0.15 }, { x: -6.6, z: 0.2, rot: -0.1 }].forEach(gp => {
    const frame = new THREE.Group();
    frame.position.set(gp.x, 0.2, gp.z);
    frame.rotation.y = gp.rot;
    const pMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.6 });
    const leftP = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.1, 0.35), pMat);
    leftP.position.set(0, 1.0, -0.55);
    const rightP = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.1, 0.35), pMat);
    rightP.position.set(0, 1.0, 0.55);
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 1.55), pMat);
    topBeam.position.set(0, 1.95, 0);
    const door = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 1.15, 0.85),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.4, roughness: 0.4 })
    );
    door.position.set(0, 1.15, 0);
    gates.push(door);
    frame.add(leftP, rightP, topBeam, door);
    islandGroup.add(frame);
});

// 建築物（安瀾宮、島港豐巢、聚落）
function addBuilding(x, z, w, h, d, color, roofColor) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.7 }));
    base.position.set(x, 0.85 + h / 2, z);
    islandGroup.add(base);
    const roof = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(w, d) * 0.78, h * 0.55, 4),
        new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.6 })
    );
    roof.position.set(x, 0.85 + h + h * 0.25, z);
    roof.rotation.y = Math.PI / 4;
    islandGroup.add(roof);
}
addBuilding(2.5, 1.0, 1.6, 1.0, 1.4, 0xfef3c7, 0xdc2626);
addBuilding(1.5, 4.2, 1.5, 0.85, 1.2, 0xe7d3b3, 0x0f766e);
addBuilding(4.2, -0.5, 1.0, 0.7, 1.0, 0xf8fafc, 0x94a3b8);
addBuilding(3.8, 2.2, 1.1, 0.9, 1.0, 0xf1f5f9, 0xb45309);

// 舊港大橋
const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.25, 1.6), new THREE.MeshStandardMaterial({ color: 0x94a3b8 }));
bridgeDeck.position.set(7.6, 1.7, 4.5);
bridgeDeck.rotation.y = -0.35;
islandGroup.add(bridgeDeck);

// 降雨粒子
const rainCount = 600;
const rainGeo = new THREE.BufferGeometry();
const rainPositions = new Float32Array(rainCount * 3);
for (let i = 0; i < rainCount; i++) {
    rainPositions[i * 3] = (Math.random() - 0.5) * 20;
    rainPositions[i * 3 + 1] = Math.random() * 12;
    rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 20;
}
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: 0xbae6fd, size: 0.14, transparent: true, opacity: 0.85 }));
rain.visible = false;
islandGroup.add(rain);

// === 2. 縮放控制（滑桿 / 按鈕 / 雙指縮放） ===
const zoomSlider = document.getElementById('zoom-slider');
zoomSlider.value = Math.round(camDistance);

function setDistance(val) {
    camDistance = Math.max(18, Math.min(65, val));
    zoomSlider.value = Math.round(camDistance);
    updateCameraPosition();
}

zoomSlider.addEventListener('input', e => setDistance(Number(e.target.value)));
document.getElementById('zoom-in-btn').addEventListener('click', () => setDistance(camDistance - 5));
document.getElementById('zoom-out-btn').addEventListener('click', () => setDistance(camDistance + 5));
document.getElementById('reset-view-btn').addEventListener('click', () => {
    islandGroup.rotation.set(defaultRotX, defaultRotY, 0);
    setDistance(getDefaultDistance());
});

// === 3. 天氣情境切換 ===
const modePill = document.getElementById('mode-pill');
const MODES = {
    sunny: { label: '☀️ 晴天', riverY: 0.05, pondY: 0.25, gateY: 1.35, rain: false },
    storm: { label: '🌧️ 暴雨漲潮', riverY: 0.65, pondY: 0.78, gateY: 0.55, rain: true },
    drain: { label: '🌤️ 退潮放水', riverY: 0.12, pondY: 0.42, gateY: 1.35, rain: false }
};

document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const m = MODES[btn.dataset.mode];
        document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        targetRiverY = m.riverY;
        targetPondY = m.pondY;
        targetGateY = m.gateY;
        rain.visible = m.rain;
        modePill.textContent = m.label;
    });
});

// === 4. 觸控旋轉 ＋ 雙指縮放 ===
let isDragging = false, lastX = 0, lastY = 0;
let initialPinchDist = null;

renderer.domElement.addEventListener('touchstart', e => {
    if (e.touches.length === 1) {
        isDragging = true;
        lastX = e.touches[0].clientX;
        lastY = e.touches[0].clientY;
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
        const dx = e.touches[0].clientX - lastX;
        const dy = e.touches[0].clientY - lastY;
        islandGroup.rotation.y += dx * 0.008;
        islandGroup.rotation.x = Math.max(-0.4, Math.min(1.35, islandGroup.rotation.x + dy * 0.006));
        lastX = e.touches[0].clientX;
        lastY = e.touches[0].clientY;
    } else if (e.touches.length === 2 && initialPinchDist !== null) {
        const newDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
        );
        const delta = initialPinchDist - newDist;
        setDistance(camDistance + delta * 0.08);
        initialPinchDist = newDist;
    }
}, { passive: true });

renderer.domElement.addEventListener('touchend', () => {
    isDragging = false;
    initialPinchDist = null;
});

// 滑鼠備用旋轉
renderer.domElement.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') {
        isDragging = true; lastX = e.clientX; lastY = e.clientY;
    }
});
window.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' && isDragging) {
        islandGroup.rotation.y += (e.clientX - lastX) * 0.008;
        islandGroup.rotation.x = Math.max(-0.4, Math.min(1.35, islandGroup.rotation.x + (e.clientY - lastY) * 0.006));
        lastX = e.clientX; lastY = e.clientY;
    }
});
window.addEventListener('pointerup', () => isDragging = false);

// === 5. 後鏡頭 AR + AI 捏合手勢偵測（修正手機後鏡頭抓不到手的問題） ===
const video = document.getElementById('ar-video');
const handCanvas = document.getElementById('hand-canvas');
const ctx = handCanvas.getContext('2d');
const pinchStatus = document.getElementById('pinch-status');
const startOverlay = document.getElementById('start-overlay');
const startBtn = document.getElementById('start-ar-btn');

let handPoseModel = null;
let isDetecting = false;
let isPinching = false;
let prevPinchX = null;
let prevPinchY = null;

function getDist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
}

// 取得正確的關鍵點（相容不同版本回傳格式）
function getKeypoint(hand, name, fallbackIndex) {
    if (hand[name]) return hand[name];
    if (hand.keypoints && hand.keypoints[fallbackIndex]) return hand.keypoints[fallbackIndex];
    return null;
}

// 用 requestAnimationFrame 手動輪詢偵測（比 detectStart 在手機瀏覽器上穩定很多！）
async function detectLoop() {
    if (!isDetecting || !handPoseModel) return;

    try {
        if (video.readyState >= 2) {
            const results = await handPoseModel.detect(video);
            drawAndControlHand(results);
        }
    } catch (err) {
        console.warn('偵測略過一幀:', err);
    }

    requestAnimationFrame(detectLoop);
}

function drawAndControlHand(results) {
    handCanvas.width = window.innerWidth;
    handCanvas.height = window.innerHeight;
    ctx.clearRect(0, 0, handCanvas.width, handCanvas.height);

    if (!results || results.length === 0) {
        isPinching = false;
        prevPinchX = prevPinchY = null;
        pinchStatus.textContent = '👀 尚未看到手（請放光線亮處）';
        pinchStatus.classList.remove('pinching');
        return;
    }

    const hand = results[0];
    const wrist = getKeypoint(hand, 'wrist', 0);
    const middleBase = getKeypoint(hand, 'middle_finger_mcp', 9);
    const thumbTip = getKeypoint(hand, 'thumb_tip', 4);
    const indexTip = getKeypoint(hand, 'index_finger_tip', 8);

    if (!wrist || !middleBase || !thumbTip || !indexTip) return;

    // 換算成螢幕比例座標（後鏡頭不水平翻轉）
    const vw = video.videoWidth || 320;
    const vh = video.videoHeight || 240;
    const sx = handCanvas.width / vw;
    const sy = handCanvas.height / vh;

    const palmSize = getDist(wrist, middleBase);
    const pinchDist = getDist(thumbTip, indexTip);
    const pinchNow = pinchDist < palmSize * 0.52; // 略微放寬捏合判定，更好觸發

    const cx = ((thumbTip.x + indexTip.x) / 2) * sx;
    const cy = ((thumbTip.y + indexTip.y) / 2) * sy;

    // 畫出整隻手的骨架小綠點，讓你立刻確認 AI 有看到你的手！
    if (hand.keypoints) {
        ctx.fillStyle = '#00ff88';
        for (const kp of hand.keypoints) {
            ctx.beginPath();
            ctx.arc(kp.x * sx, kp.y * sy, 4, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // 高亮食指與大拇指
    ctx.beginPath();
    ctx.arc(thumbTip.x * sx, thumbTip.y * sy, 10, 0, Math.PI * 2);
    ctx.arc(indexTip.x * sx, indexTip.y * sy, 10, 0, Math.PI * 2);
    ctx.fillStyle = pinchNow ? '#00f5ff' : 'rgba(255, 255, 255, 0.85)';
    ctx.fill();

    if (pinchNow) {
        ctx.beginPath();
        ctx.arc(cx, cy, 20, 0, Math.PI * 2);
        ctx.strokeStyle = '#00f5ff';
        ctx.lineWidth = 4;
        ctx.stroke();

        pinchStatus.textContent = '✨ 捏合旋轉中！';
        pinchStatus.classList.add('pinching');

        if (isPinching && prevPinchX !== null) {
            islandGroup.rotation.y += (cx - prevPinchX) * 0.012;
            islandGroup.rotation.x = Math.max(-0.4, Math.min(1.35, islandGroup.rotation.x + (cy - prevPinchY) * 0.009));
        }
        prevPinchX = cx;
        prevPinchY = cy;
        isPinching = true;
    } else {
        pinchStatus.textContent = '🖐️ 已看到手！捏合食指與拇指旋轉';
        pinchStatus.classList.remove('pinching');
        isPinching = false;
        prevPinchX = prevPinchY = null;
    }
}

startBtn.addEventListener('click', async () => {
    startBtn.textContent = '啟動鏡頭與 AI 中...';
    startBtn.disabled = true;

    try {
        // 1. 先開啟後鏡頭（降低解析度到 320x240，手機辨識速度快 3 倍且不卡頓）
        const stream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: { ideal: 'environment' },
                width: { ideal: 320 },
                height: { ideal: 240 }
            },
            audio: false
        });
        video.srcObject = stream;
        video.width = 320;
        video.height = 240;
        await video.play();
        startOverlay.style.display = 'none';

        // 2. 明確設定 flipped: false（後鏡頭不翻轉）與 maxHands: 1
        pinchStatus.textContent = '⏳ 下載 AI 手勢模型中（約 5 秒）...';
        handPoseModel = await ml5.handPose({
            maxHands: 1,
            flipped: false,
            runtime: 'mediapipe'
        });

        pinchStatus.textContent = '✅ AI 已啟動！請把手放到鏡頭前';
        isDetecting = true;
        detectLoop();
    } catch (err) {
        console.error(err);
        startBtn.disabled = false;
        startBtn.textContent = '啟動失敗，點我重試';
        pinchStatus.textContent = '❌ 錯誤：' + err.message;
    }
});

// === 6. 動畫迴圈 ===
const clock = new THREE.Clock();
function animate() {
    requestAnimationFrame(animate);
    const t = clock.getElapsedTime();

    river.position.y += (targetRiverY + Math.sin(t * 1.8) * 0.02 - river.position.y) * 0.05;
    pondWater.position.y += ((targetPondY + 0.32) - pondWater.position.y) * 0.05;
    gates.forEach(g => g.position.y += (targetGateY - g.position.y) * 0.06);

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