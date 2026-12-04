// HỒ SƠ SINH HỌC CÁC LOÀI CÁ TRONG HỒ CÂU ĐÀI VIỆT NAM
// Khẩu vị (diet) nhân với độ hợp mồi: CAM = cám / mồi vê, CORN = ngô ủ hương liệu, SNAIL = ốc ngâm hương liệu

export const BAIT_KINDS = {
    CAM: 'CAM',
    CORN: 'CORN',
    SNAIL: 'SNAIL',
    WORM: 'WORM'
};

export const BAIT_KIND_LABELS = {
    CAM: 'Cám',
    CORN: 'Ngô ủ hương liệu',
    SNAIL: 'Ốc ngâm hương liệu',
    WORM: 'Giun quế đỏ săn đêm'
};

export const BAIT_TARGET_SPECIES_TEXT = {
    SNAIL: '🐚 Mồi Ốc: Chuyên Trắm Đen, Tàu Ngầm Trắm Đen 25–35kg, Chép & Chép Củ (Rô Phi, Trôi Ấn & Trắm Cỏ KHÔNG ăn!)',
    CORN: '🌽 Mồi Ngô: Chuyên Trắm Cỏ, Chép Củ, Cá Chép & Trôi Ấn (Trắm Đen & Cá Lăng KHÔNG ăn!)',
    CAM: '🥣 Mồi Cám: Chuyên Trôi Ấn, Cá Chép & Rô Phi, có thể dính Trắm Cỏ (Trắm Đen KHÔNG ăn!)',
    WORM: '🪱 Giun Quế Đỏ: Sát thủ săn Cá Lăng / Nheo Cụ ban đêm (17:30–21:00), kèm Cá Chép & Rô Phi!'
};

