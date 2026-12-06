import * as THREE from 'three';
import { soundManager } from './audio/SoundManager.js';
import { BAIT_SHOP_ITEMS } from './data/BaitShopData.js';
import { LAKES_DATA } from './data/LakesData.js';
import { Environment } from './world/Environment.js';
import { PlayerController } from './world/PlayerController.js';
import { modelAssetLoader } from './world/ModelAssetLoader.js';
import { FishBubbleSystem } from './systems/FishBubbleSystem.js';
import { FishingGameplay, FISHING_STATES } from './systems/FishingGameplay.js';
import { BaitMixingSystem } from './systems/BaitMixingSystem.js';
import { NetworkManager, NET_EVENTS } from './network/NetworkManager.js';
import { UIManager } from './ui/UIManager.js';

class GameApp {
    constructor() {
        this.container = document.getElementById('canvas-container');
        this.clock = new THREE.Clock();

        this.initThree();
        modelAssetLoader.init();
        this.initSystems();
        this.initEventListeners();

        // Tải hồ mặc định và hiển thị bảng lựa chọn hồ câu đầu ngày
        this.currentLake = LAKES_DATA[0];
        this.loadLake(this.currentLake);

        // Mở màn hình lựa chọn "Hôm nay đi hồ câu nào" ngay khi vào game
        setTimeout(() => {
            this.ui.openWelcomeLakeModal();
        }, 150);

        this.animate = this.animate.bind(this);
        requestAnimationFrame(this.animate);
    }

    initThree() {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.08, 1000);

        this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.10;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.autoClear = false;
        this.container.appendChild(this.renderer.domElement);

        // Tạo bản đồ phản chiếu bầu trời HDRI (PMREM Environment Map) để mặt nước, vảy cá ướt, cần carbon & đồ inox phản chiếu ánh sáng thật như ngoài đời!
        this.initProceduralHDRIEnvironment();

