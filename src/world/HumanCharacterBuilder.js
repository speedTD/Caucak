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

// Thân trên liền khối giải phẫu mượt (hông -> eo -> ngực -> cầu vai)
function createSculptedTorsoGeometry() {
    const pts = [
        new THREE.Vector2(0.134, 0.00),
        new THREE.Vector2(0.158, 0.05),
        new THREE.Vector2(0.156, 0.14),
        new THREE.Vector2(0.150, 0.22),
        new THREE.Vector2(0.166, 0.34),
        new THREE.Vector2(0.186, 0.47),
        new THREE.Vector2(0.192, 0.55),
        new THREE.Vector2(0.160, 0.62),
        new THREE.Vector2(0.090, 0.66),
        new THREE.Vector2(0.074, 0.68)
    ];
    const geo = new THREE.LatheGeometry(pts, 28);
    geo.scale(1.16, 1.0, 0.80);
    geo.computeVertexNormals();
    return geo;
}

function createLimbGeometry(topR, midR, botR, length, segs = 16) {
    const pts = [
        new THREE.Vector2(botR * 0.88, -length),
        new THREE.Vector2(botR, -length * 0.92),
        new THREE.Vector2((botR + midR) * 0.52, -length * 0.62),
        new THREE.Vector2(midR, -length * 0.34),
        new THREE.Vector2(topR, -length * 0.08),
        new THREE.Vector2(topR * 0.90, 0)
    ];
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

    // ==================== 1. THÂN TRÊN ====================
    const upperBody = new THREE.Group();

    const pelvis = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.154, 0.146, 0.16, 24), pantsMat));
    pelvis.scale.set(1.16, 1.0, 0.80);
    pelvis.position.y = 0.075;
    upperBody.add(pelvis);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.160, 0.158, 0.036, 24), beltMat);
    belt.scale.set(1.16, 1.0, 0.81);
    belt.position.y = 0.158;
    upperBody.add(belt);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.050, 0.038, 0.018), buckleMat);
    buckle.position.set(0, 0.158, 0.13);
    upperBody.add(buckle);

    const torsoMesh = shadowed(new THREE.Mesh(createSculptedTorsoGeometry(), shirtMat));
    torsoMesh.position.y = 0.03;
    upperBody.add(torsoMesh);

    const shoulderBridge = shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(0.074, 0.34, 8, 18), shirtMat));
    shoulderBridge.rotation.z = Math.PI / 2;
    shoulderBridge.scale.set(1.0, 1.0, 0.86);
    shoulderBridge.position.set(0, 0.585, -0.004);
    upperBody.add(shoulderBridge);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.098, 0.062, 32), shirtMat);
    collar.position.y = 0.652;
    upperBody.add(collar);

    const collarRim = new THREE.Mesh(new THREE.TorusGeometry(0.079, 0.008, 10, 32), shirtMat);
    collarRim.rotation.x = Math.PI / 2;
    collarRim.position.y = 0.680;
    upperBody.add(collarRim);

    const zipper = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.145, 0.012), zipMat);
    zipper.position.set(0, 0.568, 0.156);
    zipper.rotation.x = -0.18;
    upperBody.add(zipper);

    let hipTowelPivot = null;
    if (hasVest) {
        // Áo ghi-lê câu đài chuyên nghiệp ôm sát cơ lưng chữ V (không dùng ống trụ thô!)
        const vestPts = [
            new THREE.Vector2(0.158, 0.17),
            new THREE.Vector2(0.154, 0.24),
            new THREE.Vector2(0.170, 0.35),
            new THREE.Vector2(0.191, 0.48),
            new THREE.Vector2(0.196, 0.55),
            new THREE.Vector2(0.152, 0.61)
        ];
        const vestGeo = new THREE.LatheGeometry(vestPts, 28);
        vestGeo.scale(1.17, 1.0, 0.82);
        vestGeo.computeVertexNormals();
        const vest = shadowed(new THREE.Mesh(vestGeo, vestMat));
        vest.position.y = 0.03;
        upperBody.add(vest);

        // Dải phản quang ngang bả vai sau lưng + mảng lưới thoáng khí lưng áo ghi-lê (nhìn cực nét ở góc nhìn thứ 3!)
        const backReflectStrip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.018, 0.012), hatBandMat);
        backReflectStrip.position.set(0, 0.51, -0.156);
        upperBody.add(backReflectStrip);

        const backPatch = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.010), beltMat);
        backPatch.position.set(0, 0.41, -0.150);
        upperBody.add(backPatch);

        // Túi hộp trước ngực & bên sườn
        [-0.084, 0.084].forEach(px => {
            const pocket = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.088, 0.024), vestMat));
            pocket.position.set(px, 0.42, 0.148);
            upperBody.add(pocket);
        });

        // Bao kìm gỡ cá bên hông phải + Khăn lau mồi màu xanh rủ bên hông trái đung đưa khi bo cá!
        const pliersHolster = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.11, 0.048), beltMat));
        pliersHolster.position.set(-0.185, 0.13, 0.02);
        upperBody.add(pliersHolster);

        hipTowelPivot = new THREE.Group();
        hipTowelPivot.position.set(0.182, 0.155, -0.02);
        const towel = shadowed(new THREE.Mesh(
            new THREE.BoxGeometry(0.016, 0.19, 0.075),
            new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.85 })
        ));
        towel.position.y = -0.09;
        towel.rotation.z = 0.08;
        hipTowelPivot.add(towel);
        upperBody.add(hipTowelPivot);
    }

    // ==================== 2. ĐẦU NHÂN VẬT: MẶT VẼ TAY + TÓC 3D + MŨ ====================
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.675, 0);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.064, 0.12, 18), skinMat);
    neck.position.set(0, 0.05, 0.004);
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

    // ==================== 3. HAI CÁNH TAY + BÀN TAY TRÒN MỀM ====================
    const buildArm = (isRight) => {
        const side = isRight ? -1 : 1;
        const shoulderPivot = new THREE.Group();
        shoulderPivot.position.set(side * 0.222, 0.575, 0);

        const shoulder = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.066, 16, 14), shirtMat));
        shoulderPivot.add(shoulder);

        // Tay áo ngắn bo viền
        const sleeve = shadowed(new THREE.Mesh(createLimbGeometry(0.060, 0.056, 0.052, 0.13, 18), shirtMat));
        shoulderPivot.add(sleeve);
        const sleeveCuff = new THREE.Mesh(new THREE.TorusGeometry(0.050, 0.006, 8, 20), hatBandMat);
        sleeveCuff.rotation.x = Math.PI / 2;
        sleeveCuff.position.y = -0.128;
        shoulderPivot.add(sleeveCuff);

        const upperArm = shadowed(new THREE.Mesh(createLimbGeometry(0.046, 0.044, 0.040, 0.26, 16), sleeveColor ? armSleeveMat : skinMat));
        shoulderPivot.add(upperArm);

        const elbowPivot = new THREE.Group();
        elbowPivot.position.set(0, -0.26, 0);
        const forearmMat = sleeveColor ? armSleeveMat : skinMat;
        elbowPivot.add(new THREE.Mesh(new THREE.SphereGeometry(0.041, 14, 12), forearmMat));

        const forearm = shadowed(new THREE.Mesh(createLimbGeometry(0.041, 0.039, 0.031, 0.24, 16), forearmMat));
        elbowPivot.add(forearm);

        if (!isRight) {
            const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.022, 16), glassesFrameMat);
            watch.position.y = -0.212;
            elbowPivot.add(watch);
            const face = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.006, 14), zipMat);
            face.rotation.z = Math.PI / 2;
            face.position.set(0.034, -0.212, 0);
            elbowPivot.add(face);
        }

        const handGroup = new THREE.Group();
        handGroup.position.set(0, -0.255, 0);

        const palm = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.038, 16, 12), gloveMat));
        palm.scale.set(0.72, 1.05, 0.95);
        handGroup.add(palm);

        const fingers = new THREE.Mesh(new THREE.SphereGeometry(0.034, 16, 12), skinMat);
        fingers.scale.set(0.70, 0.95, 0.92);
        fingers.position.set(side * -0.010, -0.034, 0.006);
        handGroup.add(fingers);

        const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.010, 0.026, 4, 8), skinMat);
        thumb.position.set(side * -0.016, -0.010, 0.030);
        thumb.rotation.x = 0.52;
        thumb.rotation.z = side * -0.25;
        handGroup.add(thumb);

        elbowPivot.add(handGroup);
        shoulderPivot.add(elbowPivot);
        return { shoulderPivot, elbowPivot, handGroup };
    };

    const rightArm = buildArm(true);
    const leftArm = buildArm(false);
    upperBody.add(rightArm.shoulderPivot);
    upperBody.add(leftArm.shoulderPivot);

    // ==================== 4. HAI CHÂN + GIÀY SNEAKER ĐẾ DÀY ====================
    const buildLeg = (isRight) => {
        const side = isRight ? -1 : 1;
        const hipPivot = new THREE.Group();
        hipPivot.position.set(side * 0.105, 0.06, 0);

        hipPivot.add(new THREE.Mesh(new THREE.SphereGeometry(0.078, 14, 12), pantsMat));

        const thigh = shadowed(new THREE.Mesh(createLimbGeometry(0.080, 0.072, 0.060, 0.42, 16), pantsMat));
        hipPivot.add(thigh);

        const kneePivot = new THREE.Group();
        kneePivot.position.set(0, -0.42, 0);
        kneePivot.add(new THREE.Mesh(new THREE.SphereGeometry(0.060, 14, 12), pantsMat));

        const calf = shadowed(new THREE.Mesh(createLimbGeometry(0.060, 0.056, 0.046, 0.36, 16), pantsMat));
        kneePivot.add(calf);

        // Gấu quần xắn
        const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.009, 8, 20), pantsMat);
        cuff.rotation.x = Math.PI / 2;
        cuff.position.y = -0.352;
        kneePivot.add(cuff);

        const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.037, 0.05, 14), soleMat);
        sock.position.y = -0.382;
        kneePivot.add(sock);

        const shoeGroup = new THREE.Group();
        shoeGroup.position.set(0, -0.418, 0.046);

        const shoeBody = shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.12, 8, 16), shoeMat));
        shoeBody.rotation.x = Math.PI / 2;
        shoeBody.scale.set(1.05, 1.0, 0.74);
        shoeGroup.add(shoeBody);

        const stripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.053, 0.06, 6, 14), accentMat);
        stripe.rotation.x = Math.PI / 2;
        stripe.scale.set(1.06, 1.0, 0.3);
        stripe.position.set(0, 0.004, -0.01);
        shoeGroup.add(stripe);

        const shoeSole = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.128, 8, 16), soleMat);
        shoeSole.rotation.x = Math.PI / 2;
        shoeSole.scale.set(1.06, 1.0, 0.36);
        shoeSole.position.y = -0.030;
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
