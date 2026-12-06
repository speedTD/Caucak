import * as THREE from 'three';

/**
 * BỘ DỰNG NHÂN VẬT CẦN THỦ 3D V4 — PHONG CÁCH "SEMI-CHIBI" NGƯỜI THẬT DỄ THƯƠNG
 * - Đầu to tròn tỉ lệ chibi (x1.3), khuôn mặt vẽ tay độ phân giải cao: mắt to có mống mắt chuyển sắc,
 *   2 điểm sáng long lanh, lông mi, lông mày, má hồng, mũi bóng nhẹ, miệng cười — và CHỚP MẮT tự động.
 * - Tóc 3D bồng bềnh nhiều lọn mái, tóc mai, gáy (màu tóc có sheen óng ánh).
 * - Thân áo đấu câu đài liền khối LatheGeometry, quần kaki vân chéo, giày sneaker đế dày tròn trịa.
 * - Bàn tay tròn mềm có ngón cái + cụm ngón, găng hở ngón.
 * - Giữ NGUYÊN 100% hệ khớp xương (upperBody / headGroup / shoulderPivot / elbowPivot / hipPivot / kneePivot)
 *   để mọi animation đi bộ, ngồi câu, IK 2 khớp cầm cần, bo cá... hoạt động như cũ.
 */

const jerseyTexCache = new Map();
const faceTexCache = new Map();
const lidTexCache = new Map();
let pantsTexCache = null;

const hex = (c) => `#${new THREE.Color(c).getHexString()}`;

function createFishingJerseyTexture(hexColor) {
    const key = Number(hexColor) || 0x1d4ed8;
    if (jerseyTexCache.has(key)) return jerseyTexCache.get(key);

    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    const base = new THREE.Color(key);
    const dark = base.clone().multiplyScalar(0.7);
    const light = base.clone().lerp(new THREE.Color(0xffffff), 0.24);

    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, `#${light.getHexString()}`);
    grad.addColorStop(0.55, `#${base.getHexString()}`);
    grad.addColorStop(1, `#${dark.getHexString()}`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Vân vải lưới thể thao
    ctx.fillStyle = 'rgba(0,0,0,0.05)';
    for (let y = 0; y < 256; y += 4) {
        for (let x = (y % 8 === 0 ? 0 : 2); x < 256; x += 4) ctx.fillRect(x, y, 1.5, 1.5);
    }

    // Mảng phối màu hai bên sườn & sọc ngực
    ctx.fillStyle = 'rgba(15,23,42,0.26)';
    ctx.fillRect(0, 0, 20, 256);
    ctx.fillRect(236, 0, 20, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.30)';
    ctx.fillRect(0, 84, 256, 7);
    ctx.fillStyle = 'rgba(250,204,21,0.55)';
    ctx.fillRect(0, 93, 256, 3);

    // Logo cá chép trước ngực
    ctx.save();
    ctx.translate(176, 120);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-11, 0);
    ctx.lineTo(-20, -6);
    ctx.lineTo(-20, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Nếp gấp vải ở eo
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(0, 180 + i * 16);
        ctx.quadraticCurveTo(128, 186 + i * 16, 256, 180 + i * 16);
        ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    jerseyTexCache.set(key, tex);
    return tex;
}

function createPantsFabricTexture() {
    if (pantsTexCache) return pantsTexCache;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d9dde4';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    for (let i = -128; i < 256; i += 4) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 128, 128);
        ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 4);
    pantsTexCache = tex;
    return tex;
}

/**
 * Texture khuôn mặt vẽ tay trải theo UV hình cầu (equirectangular 2:1).
 * Mặt trước nhân vật (+Z) nằm tại u = 0.25 trên SphereGeometry của Three.js.
 */
