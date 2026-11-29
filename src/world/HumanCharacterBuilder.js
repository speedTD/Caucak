import * as THREE from 'three';

const jerseyTexCache = new Map();
let pantsTexCache = null;

function createFishingJerseyTexture(hexColor) {
    const key = Number(hexColor) || 0x1d4ed8;
    if (jerseyTexCache.has(key)) return jerseyTexCache.get(key);

    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    const base = new THREE.Color(key);
    const dark = base.clone().multiplyScalar(0.68);
    const light = base.clone().lerp(new THREE.Color(0xffffff), 0.22);

    // Nền chuyển sắc nhẹ theo chiều cao áo thể thao câu đài
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, `#${light.getHexString()}`);
    grad.addColorStop(0.55, `#${base.getHexString()}`);
    grad.addColorStop(1, `#${dark.getHexString()}`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Vân vải lưới thoáng khí (Athletic Mesh Micro-Weave)
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    for (let y = 0; y < 256; y += 4) {
        for (let x = (y % 8 === 0 ? 0 : 2); x < 256; x += 4) {
            ctx.fillRect(x, y, 1.5, 1.5);
        }
    }

    // Dải mảng màu thể thao hai bên sườn & cầu vai
    ctx.fillStyle = 'rgba(15,23,42,0.28)';
    ctx.fillRect(0, 0, 22, 256);
    ctx.fillRect(234, 0, 22, 256);
    ctx.fillRect(114, 0, 28, 256);

    // Sọc nhấn mảnh sáng màu chạy ngang ngực
    ctx.fillStyle = 'rgba(255,255,255,0.24)';
    ctx.fillRect(0, 82, 256, 6);
    ctx.fillStyle = 'rgba(56,189,248,0.45)';
    ctx.fillRect(0, 90, 256, 3);

    // Đường chỉ may & nếp gấp vải tự nhiên ở eo
    ctx.strokeStyle = 'rgba(0,0,0,0.14)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(0, 178 + i * 16);
        ctx.quadraticCurveTo(128, 184 + i * 16, 256, 178 + i * 16);
        ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    jerseyTexCache.set(key, tex);
    return tex;
}