export const SPECIES = {
    CARP: {
        key: 'CARP',
        name: 'Cá Chép',
        icon: '🐟',
        tier: 'Phổ Biến',
        minW: 2.2, maxW: 7.2,
        isBig: true,
        diet: { CAM: 1.15, CORN: 1.22, SNAIL: 1.28, WORM: 1.10 },
        baseSlow: 1.0,
        mouthiness: 0.30,
        spawnWeight: 26,
        biteStyle: 'NIBBLE_DUNK',
        fightPowerMul: 1.0,
        pokedexDesc: 'Loài cá chủ lực tại mọi hồ đài Việt Nam, ăn đằm phao nhấp 1–2 nhịp rồi đốn chìm dứt khoát.',
        pokedexHint: 'Ăn đều Cám thơm tanh, Ngô ngọt ủ và Ốc vặn ở mọi khung giờ.',
        visual: { dorsal: 0x6b5a2e, flank: 0xc99a3c, belly: 0xf2e2a6, fin: 0x9a6a2a, len: 0.92, barbels: true, shape: 'carp' }
    },
    ROHU_MRIGAL: {
        key: 'ROHU_MRIGAL',
        name: 'Cá Trôi Ấn',
        icon: '🧡',
        tier: 'Khỏe & Nhanh',
        minW: 2.4, maxW: 9.8,
        isBig: true,
        diet: { CAM: 1.52, CORN: 0.92, SNAIL: 0.0, WORM: 0.25 }, // Trôi Ấn cực mê Cám thơm ngọt & Ngô, tuyệt đối KHÔNG ăn Ốc!
        baseSlow: 0.72,
        mouthiness: 0.36,
        spawnWeight: 15,
        biteStyle: 'RAPID_SUCTION',
        fightPowerMul: 1.16,
        pokedexDesc: 'Thân thoi dài bạc óng ánh với bộ vây cam đỏ rực rỡ. Hút nhả mồi cực nhanh và bứt tốc ngang mặt nước rất gắt!',
        pokedexHint: 'Dùng Cám Nền Thơm + Sữa Ngô / Mật Khoai (hoặc Ngô Ngọt). Tuyệt đối không ăn Ốc.',
        visual: { dorsal: 0x3f4e52, flank: 0xbac4c8, belly: 0xf8fafc, fin: 0xea580c, len: 0.98, barbels: true, shape: 'rohu' }
    },
    OLD_CARP: {
        key: 'OLD_CARP',
        name: 'Cá Chép Củ',
        icon: '👑',
        tier: 'Hiếm',
        minW: 7.5, maxW: 16.5,
        isBig: true,
        diet: { CAM: 0.12, CORN: 1.58, SNAIL: 1.72, WORM: 0.35 },
        baseSlow: 1.65,
        mouthiness: 0.42,
        spawnWeight: 14,
        biteStyle: 'SLOW_LIFT',
        fightPowerMul: 1.18,
        pokedexDesc: 'Chép già lưu hồ lâu năm lưng gù vảy đồng sẫm, cực kỳ tinh ranh, thường thổi thử mồi và bồng phao êm.',
        pokedexHint: 'Săn bằng Ốc ủ Rượu Thuốc Bắc hoặc Ngô ủ Nước Xanh kết hợp Bán Đấu / Hố Đấu giấu thẻo.',
        visual: { dorsal: 0x4e4423, flank: 0xb08030, belly: 0xe7d49a, fin: 0x7a4f22, len: 1.15, barbels: true, shape: 'carp' }
    },
    GRASS_CARP: {
        key: 'GRASS_CARP',
        name: 'Cá Trắm Cỏ',
        icon: '🌿',
        tier: 'Hiếm',
        minW: 3.5, maxW: 14.0,
        isBig: true,
        diet: { CAM: 0.48, CORN: 1.72, SNAIL: 0.0, WORM: 0.0 },
        baseSlow: 1.1,
        camSlow: 1.9,
        cornSlow: 0.6,
        mouthiness: 0.22,
        spawnWeight: 12,
        biteStyle: 'DECISIVE_DUNK',
        fightPowerMul: 1.15,
        pokedexDesc: 'Thân thuôn xanh vàng lội tăm lửng, mê ngô ngọt non, khi đóng dính hay vọt nhảy Santo tung bọt trắng xóa.',
        pokedexHint: 'Nhạy nhất với Ngô Ngọt ủ Nước Xanh (có thể đánh Câu Lửng khi trời oi bức).',
        visual: { dorsal: 0x4f5a2a, flank: 0x9a9a45, belly: 0xe6e2b8, fin: 0x6d6a33, len: 1.05, barbels: false, shape: 'grass' }
    },
    CATFISH_NIGHT: {
        key: 'CATFISH_NIGHT',
        name: 'Cá Lăng / Nheo Cụ',
        icon: '🌙',
        tier: 'Sát Thủ Đêm',
        minW: 4.5, maxW: 19.5,
        isBig: true,
        isNocturnal: true,
        diet: { CAM: 0.30, CORN: 0.0, SNAIL: 0.85, WORM: 1.92 }, // Cực mê Giun Quế Đỏ & mồi tanh về chiều tối / đêm!
        baseSlow: 1.15,
        mouthiness: 0.18,
        spawnWeight: 10,
        biteStyle: 'CATFISH_DRAG',
        fightPowerMul: 1.28,
        pokedexDesc: 'Cá da trơn bóng nhẫy 4 râu dài quét đáy. Ban ngày ẩn hốc đá, từ 17:30 tối lao ra săn mồi kéo phao chìm xiên mất hút!',
        pokedexHint: 'Săn hiệu quả nhất từ 17:30–21:00 bằng Giun Quế Đỏ trộn Cám Tanh (hoặc Ốc đập).',
        visual: { dorsal: 0x1f242d, flank: 0x475569, belly: 0xe2e8f0, fin: 0x334155, len: 1.12, barbels: true, shape: 'catfish' }
    },
    BLACK_CARP: {
        key: 'BLACK_CARP',
        name: 'Cá Trắm Đen',
        icon: '🖤',
        tier: 'Cực Hiếm',
        minW: 5.5, maxW: 18.5,
        isBig: true,
        diet: { CAM: 0.0, CORN: 0.0, SNAIL: 1.85, WORM: 0.0 },
        baseSlow: 1.5,
        mouthiness: 0.35,
        spawnWeight: 9,
        biteStyle: 'HEAVY_PULL',
        fightPowerMul: 1.3,
        pokedexDesc: 'Ông hoàng săn hàng câu đài miền Bắc, hàm răng nghiền vỏ ốc cực khỏe, kéo cần rít cước trầm hùng.',
        pokedexHint: 'CHỈ ăn Ốc Vặn / Ốc Bươu ủ Rượu Thuốc Bắc và bắt buộc đánh Bán Đấu hoặc Hố Đấu.',
        visual: { dorsal: 0x1b2128, flank: 0x2c353d, belly: 0x8d969c, fin: 0x12171c, len: 1.15, barbels: false, shape: 'black' }
    },
    SUBMARINE_BLACK_CARP: {
        key: 'SUBMARINE_BLACK_CARP',
        name: 'Tàu Ngầm Trắm Đen',
        icon: '⚓',
        tier: 'Huyền Thoại 25–35kg',
        minW: 22.0, maxW: 35.0,
        isBig: true,
        diet: { CAM: 0.0, CORN: 0.0, SNAIL: 1.95, WORM: 0.0 },
        baseSlow: 2.05,
        mouthiness: 0.45,
        spawnWeight: 3,
        biteStyle: 'SUBMARINE_SINK',
        fightPowerMul: 1.58,
        pokedexDesc: 'Quái vật đáy sâu 25–35kg! Hút ốc làm phao lừ đừ chìm lịm từng milimét; lúc đóng dính ghì đầm lì như tàu ngầm dưới rãnh bùn!',
        pokedexHint: 'Đánh Hố Đấu giấu thẻo + dây trục/thẻo lớn + Ốc Bươu/Ốc Vặn ủ chuẩn tỷ lệ vàng tại hồ nước sâu.',
        visual: { dorsal: 0x090d14, flank: 0x1e2631, belly: 0x64748b, fin: 0x090d14, len: 1.42, barbels: false, shape: 'submarine' }
    },
    TILAPIA: {
        key: 'TILAPIA',
        name: 'Cá Rô Phi',
        icon: '🐠',
        tier: 'Phổ Biến',
        minW: 0.8, maxW: 2.8,
        isBig: false,
        diet: { CAM: 1.45, CORN: 0.14, SNAIL: 0.0, WORM: 1.38 },
        baseSlow: 0.55,
        mouthiness: 0.55,
        spawnWeight: 22,
        biteStyle: 'RAPID_NIBBLE',
        fightPowerMul: 0.55,
        pokedexDesc: 'Rô phi đầu gù sọc vằn, bơi đàn rỉa mồi cám và giun liên tục làm phao nhảy múa.',
        pokedexHint: 'Rất nhạy với Mồi Cám Tanh hoặc Giun Quế Đỏ.',
        visual: { dorsal: 0x3b4a4f, flank: 0x7d8f8f, belly: 0xe2d8d2, fin: 0x55424a, len: 0.58, barbels: false, shape: 'tilapia' }
    }
};