function createChibiFaceTexture(skinColor, eyeColor) {
    const key = `${skinColor}_${eyeColor}`;
    if (faceTexCache.has(key)) return faceTexCache.get(key);

    const W = 1024;
    const H = 512;
    const S = W / 512; // hệ số phóng so với bản thiết kế 512x256
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');

    const skin = new THREE.Color(skinColor);
    ctx.fillStyle = hex(skin);
    ctx.fillRect(0, 0, W, H);

    const cx = 128 * S;
    const eyeY = 143 * S;
    const eyeDX = 31 * S;

    // Bóng đổ mềm dưới cằm & hai bên thái dương cho khối mặt có chiều sâu
    const shade = ctx.createLinearGradient(0, 150 * S, 0, 215 * S);
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(120,60,30,0.18)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 150 * S, W, 65 * S);

    // Má hồng
    [-1, 1].forEach(side => {
        const bx = cx + side * 44 * S;
        const by = 162 * S;
        const g = ctx.createRadialGradient(bx, by, 0, bx, by, 15 * S);
        g.addColorStop(0, 'rgba(255,120,120,0.42)');
        g.addColorStop(1, 'rgba(255,120,120,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, by, 15 * S, 0, Math.PI * 2);
        ctx.fill();
    });

    // Đôi mắt to long lanh
    const iris = new THREE.Color(eyeColor);
    const irisDark = iris.clone().multiplyScalar(0.45);
    const irisLight = iris.clone().lerp(new THREE.Color(0xffffff), 0.35);
    [-1, 1].forEach(side => {
        const ex = cx + side * eyeDX;

        // Lòng trắng
        ctx.fillStyle = '#fbfdff';
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, 12.5 * S, 14.5 * S, 0, 0, Math.PI * 2);
        ctx.fill();

        // Mống mắt chuyển sắc
        const ig = ctx.createLinearGradient(ex, eyeY - 12 * S, ex, eyeY + 12 * S);
        ig.addColorStop(0, hex(irisDark));
        ig.addColorStop(0.55, hex(iris));
        ig.addColorStop(1, hex(irisLight));
        ctx.fillStyle = ig;
        ctx.beginPath();
        ctx.ellipse(ex + side * -1 * S, eyeY + 1.5 * S, 9 * S, 12 * S, 0, 0, Math.PI * 2);
        ctx.fill();

        // Con ngươi
        ctx.fillStyle = '#0b0b12';
        ctx.beginPath();
        ctx.ellipse(ex + side * -1 * S, eyeY + 2 * S, 4.6 * S, 6.4 * S, 0, 0, Math.PI * 2);
        ctx.fill();

        // 2 điểm sáng long lanh
        ctx.fillStyle = 'rgba(255,255,255,0.96)';
        ctx.beginPath();
        ctx.ellipse(ex - 3.5 * S, eyeY - 4.5 * S, 3.4 * S, 4.2 * S, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ex + 3.5 * S, eyeY + 5.5 * S, 1.7 * S, 0, Math.PI * 2);
        ctx.fill();

        // Mí trên & hàng mi dày
        ctx.strokeStyle = '#1a1210';
        ctx.lineCap = 'round';
        ctx.lineWidth = 3.4 * S;
        ctx.beginPath();
        ctx.ellipse(ex, eyeY + 1 * S, 13.2 * S, 15 * S, 0, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();
        ctx.lineWidth = 2.2 * S;
        ctx.beginPath();
        const tipX = ex + side * 14 * S;
        ctx.moveTo(ex + side * 11 * S, eyeY - 7 * S);
        ctx.lineTo(tipX, eyeY - 11 * S);
        ctx.stroke();

        // Mí dưới mảnh
        ctx.strokeStyle = 'rgba(90,50,40,0.55)';
        ctx.lineWidth = 1.2 * S;
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, 11 * S, 13.5 * S, 0, Math.PI * 0.2, Math.PI * 0.8);
        ctx.stroke();

        // Lông mày
        ctx.strokeStyle = '#2a1a12';
        ctx.lineWidth = 3.6 * S;
        ctx.beginPath();
        ctx.moveTo(ex - side * 10 * S, 121 * S);
        ctx.quadraticCurveTo(ex + side * 1 * S, 115 * S, ex + side * 12 * S, 119 * S);
        ctx.stroke();
    });

    // Miệng cười tươi (Mũi đã dùng khối 3D mịn riêng nên không vẽ chồng chấm mũi lên texture)
    ctx.fillStyle = '#7a2e2a';
    ctx.beginPath();
    ctx.moveTo(cx - 9 * S, 173 * S);
    ctx.quadraticCurveTo(cx, 184 * S, cx + 9 * S, 173 * S);
    ctx.quadraticCurveTo(cx, 177 * S, cx - 9 * S, 173 * S);
    ctx.fill();
    ctx.fillStyle = '#ff9a9a';
    ctx.beginPath();
    ctx.ellipse(cx, 179 * S, 4 * S, 1.8 * S, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,40,30,0.6)';
    ctx.lineWidth = 1.4 * S;
    ctx.beginPath();
    ctx.moveTo(cx - 10 * S, 172 * S);
    ctx.quadraticCurveTo(cx, 177 * S, cx + 10 * S, 172 * S);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    faceTexCache.set(key, tex);
    return tex;
}