function createPantsFabricTexture() {
    if (pantsTexCache) return pantsTexCache;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d4d8df';
    ctx.fillRect(0, 0, 128, 128);
    // Vân chéo kaki / jogger
    ctx.strokeStyle = 'rgba(0,0,0,0.09)';
    ctx.lineWidth = 1;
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

// Tạo lưới thân trên liền khối giải phẫu mượt (LatheGeometry từ hông -> eo -> ngực -> cầu vai)
function createSculptedTorsoGeometry() {
    const pts = [
        new THREE.Vector2(0.132, 0.00),
        new THREE.Vector2(0.156, 0.05),  // Hông dưới
        new THREE.Vector2(0.154, 0.14),  // Cạp quần / thắt lưng
        new THREE.Vector2(0.146, 0.22),  // Eo thuôn
        new THREE.Vector2(0.162, 0.34),  // Sườn giữa
        new THREE.Vector2(0.186, 0.48),  // Lồng ngực nở
        new THREE.Vector2(0.194, 0.56),  // Cơ ngực trên & vai
        new THREE.Vector2(0.155, 0.62),  // Dốc cầu vai
        new THREE.Vector2(0.088, 0.66),  // Chân cổ áo
        new THREE.Vector2(0.072, 0.68)
    ];
    const geo = new THREE.LatheGeometry(pts, 24);
    geo.scale(1.18, 1.0, 0.78);
    geo.computeVertexNormals();
    return geo;
}

// Tạo ống chi (tay / chân) có đường cong cơ bắp tự nhiên bằng LatheGeometry
function createLimbGeometry(topR, midR, botR, length, segs = 14) {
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

/**
 * BỘ DỰNG NHÂN VẬT CẦN THỦ 3D CHÂN THỰC V3 (SCULPTED ANATOMY + FISHING JERSEY PBR + GLOVED HANDS)
 * - Thân trên liền khối LatheGeometry mượt không vết cắt, áo đấu câu đài có vân vải lưới, cổ khóa kéo, túi ngực & logo.
 * - Cánh tay & chân thuôn cơ bắp tự nhiên, khớp vai/khuỷu/gối tròn mượt.
 * - Bàn tay có găng tay câu đài hở ngón + 4 ngón tay & ngón cái nắm cần tự nhiên (không còn khối hộp thô).
 * - Giày thể thao sneaker bo tròn, kính râm phân cực cong phản quang HDRI, khuôn mặt & mũ cần thủ chi tiết.
 */
export function createRealisticHumanCharacter(options = {}) {
    const {
        shirtColor = 0x1d4ed8,
        sleeveColor = null,
        vestColor = 0x1e293b,
        pantsColor = 0x0f172a,
        hatColor = 0x1e3a8a,
        hatType = 'CAP', // 'CAP' | 'BUCKET' | 'CONICAL' | 'NONE'
        wearGlasses = true,
        skinColor = 0xe5b887,
        shoeColor = 0x18181b,
        pose = 'SEATED_FISHING', // 'SEATED_FISHING' | 'STANDING' | 'WALKING'
        hasVest = false
    } = options;

    const human = new THREE.Group();

    const jerseyTex = createFishingJerseyTexture(shirtColor);
    const pantsTex = createPantsFabricTexture();

    const skinMat = new THREE.MeshPhysicalMaterial({
        color: skinColor,
        roughness: 0.56,
        metalness: 0.02,
        sheen: 0.22,
        sheenRoughness: 0.6,
        sheenColor: new THREE.Color(0xffd6b3)
    });
    const shirtMat = new THREE.MeshStandardMaterial({
        map: jerseyTex,
        roughness: 0.68,
        metalness: 0.04
    });
    const armSleeveMat = new THREE.MeshStandardMaterial({
        color: sleeveColor !== null ? sleeveColor : shirtColor,
        roughness: 0.62,
        metalness: 0.04
    });
    const vestMat = new THREE.MeshStandardMaterial({ color: vestColor, roughness: 0.76 });
    const pantsMat = new THREE.MeshStandardMaterial({
        color: pantsColor,
        map: pantsTex,
        roughness: 0.80
    });
    const hatMat = new THREE.MeshStandardMaterial({ color: hatColor, roughness: 0.66, side: THREE.DoubleSide });
    const shoeMat = new THREE.MeshStandardMaterial({ color: shoeColor, roughness: 0.42, metalness: 0.08 });
    const soleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.62, metalness: 0.1 });
    const glassesLensMat = new THREE.MeshPhysicalMaterial({
        color: 0x0b1220,
        metalness: 0.88,
        roughness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.5
    });
    const glassesFrameMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.3, metalness: 0.6 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.82 });
    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
    const lipMat = new THREE.MeshStandardMaterial({ color: 0xb96b59, roughness: 0.58 });
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.38, metalness: 0.25 });
    const buckleMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.92, roughness: 0.14 });
    const zipMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 });

    // ==================== 1. THÂN TRÊN ĐIÊU KHẮC LIỀN KHỐI (LATHE TORSO + ÁO ĐẤU CÂU ĐÀI) ====================
    const upperBody = new THREE.Group();

    // Hông quần liền mạch
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.152, 0.144, 0.16, 20), pantsMat);
    pelvis.scale.set(1.16, 1.0, 0.80);
    pelvis.position.y = 0.075;
    pelvis.castShadow = true;
    pelvis.receiveShadow = true;
    upperBody.add(pelvis);

    // Thắt lưng da + khóa kim loại
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.156, 0.036, 20), beltMat);
    belt.scale.set(1.16, 1.0, 0.81);
    belt.position.y = 0.158;
    upperBody.add(belt);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.050, 0.038, 0.018), buckleMat);
    buckle.position.set(0, 0.158, 0.128);
    upperBody.add(buckle);

    // Thân áo câu đài liền khối mượt (LatheGeometry)
    const torsoMesh = new THREE.Mesh(createSculptedTorsoGeometry(), shirtMat);
    torsoMesh.position.y = 0.03;
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    upperBody.add(torsoMesh);

    // Cầu vai bo tròn nối mượt sang khớp vai hai bên
    const shoulderBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.070, 0.34, 8, 16), shirtMat);
    shoulderBridge.rotation.z = Math.PI / 2;
    shoulderBridge.scale.set(1.0, 1.0, 0.86);
    shoulderBridge.position.set(0, 0.585, -0.004);
    shoulderBridge.castShadow = true;
    upperBody.add(shoulderBridge);

    // Cổ áo thể thao đứng có khóa kéo ngực (Half-Zip Fishing Jersey)
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.080, 0.098, 0.068, 20), shirtMat);
    collar.position.y = 0.655;
    upperBody.add(collar);

    const zipper = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.16, 0.012), zipMat);
    zipper.position.set(0, 0.56, 0.146);
    upperBody.add(zipper);

    // Huy hiệu câu đài nhỏ trước ngực trái
    const chestLogo = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.008, 12), buckleMat);
    chestLogo.rotation.x = Math.PI / 2;
    chestLogo.position.set(0.082, 0.515, 0.142);
    upperBody.add(chestLogo);

    // Áo ghi-lê câu đài nhiều túi (nếu bật)
    if (hasVest) {
        const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.198, 0.165, 0.44, 20), vestMat);
        vest.scale.set(1.20, 1.0, 0.82);
        vest.position.y = 0.41;
        upperBody.add(vest);

        [-0.082, 0.082].forEach(px => {
            const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.092, 0.026), vestMat);
            pocket.position.set(px, 0.44, 0.148);
            upperBody.add(pocket);
        });
    }

    // ==================== 2. ĐẦU, KHUÔN MẶT MƯỢT, KÍNH PHÂN CỰC & MŨ CẦN THỦ ====================
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.675, 0);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.066, 0.115, 16), skinMat);
    neck.position.set(0, 0.045, 0.006);
    headGroup.add(neck);

    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.116, 24, 20), skinMat);
    cranium.scale.set(0.93, 1.08, 1.0);
    cranium.position.set(0, 0.18, 0);
    cranium.castShadow = true;
    headGroup.add(cranium);

    const jawChin = new THREE.Mesh(new THREE.SphereGeometry(0.090, 18, 16), skinMat);
    jawChin.scale.set(0.88, 0.96, 0.96);
    jawChin.position.set(0, 0.122, 0.020);
    headGroup.add(jawChin);

    // Mái tóc nam gọn gàng
    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.121, 18, 16), hairMat);
    hairBack.scale.set(0.96, 1.04, 1.02);
    hairBack.position.set(0, 0.195, -0.017);
    headGroup.add(hairBack);

    [-0.100, 0.100].forEach(sx => {
        const sideburn = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.042, 4, 8), hairMat);
        sideburn.position.set(sx, 0.172, 0.018);
        headGroup.add(sideburn);
    });

    // Hai vành tai
    [-0.110, 0.110].forEach(ex => {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), skinMat);
        ear.scale.set(0.45, 1.18, 0.78);
        ear.position.set(ex, 0.166, -0.004);
        headGroup.add(ear);
    });

    // Mắt + Lông mày + Mũi + Miệng
    [-0.040, 0.040].forEach(eyeX => {
        const eyeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 10), eyeWhiteMat);
        eyeWhite.scale.set(1.15, 0.76, 0.6);
        eyeWhite.position.set(eyeX, 0.182, 0.104);
        headGroup.add(eyeWhite);

        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), pupilMat);
        pupil.position.set(eyeX, 0.182, 0.112);
        headGroup.add(pupil);

        const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.004, 0.028, 4, 6), hairMat);
        brow.rotation.z = Math.PI / 2 + (eyeX < 0 ? -0.08 : 0.08);
        brow.position.set(eyeX, 0.201, 0.108);
        headGroup.add(brow);
    });

    const nose = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.024, 4, 8), skinMat);
    nose.rotation.x = 0.42;
    nose.position.set(0, 0.160, 0.114);
    headGroup.add(nose);

    const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.005, 0.032, 4, 8), lipMat);
    mouth.rotation.z = Math.PI / 2;
    mouth.position.set(0, 0.120, 0.108);
    headGroup.add(mouth);

    // Kính râm phân cực thể thao ôm cong gương mặt (Wrap-Around Polarized)
    if (wearGlasses) {
        const glassesGroup = new THREE.Group();
        [-0.042, 0.042].forEach(lx => {
            const lens = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), glassesLensMat);
            lens.scale.set(1.12, 0.62, 0.25);
            lens.position.set(lx, 0.182, 0.116);
            lens.rotation.y = lx < 0 ? 0.22 : -0.22;
            glassesGroup.add(lens);

            // Gọng kính ôm tới tai
            const temple = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.12, 6), glassesFrameMat);
            temple.rotation.x = Math.PI / 2;
            temple.position.set(lx * 2.25, 0.184, 0.056);
            glassesGroup.add(temple);
        });
        const bridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.004, 0.022, 4, 6), glassesFrameMat);
        bridge.rotation.z = Math.PI / 2;
        bridge.position.set(0, 0.188, 0.120);
        glassesGroup.add(bridge);
        headGroup.add(glassesGroup);
    }

    // Mũ đội đầu chi tiết
    if (hatType === 'CAP') {
        const capDome = new THREE.Mesh(
            new THREE.SphereGeometry(0.122, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
            hatMat
        );
        capDome.position.set(0, 0.198, 0);
        headGroup.add(capDome);

        const visor = new THREE.Mesh(
            new THREE.CylinderGeometry(0.116, 0.120, 0.009, 20, 1, false, -Math.PI * 0.36, Math.PI * 0.72),
            hatMat
        );
        visor.scale.set(1.0, 1.0, 1.48);
        visor.position.set(0, 0.212, 0.055);
        visor.rotation.x = 0.14;
        headGroup.add(visor);
    } else if (hatType === 'BUCKET') {
        const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.110, 0.126, 0.10, 20), hatMat);
        hatCrown.position.set(0, 0.268, 0);
        headGroup.add(hatCrown);

        const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.218, 0.246, 0.010, 24), hatMat);
        hatBrim.position.set(0, 0.220, 0.008);
        hatBrim.rotation.x = 0.06;
        headGroup.add(hatBrim);
    } else if (hatType === 'CONICAL') {
        const coneHat = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.15, 24), hatMat);
        coneHat.position.set(0, 0.28, 0);
        headGroup.add(coneHat);
    }

    upperBody.add(headGroup);

    // ==================== 3. HAI CÁNH TAY THUÔN CƠ BẮP + GĂNG TAY HỞ NGÓN & 5 NGÓN TAY ====================
    const buildArm = (isRight) => {
        const side = isRight ? -1 : 1;
        const shoulderPivot = new THREE.Group();
        shoulderPivot.position.set(side * 0.222, 0.575, 0);

        const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 14), shirtMat);
        shoulder.scale.set(1.0, 1.05, 0.95);
        shoulderPivot.add(shoulder);

        const upperArm = new THREE.Mesh(createLimbGeometry(0.052, 0.048, 0.041, 0.26, 14), shirtMat);
        upperArm.castShadow = true;
        shoulderPivot.add(upperArm);

        const elbowPivot = new THREE.Group();
        elbowPivot.position.set(0, -0.26, 0);
        const forearmMat = sleeveColor ? armSleeveMat : skinMat;

        const elbowSphere = new THREE.Mesh(new THREE.SphereGeometry(0.041, 12, 12), forearmMat);
        elbowPivot.add(elbowSphere);

        const forearm = new THREE.Mesh(createLimbGeometry(0.041, 0.038, 0.029, 0.24, 14), forearmMat);
        forearm.castShadow = true;
        elbowPivot.add(forearm);

        // Đồng hồ thể thao cổ tay trái
        if (!isRight) {
            const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.020, 14), glassesFrameMat);
            watch.position.y = -0.215;
            elbowPivot.add(watch);
        }

        // Bàn tay mang găng câu đài hở ngón + 4 ngón tay riêng + ngón cái (không dùng BoxGeometry!)
        const handGroup = new THREE.Group();
        handGroup.position.set(0, -0.252, 0);

        const palm = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), gloveMat);
        palm.scale.set(0.68, 1.12, 0.96);
        handGroup.add(palm);

        for (let f = 0; f < 4; f++) {
            const fz = -0.020 + f * 0.0135;
            const fLen = (f === 1 || f === 2) ? 0.034 : 0.028;
            const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0062, fLen, 4, 6), skinMat);
            finger.position.set(side * -0.012, -0.036, fz);
            finger.rotation.z = side * -0.42;
            handGroup.add(finger);
        }

        const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0078, 0.026, 4, 8), skinMat);
        thumb.position.set(side * -0.014, -0.012, 0.028);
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

    // ==================== 4. HAI CHÂN THUÔN GIẢI PHẪU + GIÀY SNEAKER BO TRÒN ====================
    const buildLeg = (isRight) => {
        const side = isRight ? -1 : 1;
        const hipPivot = new THREE.Group();
        hipPivot.position.set(side * 0.105, 0.06, 0);

        const hipCap = new THREE.Mesh(new THREE.SphereGeometry(0.074, 12, 12), pantsMat);
        hipPivot.add(hipCap);

        const thigh = new THREE.Mesh(createLimbGeometry(0.076, 0.068, 0.056, 0.42, 14), pantsMat);
        thigh.castShadow = true;
        hipPivot.add(thigh);

        const kneePivot = new THREE.Group();
        kneePivot.position.set(0, -0.42, 0);
        const knee = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 12), pantsMat);
        kneePivot.add(knee);

        const calf = new THREE.Mesh(createLimbGeometry(0.056, 0.052, 0.039, 0.38, 14), pantsMat);
        calf.castShadow = true;
        kneePivot.add(calf);

        const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.036, 0.05, 12), soleMat);
        sock.position.y = -0.382;
        kneePivot.add(sock);

        // Giày sneaker thể thao bo tròn tự nhiên (Capsule + mũi giày cong + đế chống trượt)
        const shoeGroup = new THREE.Group();
        shoeGroup.position.set(0, -0.415, 0.044);

        const shoeBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.115, 6, 12), shoeMat);
        shoeBody.rotation.x = Math.PI / 2;
        shoeBody.scale.set(1.02, 1.0, 0.72);
        shoeBody.castShadow = true;
        shoeGroup.add(shoeBody);

        const shoeSole = new THREE.Mesh(new THREE.CapsuleGeometry(0.049, 0.122, 6, 12), soleMat);
        shoeSole.rotation.x = Math.PI / 2;
        shoeSole.scale.set(1.04, 1.0, 0.34);
        shoeSole.position.y = -0.026;
        shoeGroup.add(shoeSole);

        kneePivot.add(shoeGroup);
        hipPivot.add(kneePivot);
        return { hipPivot, kneePivot };
    };

    const rightLeg = buildLeg(true);
    const leftLeg = buildLeg(false);

    // ==================== 5. ĐẶT TƯ THẾ CHUẨN ====================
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

    // Giữ đầy đủ cả tên khớp gốc (FishingGameplay IK) & alias cho NetworkManager (Online players)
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
        rightKneePivot: rightLeg.kneePivot
    };

    return human;
}
