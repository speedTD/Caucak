# Hướng Dẫn Nạp Model 3D Thật (`.glb` / `.gltf`) Cho Game Câu Cá

Game đã tích hợp sẵn **`GLTFLoader` + `SkeletonUtils` (`src/world/ModelAssetLoader.js`)** cùng hệ thống **Ánh sáng HDRI PBR & Mặt nước GLSL phản chiếu thật**.

## Cách thay thế bất kỳ Model 3D nào bằng file `.glb` thật như ngoài đời:

1. Tải hoặc xuất file `.glb` chất lượng cao (từ **Sketchfab**, **Blender**, **Meshy.ai**, hoặc **Tripo3D**) và thả vào các thư mục con trong `public/models/`:
   - `public/models/fish/carp.glb` — Cá Chép
   - `public/models/fish/old_carp.glb` — Cá Chép Củ
   - `public/models/fish/black_carp.glb` — Cá Trắm Đen
   - `public/models/fish/grass_carp.glb` — Cá Trắm Cỏ
   - `public/models/fish/tilapia.glb` — Cá Rô Phi
   - `public/models/characters/angler.glb` — Nhân vật cần thủ 3D
   - `public/models/props/bamboo.glb`, `willow.glb`, `umbrella.glb`, `tackle_shop.glb`

2. Mở file `public/models/manifest.json` và điền tên file vào mục tương ứng, ví dụ:
   ```json
   "fish": {
     "CARP": { "file": "fish/carp.glb", "rotateY": 0, "scale": 1.0, "wetClearcoat": true }
   }
   ```
   - `rotateY`: chỉnh góc xoay theo radian (`0`, `1.5708`, `3.1416`, `-1.5708`) nếu đầu cá trong file `.glb` chưa hướng về trục `+Z`.
   - `wetClearcoat: true`: tự động phủ lớp nhớt ướt phản chiếu ánh nắng & bầu trời HDRI lên vảy cá!
   - Nếu file `.glb` có sẵn animation xương bơi (`Swim`), game sẽ tự động phát animation 60 FPS!

3. Tải lại trang (hoặc `npm run build`) là game tự động hiển thị model `.glb` thật ngay lập tức!