// Texture mí mắt khép (dùng cho hiệu ứng chớp mắt)
function createEyelidTexture(skinColor) {
    if (lidTexCache.has(skinColor)) return lidTexCache.get(skinColor);
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = hex(skinColor);
    ctx.beginPath();
    ctx.arc(32, 32, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1a1210';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(8, 34);
    ctx.quadraticCurveTo(32, 44, 56, 34);
    ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    lidTexCache.set(skinColor, tex);
    return tex;
}

// Thân trên liền khối khép kín cả đỉnh cổ lẫn vòm đáy hông (KHÔNG có miệng cắt hở hay gờ gấp khúc!)
function createSculptedTorsoGeometry() {
    const pts = [
        new THREE.Vector2(0.000, 0.11), // Đáy khép kín trong lòng chậu hông
        new THREE.Vector2(0.118, 0.12),
        new THREE.Vector2(0.153, 0.15), // Vạt áo ôm khít thắt lưng
        new THREE.Vector2(0.150, 0.23), // Eo thuôn mượt
        new THREE.Vector2(0.164, 0.34), // Sườn giữa
        new THREE.Vector2(0.184, 0.46), // Lồng ngực
        new THREE.Vector2(0.190, 0.54), // Hõm cầu vai tự nhiên (không cần gắn thêm cục u vai!)
        new THREE.Vector2(0.162, 0.60), // Dốc vai mềm
        new THREE.Vector2(0.112, 0.64), // Vai trong
        new THREE.Vector2(0.078, 0.665), // Cổ áo ôm khít chân cổ
        new THREE.Vector2(0.052, 0.685), // Bo vào trong chân cổ không lộ mép
        new THREE.Vector2(0.000, 0.685)
    ];
    const geo = new THREE.LatheGeometry(pts, 32);
    geo.scale(1.14, 1.0, 0.78);
    geo.computeVertexNormals();
    return geo;
}

// Chậu hông quần liền khối đáy vòm cầu tròn mượt (ôm trọn đầu khớp đùi, không bị thò cạnh vuông dưới mông!)
function createSeamlessPelvisGeometry() {
    const pts = [
        new THREE.Vector2(0.000, -0.055),
        new THREE.Vector2(0.072, -0.048),
        new THREE.Vector2(0.124, -0.022),
        new THREE.Vector2(0.150, 0.025),
        new THREE.Vector2(0.155, 0.085),
        new THREE.Vector2(0.152, 0.145),
        new THREE.Vector2(0.120, 0.155),
        new THREE.Vector2(0.000, 0.155)
    ];
    const geo = new THREE.LatheGeometry(pts, 28);
    geo.scale(1.14, 1.0, 0.79);
    geo.computeVertexNormals();
    return geo;
}

/**
 * Ống chi thuôn 2 đầu bán cầu ĐỒNG TÂM KHỚP XOAY (Ball-and-Socket Seamless Tapered Capsule):
 * - Tâm bán cầu trên nằm ĐÚNG tại y = 0 (bán kính topR).
 * - Tâm bán cầu dưới nằm ĐÚNG tại y = -length (bán kính botR).
 * => Khi khớp dưới có topR === botR của khớp trên và đặt tại y = -length, hai mặt cầu trùng khít 100%
 *    xoay gập mọi góc độ đều tròn mượt tuyệt đối, KHÔNG BAO GIỜ lòi gờ hay cạnh thừa!
 */
function createSeamlessLimbCapsule(topR, botR, length, segs = 20, capSteps = 8) {
    const pts = [];
    // 1. Bán cầu dưới (từ cực dưới y = -length - botR lên tới y = -length)
    for (let i = 0; i <= capSteps; i++) {
        const a = -Math.PI / 2 + (i / capSteps) * (Math.PI / 2); // -90° -> 0°
        pts.push(new THREE.Vector2(Math.max(0, Math.cos(a) * botR), -length + Math.sin(a) * botR));
    }
    // 2. Thân ống thuôn mượt cosine giữa y = -length và y = 0
    const bodySteps = 6;
    for (let i = 1; i < bodySteps; i++) {
        const t = i / bodySteps; // 0 (dưới) -> 1 (trên)
        const smoothT = 0.5 - 0.5 * Math.cos(t * Math.PI);
        const r = botR + (topR - botR) * smoothT;
        pts.push(new THREE.Vector2(r, -length * (1 - t)));
    }
    // 3. Bán cầu trên (từ y = 0 lên tới cực trên y = +topR)
    for (let i = 0; i <= capSteps; i++) {
        const a = (i / capSteps) * (Math.PI / 2); // 0° -> +90°
        pts.push(new THREE.Vector2(Math.max(0, Math.cos(a) * topR), Math.sin(a) * topR));
    }
    const geo = new THREE.LatheGeometry(pts, segs);
    geo.computeVertexNormals();
    return geo;
}

// Đầu chibi liền khối mượt mà (má phúng phính nhẹ + cằm thon gọn trực tiếp trên lưới đỉnh, KHÔNG lồi cục rời!)
let chibiHeadGeoCache = null;
function createChibiHeadGeometry(R) {
    if (chibiHeadGeoCache) return chibiHeadGeoCache;
    const geo = new THREE.SphereGeometry(R, 48, 36);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const ny = v.y / R; // -1 (cằm) .. +1 (đỉnh đầu)
        // Má phúng phính mềm tự nhiên vùng má dưới (-0.55 .. 0.05), thuôn nhẹ về cằm tròn dễ thương
        const cheekBell = Math.exp(-Math.pow((ny + 0.24) / 0.34, 2));
        const chinTaper = ny < -0.45 ? (1.0 - Math.pow((-ny - 0.45) / 0.55, 1.6) * 0.12) : 1.0;
        const foreheadSmooth = ny > 0.25 ? (1.0 - (ny - 0.25) * 0.04) : 1.0;
        const radialXZ = (1.0 + cheekBell * 0.065) * chinTaper * foreheadSmooth;

        v.x *= radialXZ * 0.97;
        v.z *= radialXZ * 0.96;
        // Mặt trước hơi phẳng nhẹ kiểu anime/chibi để mắt mũi hài hòa
        if (v.z > 0) {
            v.z *= 0.95;
        }
        pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    chibiHeadGeoCache = geo;
    return geo;
}

// Tọa độ điểm trên mặt cầu theo UV (khớp với SphereGeometry của Three.js)
function spherePointFromUV(u, v, r, scale) {
    const phi = u * Math.PI * 2;
    const theta = v * Math.PI;
    return new THREE.Vector3(
        -Math.cos(phi) * Math.sin(theta) * r * scale.x,
        Math.cos(theta) * r * scale.y,
        Math.sin(phi) * Math.sin(theta) * r * scale.z
    );
}

const HAIR_COLORS = [0x2b1d14, 0x1a1414, 0x3b2516, 0x24180f, 0x4a3020];
const EYE_COLORS = [0x5b3a1e, 0x3d2412, 0x6b4a2a, 0x2f4a3a];

export function createRealisticHumanCharacter(options = {}) {
    const {
        shirtColor = 0x1d4ed8,
        sleeveColor = null,
        vestColor = 0x1e293b,
        pantsColor = 0x0f172a,
        hatColor = 0x1e3a8a,
        hatType = 'CAP', // 'CAP' | 'BUCKET' | 'CONICAL' | 'NONE'
        wearGlasses = true,
        skinColor = 0xf1c8a0,
        shoeColor = 0x18181b,
        pose = 'SEATED_FISHING',
        hasVest = false,
        headScale = 1.18
    } = options;

    const seed = Math.abs(Math.floor((Number(shirtColor) || 1) * 0.37 + (Number(hatColor) || 3) * 0.11));
    const hairColor = options.hairColor ?? HAIR_COLORS[seed % HAIR_COLORS.length];
    const eyeColor = options.eyeColor ?? EYE_COLORS[seed % EYE_COLORS.length];

    const human = new THREE.Group();

    const skinMat = new THREE.MeshPhysicalMaterial({
        color: skinColor,
        roughness: 0.55,
        metalness: 0.0,
        sheen: 0.3,
        sheenRoughness: 0.55,
        sheenColor: new THREE.Color(0xffd9bf)
    });
    const faceMat = new THREE.MeshPhysicalMaterial({
        map: createChibiFaceTexture(skinColor, eyeColor),
        roughness: 0.52,
        metalness: 0.0,
        sheen: 0.3,
        sheenRoughness: 0.55,
        sheenColor: new THREE.Color(0xffd9bf)
    });
    const lidMat = new THREE.MeshStandardMaterial({
        map: createEyelidTexture(skinColor),
        roughness: 0.55,
        transparent: true,
        alphaTest: 0.5
    });
    const shirtMat = new THREE.MeshStandardMaterial({ map: createFishingJerseyTexture(shirtColor), roughness: 0.66 });
    const armSleeveMat = new THREE.MeshStandardMaterial({ color: sleeveColor !== null ? sleeveColor : shirtColor, roughness: 0.62 });
    const vestMat = new THREE.MeshStandardMaterial({ color: vestColor, roughness: 0.76 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, map: createPantsFabricTexture(), roughness: 0.8 });
    const hatMat = new THREE.MeshStandardMaterial({ color: hatColor, roughness: 0.64, side: THREE.DoubleSide });
    const hatBandMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: shoeColor, roughness: 0.4, metalness: 0.06 });
    const soleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
    const hairMat = new THREE.MeshPhysicalMaterial({
        color: hairColor,
        roughness: 0.48,
        sheen: 0.8,
        sheenRoughness: 0.35,
        sheenColor: new THREE.Color(hairColor).lerp(new THREE.Color(0xffffff), 0.45)
    });
    const glassesLensMat = new THREE.MeshPhysicalMaterial({
        color: 0x0b1220,
        metalness: 0.9,
        roughness: 0.05,
        clearcoat: 1.0,
        envMapIntensity: 1.6
    });
    const glassesFrameMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.3, metalness: 0.6 });
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.38, metalness: 0.25 });
    const buckleMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.92, roughness: 0.14 });
    const zipMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 });

    const shadowed = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

    // ==================== 1. THÂN TRÊN LIỀN KHỐI KHÔNG GỜ THỪA ====================
    const upperBody = new THREE.Group();

    // Chậu hông đáy vòm cầu tròn mượt (ôm kín khớp háng & đầu đùi)
    const pelvis = shadowed(new THREE.Mesh(createSeamlessPelvisGeometry(), pantsMat));
    pelvis.position.y = 0.02;
    upperBody.add(pelvis);

    // Thân áo liền khối khép kín 2 đầu (bỏ hẳn cục shoulderBridge & vòng cổ thừa!)
    const torsoMesh = shadowed(new THREE.Mesh(createSculptedTorsoGeometry(), shirtMat));
    torsoMesh.position.y = 0.015;
    upperBody.add(torsoMesh);

    // Thắt lưng mảnh ôm phẳng sát eo (không phồng lồi quanh bụng)
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.149, 0.0085, 10, 32), beltMat);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.14, 0.79, 1.45);
    belt.position.y = 0.158;
    upperBody.add(belt);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.026, 0.010), buckleMat);
    buckle.position.set(0, 0.158, 0.121);
    upperBody.add(buckle);

    const zipper = new THREE.Mesh(new THREE.CapsuleGeometry(0.0045, 0.12, 4, 8), zipMat);
    zipper.position.set(0, 0.565, 0.146);
    zipper.rotation.x = -0.16;
    upperBody.add(zipper);

    let hipTowelPivot = null;
    if (hasVest) {
        // Áo ghi-lê câu đài khép mép bo tròn ôm sát thân áo (0.00 -> thân -> 0.00 nên tuyệt đối không hở gờ trên/dưới!)
        const vestPts = [
            new THREE.Vector2(0.000, 0.18),
            new THREE.Vector2(0.146, 0.185),
            new THREE.Vector2(0.154, 0.21),
            new THREE.Vector2(0.153, 0.26),
            new THREE.Vector2(0.168, 0.36),
            new THREE.Vector2(0.188, 0.48),
            new THREE.Vector2(0.191, 0.54),
            new THREE.Vector2(0.158, 0.60),
            new THREE.Vector2(0.110, 0.625),
            new THREE.Vector2(0.000, 0.625)
        ];
        const vestGeo = new THREE.LatheGeometry(vestPts, 32);
        vestGeo.scale(1.15, 1.0, 0.80);
        vestGeo.computeVertexNormals();
        const vest = shadowed(new THREE.Mesh(vestGeo, vestMat));
        vest.position.y = 0.015;
        upperBody.add(vest);

        // Dải phản quang mỏng ôm sát lưng áo ghi-lê
        const backReflectStrip = new THREE.Mesh(new THREE.CapsuleGeometry(0.005, 0.20, 4, 8), hatBandMat);
        backReflectStrip.rotation.z = Math.PI / 2;
        backReflectStrip.position.set(0, 0.50, -0.150);
        upperBody.add(backReflectStrip);

        // Khăn lau mồi xanh mềm bên hông đung đưa nhẹ khi bo cá
        hipTowelPivot = new THREE.Group();
        hipTowelPivot.position.set(0.172, 0.158, -0.01);
        const towel = shadowed(new THREE.Mesh(
            new THREE.CapsuleGeometry(0.012, 0.14, 6, 10),
            new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.85 })
        ));
        towel.scale.set(0.6, 1.0, 2.2);
        towel.position.y = -0.085;
        towel.rotation.z = 0.06;
        hipTowelPivot.add(towel);
        upperBody.add(hipTowelPivot);
    }

    // ==================== 2. ĐẦU NHÂN VẬT: MẶT VẼ TAY + TÓC 3D + MŨ ====================
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.675, 0);

    // Cổ thuôn cắm sâu liền mạch từ trong cổ áo lên trong sọ đầu (không hở khe cổ!)
    const neck = new THREE.Mesh(createSeamlessLimbCapsule(0.052, 0.058, 0.13, 18, 6), skinMat);
    neck.position.set(0, 0.095, 0.004);
    headGroup.add(neck);

    // Tỉ lệ đầu tùy biến mượt: 1.05 chuẩn người thật khi đứng bo cá góc nhìn thứ 3, 1.18 semi-chibi dễ thương
    const HEAD_SCALE = headScale;
    const head = new THREE.Group();
    head.position.set(0, 0.09, 0.006);
    head.scale.setScalar(HEAD_SCALE);
    headGroup.add(head);

    const R = 0.116;
    const skullScale = new THREE.Vector3(0.97, 1.0, 0.93);
    const skullCenterY = 0.088;

    const skull = shadowed(new THREE.Mesh(createChibiHeadGeometry(R), faceMat));
    skull.position.y = skullCenterY;
    head.add(skull);

    // Mũi nhỏ xinh nhô nhẹ khớp đúng vị trí mũi trên mặt (v = 160/256 -> y ≈ -0.036)
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 14, 12), skinMat);
    nose.position.set(0, skullCenterY - 0.036, R * 0.89);
    nose.scale.set(0.95, 0.75, 0.72);
    head.add(nose);

    // Mí mắt chớp tự động
    const eyelids = [];
    const eyeV = 143 / 256;
    const eyeDU = 31 / 512;
    [-1, 1].forEach(side => {
        const p = spherePointFromUV(0.25 + side * eyeDU, eyeV, R * 1.005, skullScale);
        const lid = new THREE.Mesh(new THREE.CircleGeometry(0.021, 20), lidMat);
        lid.position.set(p.x, p.y + skullCenterY, p.z);
        const outward = new THREE.Vector3(p.x, p.y, p.z).normalize();
        lid.lookAt(lid.position.clone().add(outward));
        lid.scale.set(0.86, 1.0, 1.0);
        lid.visible = false;
        head.add(lid);
        eyelids.push(lid);
    });

    const blinkState = { next: performance.now() + 1500 + Math.random() * 3500, until: 0 };
    skull.onBeforeRender = () => {
        const now = performance.now();
        if (now >= blinkState.next) {
            blinkState.until = now + 120;
            blinkState.next = now + 2400 + Math.random() * 3600;
        }
        const closed = now < blinkState.until;
        if (eyelids[0].visible !== closed) {
            eyelids[0].visible = closed;
            eyelids[1].visible = closed;
        }
    };

    // Tai tròn gọn gàng hai bên
    [-1, 1].forEach(side => {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.023, 14, 12), skinMat);
        ear.scale.set(0.42, 0.95, 0.72);
        ear.position.set(side * R * 0.94, skullCenterY - 0.012, -0.004);
        head.add(ear);
    });

    // TÓC 3D MƯỢT MÀ ÔM ĐẦU (Lộ rõ lông mày & vầng trán sáng, không trồi qua mũ!)
    const hasHat = hatType !== 'NONE';
    const hairCap = shadowed(new THREE.Mesh(
        new THREE.SphereGeometry(R * 1.045, 40, 26, 0, Math.PI * 2, 0, Math.PI * 0.46),
        hairMat
    ));
    hairCap.scale.set(0.99, 1.02, 0.97);
    hairCap.position.set(0, skullCenterY + 0.008, -0.004);
    hairCap.rotation.x = -0.26; // Nghiêng nhẹ về sau để lộ trọn vẹn hàng lông mày dễ thương
    hairCap.visible = !hasHat;
    head.add(hairCap);

    // Tóc gáy ôm gọn sau đầu (lộ tự nhiên bên dưới mũ)
    const hairBack = shadowed(new THREE.Mesh(
        new THREE.SphereGeometry(R * 1.01, 28, 20, 0, Math.PI * 2, Math.PI * 0.25, Math.PI * 0.50),
        hairMat
    ));
    hairBack.scale.set(0.98, 0.96, 0.95);
    hairBack.position.set(0, skullCenterY - 0.002, -0.014);
    hairBack.rotation.x = 0.28;
    head.add(hairBack);

    // Mái tóc tỉa nhọn mềm mại rủ tự nhiên xuống trán (chân lọn giấu gọn trong vòm tóc, mũi nhọn hướng xuống dưới!)
    const bangsGroup = new THREE.Group();
    const bangSpecs = [
        { x: -0.056, y: 0.050, z: 0.088, rz: -0.22, w: 0.019, len: 0.048 },
        { x: -0.028, y: 0.056, z: 0.098, rz: -0.10, w: 0.021, len: 0.052 },
        { x:  0.002, y: 0.058, z: 0.101, rz:  0.05, w: 0.022, len: 0.054 },
        { x:  0.031, y: 0.055, z: 0.097, rz:  0.14, w: 0.020, len: 0.049 },
        { x:  0.056, y: 0.049, z: 0.087, rz:  0.24, w: 0.018, len: 0.045 }
    ];
    bangSpecs.forEach(b => {
        if (hasHat) return; // Khi đội mũ chỉ để lộ tóc mai & gáy gọn gàng để không cấn vành mũ
        const lock = new THREE.Mesh(new THREE.ConeGeometry(b.w, b.len, 12), hairMat);
        // Mũi nhọn Cone (+Y) quay xuống dưới trán (rotation.x ~ PI), phần đáy giấu chìm vào trong hairCap
        lock.scale.set(1.0, 1.0, 0.34);
        lock.position.set(b.x, skullCenterY + b.y, b.z);
        lock.rotation.x = Math.PI - 0.28;
        lock.rotation.z = b.rz;
        bangsGroup.add(lock);
    });
    head.add(bangsGroup);

    // Tóc mai mềm ôm hai bên thái dương trước tai
    [-1, 1].forEach(side => {
        const sideburn = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.038, 6, 10), hairMat);
        sideburn.scale.set(0.55, 1.0, 0.78);
        sideburn.position.set(side * 0.098, skullCenterY + 0.004, 0.030);
        sideburn.rotation.z = side * 0.08;
        sideburn.rotation.x = 0.12;
        head.add(sideburn);
    });

    // Chỏm tóc nhỏ mềm trên đỉnh đầu (chỉ hiện khi không đội mũ)
    const ahoge = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.032, 5, 8), hairMat);
    ahoge.scale.set(0.7, 1.0, 0.5);
    ahoge.position.set(0.014, skullCenterY + R * 1.05, -0.005);
    ahoge.rotation.set(-0.35, 0, -0.48);
    ahoge.visible = !hasHat;
    head.add(ahoge);

    // MŨ CẦN THỦ (ôm khít đầu, không lọt tóc)
    if (hatType === 'CAP') {
        const capDome = shadowed(new THREE.Mesh(
            new THREE.SphereGeometry(R * 1.08, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.54),
            hatMat
        ));
        capDome.scale.set(1.0, 1.0, 0.99);
        capDome.position.set(0, skullCenterY + 0.014, -0.004);
        capDome.rotation.x = -0.18;
        head.add(capDome);

        const capBand = new THREE.Mesh(new THREE.TorusGeometry(R * 1.03, 0.006, 8, 40), hatBandMat);
        capBand.rotation.x = Math.PI / 2 - 0.18;
        capBand.position.set(0, skullCenterY + 0.032, -0.004);
        head.add(capBand);

        const visor = shadowed(new THREE.Mesh(
            new THREE.CylinderGeometry(0.112, 0.116, 0.009, 28, 1, false, -Math.PI * 0.34, Math.PI * 0.68),
            hatMat
        ));
        visor.scale.set(1.0, 1.0, 1.52);
        visor.position.set(0, skullCenterY + 0.044, 0.052);
        visor.rotation.x = 0.16;
        head.add(visor);

        const button = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), hatMat);
        button.position.set(0, skullCenterY + R * 1.07, -0.024);
        head.add(button);

        // Khóa gài sau gáy mũ lưỡi trai (nhìn từ camera sau lưng lúc bo cá rất thật!)
        const backStrap = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.012, 0.014), beltMat);
        backStrap.position.set(0, skullCenterY + 0.014, -R * 1.02);
        head.add(backStrap);
    } else if (hatType === 'BUCKET') {
        const crown = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.128, 0.092, 32), hatMat));
        crown.position.set(0, skullCenterY + 0.086, -0.004);
        head.add(crown);
        const top = new THREE.Mesh(new THREE.SphereGeometry(0.104, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), hatMat);
        top.scale.y = 0.34;
        top.position.set(0, skullCenterY + 0.131, -0.004);
        head.add(top);
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.131, 0.018, 32), accentMat);
        band.position.set(0, skullCenterY + 0.050, -0.004);
        head.add(band);
        const brim = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.236, 0.010, 32), hatMat));
        brim.position.set(0, skullCenterY + 0.042, 0.004);
        brim.rotation.x = 0.07;
        head.add(brim);
    } else if (hatType === 'CONICAL') {
        const coneHat = shadowed(new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.16, 32), hatMat));
        coneHat.position.set(0, skullCenterY + 0.118, 0);
        head.add(coneHat);
    }

    // Kính râm thể thao — gác nổi gọn gàng trên lưỡi trai mũ CAP hoặc trên tóc (không xuyên thủng mũ!)
    if (wearGlasses && (hatType === 'CAP' || hatType === 'NONE')) {
        const glasses = new THREE.Group();
        [-1, 1].forEach(side => {
            const lens = new THREE.Mesh(new THREE.SphereGeometry(0.028, 14, 10), glassesLensMat);
            lens.scale.set(1.18, 0.60, 0.26);
            lens.position.set(side * 0.036, 0, 0);
            lens.rotation.y = side * -0.22;
            glasses.add(lens);
        });
        const bridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.0035, 0.020, 4, 6), glassesFrameMat);
        bridge.rotation.z = Math.PI / 2;
        glasses.add(bridge);
        if (hatType === 'CAP') {
            glasses.position.set(0, skullCenterY + 0.068, 0.116);
            glasses.rotation.x = -0.48;
        } else {
            glasses.position.set(0, skullCenterY + 0.066, 0.106);
            glasses.rotation.x = -0.38;
        }
        head.add(glasses);
    }

    upperBody.add(headGroup);

    // ==================== 3. HAI CÁNH TAY ĐỒNG TÂM KHỚP CẦU TRÒN MƯỢT 100% ====================
    const solidSleeveShirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.66 });
    const buildArm = (isRight) => {
        const side = isRight ? -1 : 1;
        const shoulderPivot = new THREE.Group();
        // Tâm khớp vai đặt sâu vừa khít vào dốc vai áo để không nhô bậc vai thừa!
        shoulderPivot.position.set(side * 0.168, 0.532, 0);

        const ELBOW_R = 0.040;
        const WRIST_R = 0.031;

        if (sleeveColor !== null) {
            // Khi mặc áo chống nắng dài tay (như lúc bo cá): 1 ống tay áo liền mạch từ vai xuống khuỷu!
            const upperSleeve = shadowed(new THREE.Mesh(
                createSeamlessLimbCapsule(0.050, ELBOW_R, 0.26, 20, 8),
                armSleeveMat
            ));
            shoulderPivot.add(upperSleeve);

            // Chỏm tay áo ngắn phủ mượt trên bả vai (dùng màu áo đồng nhất để không đứt vệt sọc ngang)
            const topCap = shadowed(new THREE.Mesh(
                createSeamlessLimbCapsule(0.052, 0.046, 0.095, 20, 8),
                solidSleeveShirtMat
            ));
            shoulderPivot.add(topCap);
        } else {
            // Tay áo ngắn bo tròn + bắp tay da người đồng tâm không gờ cắt
            const shortSleeve = shadowed(new THREE.Mesh(
                createSeamlessLimbCapsule(0.052, 0.045, 0.105, 20, 8),
                solidSleeveShirtMat
            ));
            shoulderPivot.add(shortSleeve);

            const bareUpper = shadowed(new THREE.Mesh(
                createSeamlessLimbCapsule(0.043, ELBOW_R, 0.26, 20, 8),
                skinMat
            ));
            shoulderPivot.add(bareUpper);
        }

        // Khớp khuỷu tay đồng tâm tuyệt đối tại y = -0.26 với cùng bán kính ELBOW_R = 0.040!
        const elbowPivot = new THREE.Group();
        elbowPivot.position.set(0, -0.26, 0);
        const forearmMat = sleeveColor !== null ? armSleeveMat : skinMat;

        const forearm = shadowed(new THREE.Mesh(
            createSeamlessLimbCapsule(ELBOW_R, WRIST_R, 0.25, 20, 8),
            forearmMat
        ));
        elbowPivot.add(forearm);

        // Dây đeo cổ tay thể thao bo tròn ôm sát (không lồi mặt đồng hồ nhọn ra ngoài!)
        if (!isRight) {
            const wristBand = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.0055, 8, 20), glassesFrameMat);
            wristBand.rotation.x = Math.PI / 2;
            wristBand.position.y = -0.215;
            elbowPivot.add(wristBand);
        }

        // Bàn tay đồng tâm tại y = -0.25 (bán cầu cổ tay khớp khít với WRIST_R = 0.031)
        const handGroup = new THREE.Group();
        handGroup.position.set(0, -0.25, 0);

        const wristPalm = shadowed(new THREE.Mesh(
            createSeamlessLimbCapsule(WRIST_R, 0.028, 0.042, 16, 6),
            gloveMat
        ));
        wristPalm.scale.set(0.82, 1.0, 1.04);
        handGroup.add(wristPalm);

        const fingers = new THREE.Mesh(new THREE.SphereGeometry(0.030, 16, 12), skinMat);
        fingers.scale.set(0.76, 0.95, 0.96);
        fingers.position.set(side * -0.008, -0.052, 0.006);
        handGroup.add(fingers);

        const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.022, 5, 8), skinMat);
        thumb.position.set(side * -0.014, -0.024, 0.026);
        thumb.rotation.x = 0.50;
        thumb.rotation.z = side * -0.22;
        handGroup.add(thumb);

        elbowPivot.add(handGroup);
        shoulderPivot.add(elbowPivot);
        return { shoulderPivot, elbowPivot, handGroup };
    };

    const rightArm = buildArm(true);
    const leftArm = buildArm(false);
    upperBody.add(rightArm.shoulderPivot);
    upperBody.add(leftArm.shoulderPivot);

    // ==================== 4. HAI CHÂN ĐỒNG TÂM KHỚP GỐI & CỔ CHÂN MƯỢT 100% ====================
    const buildLeg = (isRight) => {
        const side = isRight ? -1 : 1;
        const hipPivot = new THREE.Group();
        hipPivot.position.set(side * 0.102, 0.06, 0);

        const HIP_R = 0.075;
        const KNEE_R = 0.057;
        const ANKLE_R = 0.041;

        // Đùi liền khối 2 đầu bán cầu: đầu trên HIP_R nằm lọt trong vòm chậu hông, đầu dưới KNEE_R đồng tâm đầu gối!
        const thigh = shadowed(new THREE.Mesh(
            createSeamlessLimbCapsule(HIP_R, KNEE_R, 0.42, 20, 8),
            pantsMat
        ));
        hipPivot.add(thigh);

        // Khớp gối đồng tâm tuyệt đối tại y = -0.42 với cùng bán kính KNEE_R = 0.057!
        const kneePivot = new THREE.Group();
        kneePivot.position.set(0, -0.42, 0);

        const calf = shadowed(new THREE.Mesh(
            createSeamlessLimbCapsule(KNEE_R, ANKLE_R, 0.37, 20, 8),
            pantsMat
        ));
        kneePivot.add(calf);

        // Tất cổ chân thuôn mượt nối trực tiếp từ ống quần vào cổ giày (bỏ vòng Torus gấu quần lồi thô!)
        const sock = new THREE.Mesh(
            createSeamlessLimbCapsule(0.037, 0.036, 0.048, 16, 6),
            soleMat
        );
        sock.position.y = -0.37;
        kneePivot.add(sock);

        const shoeGroup = new THREE.Group();
        shoeGroup.position.set(0, -0.418, 0.042);

        const shoeBody = shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(0.050, 0.115, 8, 18), shoeMat));
        shoeBody.rotation.x = Math.PI / 2;
        shoeBody.scale.set(1.02, 1.0, 0.74);
        shoeGroup.add(shoeBody);

        const shoeSole = new THREE.Mesh(new THREE.CapsuleGeometry(0.053, 0.122, 8, 18), soleMat);
        shoeSole.rotation.x = Math.PI / 2;
        shoeSole.scale.set(1.04, 1.0, 0.34);
        shoeSole.position.y = -0.028;
        shoeGroup.add(shoeSole);

        kneePivot.add(shoeGroup);
        hipPivot.add(kneePivot);
        return { hipPivot, kneePivot };
    };

    const rightLeg = buildLeg(true);
    const leftLeg = buildLeg(false);

    // ==================== 5. TƯ THẾ CHUẨN ====================
    if (pose === 'SEATED_FISHING') {
        upperBody.position.set(0, 0.50, -0.35);
        upperBody.rotation.x = 0.12;

        rightLeg.hipPivot.position.set(-0.11, 0.52, -0.32);
        leftLeg.hipPivot.position.set(0.11, 0.52, -0.32);
        rightLeg.hipPivot.rotation.x = -Math.PI / 2 + 0.08;
        leftLeg.hipPivot.rotation.x = -Math.PI / 2 + 0.08;
        rightLeg.hipPivot.rotation.z = -0.08;
        leftLeg.hipPivot.rotation.z = 0.08;
        rightLeg.kneePivot.rotation.x = Math.PI / 2 - 0.12;
        leftLeg.kneePivot.rotation.x = Math.PI / 2 - 0.12;

        rightArm.shoulderPivot.rotation.x = -0.85;
        rightArm.shoulderPivot.rotation.z = 0.18;
        rightArm.elbowPivot.rotation.x = -0.75;
        leftArm.shoulderPivot.rotation.x = -0.55;
        leftArm.shoulderPivot.rotation.z = -0.15;
        leftArm.elbowPivot.rotation.x = -0.85;
    } else {
        upperBody.position.set(0, 0.84, 0);
        rightLeg.hipPivot.position.set(-0.105, 0.86, 0);
        leftLeg.hipPivot.position.set(0.105, 0.86, 0);

        rightArm.shoulderPivot.rotation.x = -0.22;
        rightArm.elbowPivot.rotation.x = -0.58;
        leftArm.shoulderPivot.rotation.x = -0.22;
        leftArm.elbowPivot.rotation.x = -0.58;
    }

    human.add(upperBody);
    human.add(rightLeg.hipPivot);
    human.add(leftLeg.hipPivot);

    human.userData = {
        upperBody,
        headGroup,
        rightArm,
        leftArm,
        rightLeg,
        leftLeg,
        hipsPivot: upperBody,
        torsoPivot: upperBody,
        leftArmPivot: leftArm.shoulderPivot,
        rightArmPivot: rightArm.shoulderPivot,
        leftLegPivot: leftLeg.hipPivot,
        rightLegPivot: rightLeg.hipPivot,
        leftKneePivot: leftLeg.kneePivot,
        rightKneePivot: rightLeg.kneePivot,
        hipTowelPivot
    };

    return human;
}