export function pickRandomSpecies(rng = Math.random, forceBig = false) {
    const list = Object.values(SPECIES).filter(s => !forceBig || s.isBig);
    const total = list.reduce((a, s) => a + s.spawnWeight, 0);
    let r = rng() * total;
    for (const s of list) {
        r -= s.spawnWeight;
        if (r <= 0) return s;
    }
    return list[0];
}

export function inferSpeciesKey(name = '') {
    const n = name.toLowerCase();
    if (n.includes('tàu ngầm') || (n.includes('trắm đen') && (n.includes('quái vật') || n.includes('hugo') || n.includes('chúa')))) return 'SUBMARINE_BLACK_CARP';
    if (n.includes('trắm đen')) return 'BLACK_CARP';
    if (n.includes('lăng') || n.includes('nheo')) return 'CATFISH_NIGHT';
    if (n.includes('trôi')) return 'ROHU_MRIGAL';
    if (n.includes('trắm cỏ')) return 'GRASS_CARP';
    if (n.includes('rô phi') || n.includes('diếc')) return 'TILAPIA';
    if (n.includes('củ') || n.includes('cụ') || n.includes('boss')) return 'OLD_CARP';
    return 'CARP';
}

// Phân loại mồi trên lưỡi thành các nhóm khẩu vị (CAM / CORN / SNAIL / WORM)
export function getBaitKinds(hookBait) {
    if (hookBait && Array.isArray(hookBait.baitKinds) && hookBait.baitKinds.length > 0) {
        return hookBait.baitKinds;
    }
    if (hookBait && (hookBait.fishingMode === 'SNAIL' || hookBait.fishingMode === 'CORN' || hookBait.fishingMode === 'CAM' || hookBait.fishingMode === 'WORM')) {
        return [hookBait.fishingMode];
    }
    const kinds = [];
    const base = (hookBait && hookBait.baseName ? hookBait.baseName : '').toLowerCase();
    const full = (hookBait && hookBait.name ? hookBait.name : '').toLowerCase();
    if (base.includes('giun') || full.includes('giun')) kinds.push('WORM');
    if (base.includes('ốc') || full.includes('ốc')) kinds.push('SNAIL');
    if (full.includes('ngô') || base.includes('ngô')) kinds.push('CORN');
    if (kinds.length === 0) kinds.push('CAM');
    return kinds;
}

