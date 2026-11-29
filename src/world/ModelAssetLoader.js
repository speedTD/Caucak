import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

/**
 * Hệ thống nạp Model 3D chuẩn .glb / .gltf (Photorealistic External Models)
 * - Đọc danh sách model có sẵn tại /models/manifest.json (không bao giờ gây lỗi 404 khi chưa có file .glb).
 * - Tự động chuẩn hóa kích thước, trục hướng, bóng đổ (castShadow/receiveShadow), nâng độ bóng ướt PBR (envMapIntensity)
 *   và chạy AnimationMixer cho các model cá/người có xương (Rigged GLB).
 * - Nếu chưa có file .glb tương ứng, game tự động dùng model PBR dựng sẵn mượt mà.
 */
class ModelAssetLoader {
    constructor() {
        this.loader = new GLTFLoader();
        this.manifest = null;
        this.cache = new Map();
        this.pending = new Map();
        this.mixers = [];
        this.initialized = false;
    }

    async init() {
        if (this.initialized) return;
        this.initialized = true;
        try {
            const res = await fetch('/models/manifest.json', { cache: 'no-cache' });
            if (res.ok) {
                this.manifest = await res.json();
                this.preloadDeclaredModels();
            }
        } catch {
            this.manifest = null;
        }
    }

    preloadDeclaredModels() {
        if (!this.manifest) return;
        const groups = ['fish', 'characters', 'props'];
        groups.forEach(group => {
            const entries = this.manifest[group];
            if (!entries || typeof entries !== 'object') return;
            Object.entries(entries).forEach(([key, cfg]) => {
                if (cfg && cfg.file) {
                    this.loadGLB(`${group}:${key}`, `/models/${cfg.file}`, cfg);
                }
            });
        });
    }

    loadGLB(cacheKey, url, cfg = {}) {
        if (this.cache.has(cacheKey)) return Promise.resolve(this.cache.get(cacheKey));
        if (this.pending.has(cacheKey)) return this.pending.get(cacheKey);

        const promise = new Promise((resolve) => {
            this.loader.load(
                url,
                (gltf) => {
                    const scene = gltf.scene || (gltf.scenes && gltf.scenes[0]);
                    if (!scene) {
                        resolve(null);
                        return;
                    }
                    // Chuẩn hóa vật liệu PBR & đổ bóng
                    scene.traverse((obj) => {
                        if (obj.isMesh) {
                            obj.castShadow = true;
                            obj.receiveShadow = true;
                            if (obj.material) {
                                const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
                                mats.forEach(m => {
                                    if ('envMapIntensity' in m) m.envMapIntensity = cfg.envMapIntensity ?? 1.2;
                                    if (cfg.wetClearcoat && 'clearcoat' in m) {
                                        m.clearcoat = 0.9;
                                        m.clearcoatRoughness = 0.08;
                                    }
                                });
                            }
                        }
                    });

                    const record = { scene, animations: gltf.animations || [], cfg };
                    this.cache.set(cacheKey, record);
                    resolve(record);
                },
                undefined,
                () => {
                    resolve(null);
                }
            );
        });

        this.pending.set(cacheKey, promise);
        return promise;
    }

    /**
     * Tạo bản sao model .glb đã chuẩn hóa kích thước mục tiêu (targetSize theo trục lớn nhất hoặc chiều dài)
     */
    instantiate(cacheKey, targetLength = 1.0) {
        const record = this.cache.get(cacheKey);
        if (!record || !record.scene) return null;

        const clone = SkeletonUtils.clone(record.scene);
        const box = new THREE.Box3().setFromObject(clone);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const scale = (targetLength * (record.cfg.scale || 1.0)) / maxDim;
        clone.scale.setScalar(scale);

        // Căn giữa trục X/Z và áp dụng góc xoay chuẩn hóa (nếu file .glb hướng trục khác +Z)
        clone.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
        const wrapper = new THREE.Group();
        wrapper.add(clone);
        if (typeof record.cfg.rotateY === 'number') {
            wrapper.rotation.y = record.cfg.rotateY;
        }

        // Tự động chạy animation xương (bơi, đi bộ, đung đưa...) nếu file .glb có sẵn clip
        if (record.animations && record.animations.length > 0) {
            const mixer = new THREE.AnimationMixer(clone);
            const action = mixer.clipAction(record.animations[0]);
            action.play();
            this.mixers.push({ mixer, root: wrapper });
            wrapper.userData.glbMixer = mixer;
        }

        return wrapper;
    }

    /**
     * Gắn tự động model cá .glb (nếu đã nạp) thay thế thân cá procedural mà vẫn giữ nguyên pivot & khuyên vàng!
     */
    tryAttachFishGLB(rootGroup, speciesKey, targetLength = 0.95) {
        const key = `fish:${speciesKey}`;
        const glb = this.instantiate(key, targetLength);
        if (!glb) return false;

        // Ẩn các mesh procedural con nhưng giữ nguyên khuyên vàng (nếu có)
        rootGroup.children.forEach(ch => {
            if (!ch.userData || !ch.userData.isPrizeTag) {
                ch.visible = false;
            }
        });
        rootGroup.add(glb);
        rootGroup.userData.hasExternalGLB = true;
        return true;
    }

    update(delta) {
        if (this.mixers.length === 0) return;
        for (let i = this.mixers.length - 1; i >= 0; i--) {
            const entry = this.mixers[i];
            if (!entry.root || !entry.root.parent) {
                this.mixers.splice(i, 1);
                continue;
            }
            entry.mixer.update(delta);
        }
    }
}

export const modelAssetLoader = new ModelAssetLoader();