        window.addEventListener('resize', () => {
            this.camera.aspect = window.innerWidth / window.innerHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(window.innerWidth, window.innerHeight);
        });
    }

    initProceduralHDRIEnvironment() {
        try {
            const pmrem = new THREE.PMREMGenerator(this.renderer);
            pmrem.compileEquirectangularShader();

            const envScene = new THREE.Scene();
            const envSkyGeo = new THREE.SphereGeometry(50, 32, 16);
            const envSkyMat = new THREE.ShaderMaterial({
                side: THREE.BackSide,
                uniforms: {
                    uTop: { value: new THREE.Color(0x1d4ed8) },
                    uMid: { value: new THREE.Color(0x7dd3fc) },
                    uHorizon: { value: new THREE.Color(0xf8fafc) },
                    uGround: { value: new THREE.Color(0x1f3a2e) },
                    uSunDir: { value: new THREE.Vector3(0.45, 0.55, -0.7).normalize() }
                },
                vertexShader: `
                    varying vec3 vDir;
                    void main() {
                        vDir = normalize(position);
                        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                    }
                `,
                fragmentShader: `
                    uniform vec3 uTop;
                    uniform vec3 uMid;
                    uniform vec3 uHorizon;
                    uniform vec3 uGround;
                    uniform vec3 uSunDir;
                    varying vec3 vDir;
                    void main() {
                        float y = vDir.y;
                        vec3 col;
                        if (y >= 0.0) {
                            col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, y));
                            col = mix(col, uTop, smoothstep(0.25, 0.85, y));
                        } else {
                            col = mix(uHorizon * 0.72, uGround, smoothstep(0.0, -0.35, y));
                        }
                        float sunDot = max(dot(normalize(vDir), uSunDir), 0.0);
                        col += vec3(1.0, 0.94, 0.80) * pow(sunDot, 48.0) * 2.2;
                        col += vec3(1.0, 0.96, 0.88) * pow(sunDot, 6.0) * 0.28;
                        gl_FragColor = vec4(col, 1.0);
                    }
                `
            });
            envScene.add(new THREE.Mesh(envSkyGeo, envSkyMat));

            const envRT = pmrem.fromScene(envScene, 0.02);
            this.scene.environment = envRT.texture;
            if ('environmentIntensity' in this.scene) {
                this.scene.environmentIntensity = 0.88;
            }
            envSkyGeo.dispose();
            envSkyMat.dispose();
            pmrem.dispose();
        } catch (err) {
            console.warn('HDRI PMREM init skipped:', err);
        }
    }

    initSystems() {
        this.environment = new Environment(this.scene);
        this.player = new PlayerController(this.camera, this.renderer.domElement, this.environment);
        this.bubbleSystem = new FishBubbleSystem(this.scene);
        this.gameplay = new FishingGameplay(this.scene, this.camera, this.bubbleSystem, this.environment);
        this.mixingSystem = new BaitMixingSystem();
        this.network = new NetworkManager(this.scene);

        // Mồi mặc định
        this.gameplay.activeHookBait = this.mixingSystem.mixedBaits.hookBait;
        this.gameplay.activeGroundBait = this.mixingSystem.mixedBaits.groundBait;

        // UI Manager
        this.ui = new UIManager(
            this.gameplay,
            this.mixingSystem,
            this.bubbleSystem,
            this.player,
            this.environment,
            BAIT_SHOP_ITEMS,
            (lake) => this.loadLake(lake),
            this.network
        );
    }

    loadLake(lake) {
        this.currentLake = lake;
        if (this.gameplay && typeof this.gameplay.forceResetForLakeChange === 'function') {
            this.gameplay.forceResetForLakeChange();
        }
        if (this.player) {
            this.player.setSeated(false);
        }
        this.environment.loadLake(lake);
        this.gameplay.currentLake = lake;
        if (this.ui && this.ui.lakeOps) {
            this.ui.lakeOps.setLake(lake);
        }
        const currentWorldDay = (this.ui && this.ui.lakeOps) ? this.ui.lakeOps.day : 1;
        if (this.bubbleSystem && typeof this.bubbleSystem.configureForLake === 'function') {
            this.bubbleSystem.configureForLake(lake, currentWorldDay);
        }
        this.network.initSimulatedOnlineAnglers(lake);
        if (this.network && typeof this.network.joinLakeRoom === 'function') {
            this.network.joinLakeRoom(lake.id, lake.name);
        }
        this.ui.setLakeName(lake.name);
        this.ui.startMorningAtGate(true);
    }

    initEventListeners() {
        const startAudio = () => {
            soundManager.init();
            window.removeEventListener('click', startAudio);
            window.removeEventListener('keydown', startAudio);
        };
        window.addEventListener('click', startAudio);
        window.addEventListener('keydown', startAudio);

        // Phím tương tác nhanh
        window.addEventListener('keydown', (e) => {
            if (document.activeElement && document.activeElement.tagName === 'INPUT') return;

            if (e.code === 'KeyE') {
                if (this.gameplay.state === FISHING_STATES.ROAM) {
                    const nearShop = this.player.isNearTackleShop ? this.player.isNearTackleShop() : { near: false };
                    if (nearShop.near) {
                        this.ui.openShopModal();
                        return;
                    }
                    if (this.environment && !this.environment.isGateOpen) {
                        this.ui.openLakeGateAndStartRush();
                        return;
                    }
                    const nearestInfo = this.player.getNearestFishingSpot();
                    if (nearestInfo && nearestInfo.canSit) {
                        this.ui.sitAtSpot(nearestInfo.spot);
                    } else if (this.player.isNearWaterBank()) {
                        this.ui.sitAtCustomBankPosition(this.player.position);
                    } else {
                        this.ui.showPrompt('⚠️ Hãy lại gần một Bến Cầu Gỗ hoặc mép nước để ngồi câu!');
                    }
                } else if (
                    this.gameplay.state === FISHING_STATES.SEATED ||
                    this.gameplay.state === FISHING_STATES.FLOAT_WAIT ||
                    this.gameplay.state === FISHING_STATES.LANDED
                ) {
                    this.gameplay.standUp();
                    this.player.setSeated(false);
                    this.ui.showPrompt('🚶 Đã đứng dậy! Đi dạo quanh hồ tìm chùm tăm cá mới.');
                }
            }

            if (e.code === 'KeyF') {
                if (
                    this.gameplay.state === FISHING_STATES.SEATED ||
                    this.gameplay.state === FISHING_STATES.FLOAT_WAIT ||
                    this.gameplay.state === FISHING_STATES.LANDED
                ) {
                    const res = this.gameplay.castGroundBait();
                    this.ui.showPrompt(res.message);
                    if (res.needMix) this.ui.openMixModal();
                }
            }

            if (e.code === 'KeyV') {
                if (
                    this.gameplay.state === FISHING_STATES.FLOAT_WAIT ||
                    this.gameplay.state === FISHING_STATES.SEATED ||
                    this.gameplay.state === FISHING_STATES.CASTING
                ) {
                    this.gameplay.rodTipDipped = !this.gameplay.rodTipDipped;
                    this.ui.showPrompt(this.gameplay.rodTipDipped
                        ? '🌊 Đã DÌM ĐỌT CẦN ngập 15–20cm dưới mặt nước — dây trục không còn bị gió tạt, phao đứng vững tại ổ!'
                        : '🎣 Đã nhấc đọt cần lên vị trí gác cần bình thường.');
                }
            }

            if (e.code === 'KeyX' && this.gameplay.state === FISHING_STATES.FIGHTING) {
                const res = this.gameplay.triggerSafetyLeash();
                if (res && res.message) this.ui.showPrompt(res.message);
            }
        });

        // Xử lý chuột trái trên Canvas (Bỏ qua nếu đang mở Modal / Cửa sổ chặn giao diện)
        this.renderer.domElement.addEventListener('mousedown', (e) => {
            if (this.ui && typeof this.ui.hasOpenBlockingOverlay === 'function' && this.ui.hasOpenBlockingOverlay()) {
                return;
            }
            if (e.button === 0) {
                if (this.gameplay.state === FISHING_STATES.SEATED || this.gameplay.state === FISHING_STATES.LANDED) {
                    this.ui.handleAttemptCast();
                } else if (this.gameplay.state === FISHING_STATES.BITING || this.gameplay.state === FISHING_STATES.FLOAT_WAIT) {
                    const res = this.gameplay.strikeRod();
                    this.ui.showPrompt(res.message);
                }
            } else if (e.button === 2) {
                if (this.gameplay.state === FISHING_STATES.CASTING || this.gameplay.state === FISHING_STATES.FLOAT_WAIT) {
                    this.gameplay.retrieveRod();
                    this.ui.showPrompt('Đã thu cần về!');
                }
            }
        });

        window.addEventListener('fish_escaped', (e) => {
            this.ui.showPrompt(e.detail.message);
        });

        window.addEventListener('fish_hooked_net', (e) => {
            this.network.sendPacket(NET_EVENTS.FISH_HOOKED, { fish: e.detail.fish });
        });

        window.addEventListener('fish_landed_net', (e) => {
            this.network.sendPacket(NET_EVENTS.FISH_LANDED, { fish: e.detail.fish });
            this.ui.onFishLanded(e.detail.fish);
        });
    }

    animate() {
        requestAnimationFrame(this.animate);

        const delta = Math.min(this.clock.getDelta(), 0.1);

        this.player.update(delta);
        this.bubbleSystem.update(delta, this.player.position);

        // Cập nhật vật lý dòng cá TRƯỚC khi cập nhật hình học cần câu Spline
        if (this.gameplay.state === FISHING_STATES.FIGHTING) {
            const fightRes = this.gameplay.updateFight(delta, this.player.keys);
            if (fightRes && fightRes.finished && fightRes.message) {
                this.ui.showPrompt(fightRes.message);
            }
        }

        this.gameplay.update(delta);
        this.environment.update(delta, this.bubbleSystem);
        modelAssetLoader.update(delta);
        this.network.update(delta, this.bubbleSystem);
        this.network.syncLocalPlayerState(
            delta,
            this.player.position,
            this.player.yaw,
            this.gameplay.state,
            this.gameplay.lineTension,
            this.gameplay.playerRodLean || 0,
            this.gameplay.hookedFish ? this.gameplay.hookedFish.weight : 0,
            (this.gameplay.strikeWhipTimer || 0) > 0
        );
        this.ui.update(delta, this.player.position);

        // 1. Render Màn Hình Chính (Full Viewport)
        const w = window.innerWidth;
        const h = window.innerHeight;
        this.renderer.setViewport(0, 0, w, h);
        this.renderer.setScissor(0, 0, w, h);
        this.renderer.setScissorTest(false);
        this.renderer.clear();
        this.renderer.render(this.scene, this.camera);

        // 2. Render Kính Ngắm Phao Cận Cảnh HD (Picture-in-Picture Float Cam) khớp 100% khung DOM #pip-float-frame
        if (this.gameplay.shouldRenderFloatPiP()) {
            const pipEl = document.getElementById('pip-float-frame');
            let pipW = 244;
            let pipH = 344;
            let pipX = 14;
            let pipY = h - 62 - pipH;

            if (pipEl && pipEl.style.display !== 'none') {
                const rect = pipEl.getBoundingClientRect();
                if (rect.width > 40 && rect.height > 40) {
                    const pad = 2; // Thu vào 2px đúng viền border 2.5px để không bao giờ thò nền xanh ra ngoài khung bo góc
                    pipX = Math.round(rect.left + pad);
                    pipW = Math.max(40, Math.round(rect.width - pad * 2));
                    pipH = Math.max(40, Math.round(rect.height - pad * 2));
                    // Trong WebGL, gốc Y=0 nằm ở cạnh dưới màn hình
                    pipY = Math.round(h - rect.bottom + pad);
                }
            }

            this.gameplay.pipCamera.aspect = pipW / pipH;
            this.gameplay.pipCamera.updateProjectionMatrix();

            // Tạm ẩn FPV Rig, dây trục (khi phao đã đứng) và các hạt bọt tăm / bọt sóng lớn để Kính Ngắm Phao trong vắt không có cục trắng che phao!
            const prevFpvVis = this.gameplay.fpvRig.visible;
            this.gameplay.fpvRig.visible = false;
            const prevLineVis = this.gameplay.fishingLine ? this.gameplay.fishingLine.visible : false;
            if (this.gameplay.fishingLine && (this.gameplay.state !== FISHING_STATES.CASTING || this.gameplay.castElapsed > 1.35)) {
                this.gameplay.fishingLine.visible = false;
            }

            const hiddenBubbles = [];
            if (this.bubbleSystem && Array.isArray(this.bubbleSystem.bubbles)) {
                for (let i = 0; i < this.bubbleSystem.bubbles.length; i++) {
                    const m = this.bubbleSystem.bubbles[i].mesh;
                    if (m && m.visible) {
                        m.visible = false;
                        hiddenBubbles.push(m);
                    }
                }
            }
            const hiddenFoams = [];
            if (this.environment && Array.isArray(this.environment.foamParticles)) {
                for (let i = 0; i < this.environment.foamParticles.length; i++) {
                    const f = this.environment.foamParticles[i];
                    const m = f && f.mesh ? f.mesh : f;
                    if (m && m.visible) {
                        m.visible = false;
                        hiddenFoams.push(m);
                    }
                }
            }
            if (this.environment && this.environment.morningMistGroup && this.environment.morningMistGroup.visible) {
                this.environment.morningMistGroup.visible = false;
                hiddenFoams.push(this.environment.morningMistGroup);
            }
            if (this.environment && this.environment.rainSystem && this.environment.rainSystem.visible) {
                this.environment.rainSystem.visible = false;
                hiddenFoams.push(this.environment.rainSystem);
            }
            if (this.environment && this.environment.firefliesPoints && this.environment.firefliesPoints.visible) {
                this.environment.firefliesPoints.visible = false;
                hiddenFoams.push(this.environment.firefliesPoints);
            }
            if (this.gameplay && Array.isArray(this.gameplay.waterSprayDrops)) {
                for (let i = 0; i < this.gameplay.waterSprayDrops.length; i++) {
                    const m = this.gameplay.waterSprayDrops[i].mesh;
                    if (m && m.visible) {
                        m.visible = false;
                        hiddenFoams.push(m);
                    }
                }
            }

            this.renderer.setViewport(pipX, pipY, pipW, pipH);
            this.renderer.setScissor(pipX, pipY, pipW, pipH);
            this.renderer.setScissorTest(true);
            this.renderer.clearDepth();
            this.renderer.render(this.scene, this.gameplay.pipCamera);

            this.gameplay.fpvRig.visible = prevFpvVis;
            if (this.gameplay.fishingLine) {
                this.gameplay.fishingLine.visible = prevLineVis;
            }
            for (let i = 0; i < hiddenBubbles.length; i++) hiddenBubbles[i].visible = true;
            for (let i = 0; i < hiddenFoams.length; i++) hiddenFoams[i].visible = true;
            this.renderer.setScissorTest(false);
        }
    }
}

window.addEventListener('DOMContentLoaded', () => {
    new GameApp();
});