// Độ hợp khẩu vị của loài cá với mồi (0 = TUYỆT ĐỐI KHÔNG ĂN, >0 = có ăn)
export function getDietAffinity(speciesKey, baitKinds) {
    const sp = SPECIES[speciesKey] || SPECIES.CARP;
    const kinds = (baitKinds && baitKinds.length) ? baitKinds : ['CAM'];
    let best = 0;
    kinds.forEach(k => {
        best = Math.max(best, sp.diet[k] ?? 0);
    });
    if (best <= 0) return 0;
    return best + 0.06 * (kinds.length - 1);
}

// Hệ số chậm khi ăn: cá càng to / càng cũ ăn càng chậm; trắm cỏ ăn ngô nhanh, ăn cám chậm
export function getEatSlowness(speciesKey, weight, baitKinds) {
    const sp = SPECIES[speciesKey] || SPECIES.CARP;
    let slow = sp.baseSlow * (1.0 + Math.min(1.4, weight / 14.0) * 0.6);
    if (sp.key === 'GRASS_CARP') {
        const kinds = baitKinds || ['CAM'];
        if (kinds.includes('CORN')) slow *= sp.cornSlow;
        else slow *= sp.camSlow;
    }
    return Math.max(0.35, Math.min(3.2, slow));
}


const SVG_ROHU = 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 160"><defs><linearGradient id="rb" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#334155"/><stop offset="52%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#f8fafc"/></linearGradient></defs><rect width="320" height="160" rx="18" fill="#0f172a"/><path d="M52,80 L18,52 L28,80 L18,108 Z" fill="#ea580c"/><path d="M135,52 L162,24 L178,54 Z" fill="#c2410c"/><path d="M120,104 L102,130 L134,110 Z" fill="#fb923c"/><path d="M188,104 L172,128 L204,106 Z" fill="#fb923c"/><ellipse cx="168" cy="80" rx="116" ry="34" fill="url(#rb)" stroke="#64748b" stroke-width="2"/><circle cx="250" cy="73" r="6" fill="#ea580c"/><circle cx="250" cy="73" r="3" fill="#09090b"/></svg>`);
const SVG_CATFISH = 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 160"><defs><linearGradient id="cb" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1e293b"/><stop offset="65%" stop-color="#64748b"/><stop offset="100%" stop-color="#e2e8f0"/></linearGradient></defs><rect width="320" height="160" rx="18" fill="#090d16"/><path d="M46,82 L16,56 L26,82 L16,108 Z" fill="#334155"/><path d="M148,54 L165,20 L180,56 Z" fill="#1e293b"/><ellipse cx="86" cy="58" rx="14" ry="7" fill="#475569"/><path d="M44,82 C75,50 220,48 278,76 C288,82 286,96 270,100 C210,114 80,108 44,82 Z" fill="url(#cb)"/><path d="M276,82 Q305,65 314,48 M276,88 Q308,104 316,126 M268,94 Q292,116 298,134" stroke="#cbd5e1" stroke-width="2.5" fill="none" stroke-linecap="round"/><circle cx="252" cy="74" r="4.5" fill="#facc15"/><circle cx="252" cy="74" r="2.2" fill="#000"/></svg>`);
const SVG_SUBMARINE = 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 160"><defs><linearGradient id="sb" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#020617"/><stop offset="62%" stop-color="#1e293b"/><stop offset="100%" stop-color="#64748b"/></linearGradient></defs><rect width="320" height="160" rx="18" fill="#020617"/><path d="M48,80 L12,44 L26,80 L12,116 Z" fill="#0f172a"/><path d="M132,44 L166,18 L192,48 Z" fill="#0f172a"/><ellipse cx="166" cy="80" rx="122" ry="42" fill="url(#sb)" stroke="#38bdf8" stroke-width="1.5"/><circle cx="256" cy="72" r="5.5" fill="#fbbf24"/><circle cx="256" cy="72" r="2.8" fill="#000"/></svg>`);

// Ánh xạ chính xác loài cá -> đường dẫn ảnh chụp cá thật độ phân giải cao trong /images/fish/ (hoặc SVG sắc nét cho 3 loài mới)
export function getFishImageUrl(fishOrName, fallbackWeight = 0) {
    const isObj = fishOrName && typeof fishOrName === 'object';
    const name = (isObj ? (fishOrName.name || fishOrName.speciesName || '') : String(fishOrName || '')).toLowerCase();
    const speciesKey = isObj ? (fishOrName.speciesKey || '') : '';
    const weight = isObj ? (fishOrName.weight || 0) : (fallbackWeight || 0);

    if (speciesKey === 'ROHU_MRIGAL' || name.includes('trôi')) {
        return SVG_ROHU;
    }
    if (speciesKey === 'CATFISH_NIGHT' || name.includes('lăng') || name.includes('nheo')) {
        return SVG_CATFISH;
    }
    if (speciesKey === 'SUBMARINE_BLACK_CARP' || name.includes('tàu ngầm')) {
        return SVG_SUBMARINE;
    }
    if (name.includes('đỏ') || name.includes('boss') || name.includes('khuyên') || name.includes('koi')) {
        return '/images/fish/red_carp.png';
    }
    if (speciesKey === 'BLACK_CARP' || name.includes('trắm đen')) {
        return '/images/fish/black_carp.png';
    }
    if (speciesKey === 'GRASS_CARP' || name.includes('trắm cỏ') || name.includes('trắm')) {
        return '/images/fish/grass_carp.png';
    }
    if (speciesKey === 'TILAPIA' || name.includes('rô phi') || name.includes('diếc')) {
        return '/images/fish/tilapia.png';
    }
    if (speciesKey === 'OLD_CARP' || name.includes('chép củ') || name.includes('chép cụ') || name.includes('gù lưng') || weight >= 7.0) {
        return '/images/fish/old_carp.png';
    }
    return '/images/fish/carp.png';
}