/**
 * 🏆 CÚP DANH HIỆU VÀNG 3D PHÁT SÁNG XOAY TRÊN ĐẦU NHÀ VÔ ĐỊCH 1v1 (ĐÀI VƯƠNG)
 */
export function createChampionTrophy3D() {
    const group = new THREE.Group();
    const goldMat = new THREE.MeshPhysicalMaterial({
        color: 0xfacc15,
        emissive: 0xd97706,
        emissiveIntensity: 0.55,
        metalness: 0.94,
        roughness: 0.14,
        clearcoat: 1.0
    });
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.5 });

    // Đế cúp cẩm thạch đen
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.042, 16), baseMat);
    base.position.y = 0.021;
    group.add(base);

    // Cổ chân cúp vàng
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.036, 0.075, 14), goldMat);
    stem.position.y = 0.075;
    group.add(stem);

    // Chén cúp vàng 24K
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.042, 0.135, 18), goldMat);
    cup.position.y = 0.175;
    group.add(cup);

    // Vành miệng cúp sáng bóng
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.010, 8, 24), goldMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.242;
    group.add(rim);

    // 2 quai cúp cong hai bên
    [-1, 1].forEach(side => {
        const handle = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.0085, 8, 16, Math.PI), goldMat);
        handle.position.set(side * 0.084, 0.185, 0);
        handle.rotation.z = side * -Math.PI / 2;
        group.add(handle);
    });

    // Vòng hào quang vàng phát sáng quanh cúp
    const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.145, 0.178, 28),
        new THREE.MeshBasicMaterial({
            color: 0xfef08a,
            transparent: true,
            opacity: 0.82,
            side: THREE.DoubleSide
        })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.16;
    group.add(halo);

    group.userData.halo = halo;
    group.visible = false;
    return group;
}
