// Hong Kong Mahjong (香港麻雀) 144-tile definitions and crisp SVG tile renderer

(function (global) {
  'use strict';

  const WINDS = [
    { id: 1, key: '1z', char: '東', label: '東風' },
    { id: 2, key: '2z', char: '南', label: '南風' },
    { id: 3, key: '3z', char: '西', label: '西風' },
    { id: 4, key: '4z', char: '北', label: '北風' }
  ];

  const DRAGONS = [
    { key: '5z', char: '中', label: '紅中' },
    { key: '6z', char: '發', label: '發財' },
    { key: '7z', char: '白', label: '白板' }
  ];

  const FLOWERS = [
    { key: 'f1', char: '春', label: '春 (東1)', seat: 1, group: 'season' },
    { key: 'f2', char: '夏', label: '夏 (南2)', seat: 2, group: 'season' },
    { key: 'f3', char: '秋', label: '秋 (西3)', seat: 3, group: 'season' },
    { key: 'f4', char: '冬', label: '冬 (北4)', seat: 4, group: 'season' },
    { key: 'f5', char: '梅', label: '梅 (東1)', seat: 1, group: 'plant' },
    { key: 'f6', char: '蘭', label: '蘭 (南2)', seat: 2, group: 'plant' },
    { key: 'f7', char: '菊', label: '菊 (西3)', seat: 3, group: 'plant' },
    { key: 'f8', char: '竹', label: '竹 (北4)', seat: 4, group: 'plant' }
  ];

  const CHINESE_NUMS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

  // Canonical sort order index (0..33 for playable tiles, 34..41 for flowers)
  const TILE_META = {};
  const PLAYABLE_KEYS = [];

  for (let n = 1; n <= 9; n++) {
    const key = `${n}m`;
    PLAYABLE_KEYS.push(key);
    TILE_META[key] = {
      key,
      suit: 'm',
      rank: n,
      sortOrder: n - 1,
      label: `${CHINESE_NUMS[n]}萬`,
      isTerminal: n === 1 || n === 9,
      isHonor: false,
      isFlower: false
    };
  }

  for (let n = 1; n <= 9; n++) {
    const key = `${n}p`;
    PLAYABLE_KEYS.push(key);
    TILE_META[key] = {
      key,
      suit: 'p',
      rank: n,
      sortOrder: 9 + (n - 1),
      label: `${CHINESE_NUMS[n]}筒`,
      isTerminal: n === 1 || n === 9,
      isHonor: false,
      isFlower: false
    };
  }

  for (let n = 1; n <= 9; n++) {
    const key = `${n}s`;
    PLAYABLE_KEYS.push(key);
    TILE_META[key] = {
      key,
      suit: 's',
      rank: n,
      sortOrder: 18 + (n - 1),
      label: `${CHINESE_NUMS[n]}索`,
      isTerminal: n === 1 || n === 9,
      isHonor: false,
      isFlower: false
    };
  }

  WINDS.forEach((w, idx) => {
    PLAYABLE_KEYS.push(w.key);
    TILE_META[w.key] = {
      key: w.key,
      suit: 'z',
      rank: idx + 1,
      sortOrder: 27 + idx,
      label: w.label,
      char: w.char,
      isTerminal: false,
      isHonor: true,
      isWind: true,
      windId: w.id,
      isFlower: false
    };
  });

  DRAGONS.forEach((d, idx) => {
    PLAYABLE_KEYS.push(d.key);
    TILE_META[d.key] = {
      key: d.key,
      suit: 'z',
      rank: idx + 5,
      sortOrder: 31 + idx,
      label: d.label,
      char: d.char,
      isTerminal: false,
      isHonor: true,
      isDragon: true,
      isFlower: false
    };
  });

  FLOWERS.forEach((f, idx) => {
    TILE_META[f.key] = {
      key: f.key,
      suit: 'f',
      rank: idx + 1,
      sortOrder: 34 + idx,
      label: f.label,
      char: f.char,
      seat: f.seat,
      group: f.group,
      isTerminal: false,
      isHonor: false,
      isFlower: true
    };
  });

  function createFullDeck() {
    const deck = [];
    let uid = 1;
    for (const key of PLAYABLE_KEYS) {
      for (let copy = 0; copy < 4; copy++) {
        deck.push({ id: `t-${uid++}`, key });
      }
    }
    for (const f of FLOWERS) {
      deck.push({ id: `t-${uid++}`, key: f.key });
    }
    return deck;
  }

  // --- SVG Artwork Helpers ---
  const DOT_COLORS = {
    blue: '#1e3a8a',
    green: '#15803d',
    red: '#dc2626'
  };

  function drawPinDot(cx, cy, r, color) {
    return `
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}" />
      <circle cx="${cx}" cy="${cy}" r="${(r * 0.56).toFixed(2)}" fill="none" stroke="#faf6eb" stroke-width="${Math.max(1.1, r * 0.16).toFixed(2)}" />
      <circle cx="${cx}" cy="${cy}" r="${(r * 0.22).toFixed(2)}" fill="#faf6eb" />
    `;
  }

  function renderPinSvg(rank) {
    const layouts = {
      1: () => `
        <circle cx="32" cy="44" r="21" fill="#15803d" opacity="0.16" />
        <circle cx="32" cy="44" r="18" fill="none" stroke="#15803d" stroke-width="2.5" stroke-dasharray="4 2.2" />
        <circle cx="32" cy="44" r="12" fill="#dc2626" />
        <circle cx="32" cy="44" r="6.8" fill="none" stroke="#faf6eb" stroke-width="2" />
        <circle cx="32" cy="44" r="2.6" fill="#faf6eb" />
      `,
      2: () => drawPinDot(32, 27, 10.5, DOT_COLORS.green) + drawPinDot(32, 61, 10.5, DOT_COLORS.blue),
      3: () => drawPinDot(18, 22, 8.6, DOT_COLORS.blue) + drawPinDot(32, 44, 8.6, DOT_COLORS.red) + drawPinDot(46, 66, 8.6, DOT_COLORS.green),
      4: () => [
        drawPinDot(20, 27, 9, DOT_COLORS.blue),
        drawPinDot(44, 27, 9, DOT_COLORS.green),
        drawPinDot(20, 61, 9, DOT_COLORS.green),
        drawPinDot(44, 61, 9, DOT_COLORS.blue)
      ].join(''),
      5: () => [
        drawPinDot(18, 23, 8, DOT_COLORS.blue),
        drawPinDot(46, 23, 8, DOT_COLORS.green),
        drawPinDot(32, 44, 8.2, DOT_COLORS.red),
        drawPinDot(18, 65, 8, DOT_COLORS.green),
        drawPinDot(46, 65, 8, DOT_COLORS.blue)
      ].join(''),
      6: () => [
        drawPinDot(21, 21, 7.6, DOT_COLORS.green),
        drawPinDot(43, 21, 7.6, DOT_COLORS.green),
        drawPinDot(21, 46, 7.6, DOT_COLORS.red),
        drawPinDot(43, 46, 7.6, DOT_COLORS.red),
        drawPinDot(21, 67, 7.6, DOT_COLORS.red),
        drawPinDot(43, 67, 7.6, DOT_COLORS.red)
      ].join(''),
      7: () => [
        drawPinDot(16, 19, 6.6, DOT_COLORS.green),
        drawPinDot(32, 24, 6.6, DOT_COLORS.green),
        drawPinDot(48, 29, 6.6, DOT_COLORS.green),
        drawPinDot(21, 48, 7.2, DOT_COLORS.red),
        drawPinDot(43, 48, 7.2, DOT_COLORS.red),
        drawPinDot(21, 68, 7.2, DOT_COLORS.red),
        drawPinDot(43, 68, 7.2, DOT_COLORS.red)
      ].join(''),
      8: () => [
        drawPinDot(21, 17, 6.8, DOT_COLORS.blue),
        drawPinDot(43, 17, 6.8, DOT_COLORS.blue),
        drawPinDot(21, 35, 6.8, DOT_COLORS.blue),
        drawPinDot(43, 35, 6.8, DOT_COLORS.blue),
        drawPinDot(21, 53, 6.8, DOT_COLORS.blue),
        drawPinDot(43, 53, 6.8, DOT_COLORS.blue),
        drawPinDot(21, 71, 6.8, DOT_COLORS.blue),
        drawPinDot(43, 71, 6.8, DOT_COLORS.blue)
      ].join(''),
      9: () => {
        const rows = [20, 44, 68];
        const cols = [15.5, 32, 48.5];
        const rowColors = [DOT_COLORS.green, DOT_COLORS.red, DOT_COLORS.blue];
        let out = '';
        rows.forEach((y, rIdx) => {
          cols.forEach((x) => {
            out += drawPinDot(x, y, 6.4, rowColors[rIdx]);
          });
        });
        return out;
      }
    };
    return `<svg viewBox="0 0 64 88" class="tile-svg" aria-hidden="true">${layouts[rank]()}</svg>`;
  }

  function drawBambooStalk(x, y, h, color) {
    const w = 7.4;
    const rx = x - w / 2;
    const midY = y + h / 2;
    return `
      <rect x="${rx}" y="${y}" width="${w}" height="${h}" rx="3.4" fill="${color}" />
      <rect x="${rx + 1.5}" y="${y + 2}" width="1.6" height="${h - 4}" rx="0.8" fill="#ffffff" opacity="0.28" />
      <line x1="${rx - 1}" y1="${y + 2.2}" x2="${rx + w + 1}" y2="${y + 2.2}" stroke="${color}" stroke-width="2.1" stroke-linecap="round" />
      <line x1="${rx - 1}" y1="${midY}" x2="${rx + w + 1}" y2="${midY}" stroke="#faf6eb" stroke-width="1.6" />
      <line x1="${rx - 1}" y1="${y + h - 2.2}" x2="${rx + w + 1}" y2="${y + h - 2.2}" stroke="${color}" stroke-width="2.1" stroke-linecap="round" />
    `;
  }

  function renderSouSvg(rank) {
    if (rank === 1) {
      // Stylized Jade/Crimson Sparrow (幺雞)
      return `
        <svg viewBox="0 0 64 88" class="tile-svg" aria-hidden="true">
          <ellipse cx="33" cy="52" rx="14" ry="18" fill="#15803d" />
          <path d="M22 44 C15 48, 15 62, 25 68 L28 56 Z" fill="#1e3a8a" />
          <circle cx="34" cy="30" r="10.5" fill="#15803d" />
          <path d="M43 28 L53 31 L43 34 Z" fill="#d97706" />
          <circle cx="37" cy="28" r="2.2" fill="#faf6eb" />
          <circle cx="37.5" cy="28" r="1" fill="#111827" />
          <ellipse cx="35" cy="53" rx="7" ry="10" fill="#dc2626" opacity="0.88" />
          <path d="M25 69 L20 77 M33 70 L33 78 M39 69 L44 76" stroke="#15803d" stroke-width="2.6" stroke-linecap="round" />
          <path d="M23 39 Q33 44 43 39" fill="none" stroke="#faf6eb" stroke-width="1.8" />
        </svg>
      `;
    }
    const g = '#15803d';
    const r = '#dc2626';
    const b = '#1e3a8a';
    let stalks = '';
    if (rank === 2) {
      stalks = drawBambooStalk(32, 16, 25, g) + drawBambooStalk(32, 47, 25, g);
    } else if (rank === 3) {
      stalks = drawBambooStalk(32, 15, 25, g) + drawBambooStalk(20, 47, 25, g) + drawBambooStalk(44, 47, 25, g);
    } else if (rank === 4) {
      stalks = drawBambooStalk(21, 16, 25, g) + drawBambooStalk(43, 16, 25, g) + drawBambooStalk(21, 47, 25, g) + drawBambooStalk(43, 47, 25, g);
    } else if (rank === 5) {
      stalks =
        drawBambooStalk(16, 16, 24, g) +
        drawBambooStalk(48, 16, 24, g) +
        drawBambooStalk(32, 32, 24, r) +
        drawBambooStalk(16, 48, 24, g) +
        drawBambooStalk(48, 48, 24, g);
    } else if (rank === 6) {
      stalks = [18, 32, 46].map((x) => drawBambooStalk(x, 16, 25, g) + drawBambooStalk(x, 47, 25, g)).join('');
    } else if (rank === 7) {
      stalks =
        drawBambooStalk(32, 11, 20, r) +
        [17, 32, 47].map((x) => drawBambooStalk(x, 35, 19, g) + drawBambooStalk(x, 58, 19, g)).join('');
    } else if (rank === 8) {
      stalks =
        `<path d="M16 39 L26 20 M48 39 L38 20 M16 49 L26 68 M48 49 L38 68" stroke="${g}" stroke-width="5.8" stroke-linecap="round" />` +
        drawBambooStalk(16, 16, 24, g) +
        drawBambooStalk(48, 16, 24, g) +
        drawBambooStalk(16, 48, 24, g) +
        drawBambooStalk(48, 48, 24, g);
    } else if (rank === 9) {
      const ys = [12, 35, 58];
      const cols = [
        { x: 17, c: g },
        { x: 32, c: r },
        { x: 47, c: b }
      ];
      ys.forEach((y) => {
        cols.forEach((col) => {
          stalks += drawBambooStalk(col.x, y, 18.5, col.c);
        });
      });
    }
    return `<svg viewBox="0 0 64 88" class="tile-svg" aria-hidden="true">${stalks}</svg>`;
  }

  function renderManSvg(rank) {
    return `
      <svg viewBox="0 0 64 88" class="tile-svg" aria-hidden="true">
        <text x="32" y="37" text-anchor="middle" font-size="27" font-weight="800" fill="#1e293b" font-family="'Noto Serif TC', 'KaiTi', 'PMingLiU', serif">${CHINESE_NUMS[rank]}</text>
        <text x="32" y="72" text-anchor="middle" font-size="29" font-weight="800" fill="#c81e1e" font-family="'Noto Serif TC', 'KaiTi', 'PMingLiU', serif">萬</text>
      </svg>
    `;
  }

  function renderHonorSvg(meta) {
    if (meta.key === '7z') {
      // 白板
      return `
        <svg viewBox="0 0 64 88" class="tile-svg" aria-hidden="true">
          <rect x="13" y="15" width="38" height="58" rx="4" fill="none" stroke="#1e3a8a" stroke-width="4.2" />
          <rect x="18" y="20" width="28" height="48" rx="2" fill="none" stroke="#1e3a8a" stroke-width="1.3" stroke-dasharray="3 2" />
        </svg>
      `;
    }
    const color = meta.key === '5z' ? '#dc2626' : meta.key === '6z' ? '#15803d' : '#111827';
    return `
      <svg viewBox="0 0 64 88" class="tile-svg" aria-hidden="true">
        <text x="32" y="57" text-anchor="middle" font-size="38" font-weight="800" fill="${color}" font-family="'Noto Serif TC', 'KaiTi', 'PMingLiU', serif">${meta.char}</text>
      </svg>
    `;
  }

  function renderFlowerSvg(meta) {
    const numColors = { 1: '#dc2626', 2: '#1d4ed8', 3: '#15803d', 4: '#7e22ce' };
    const mainColor = meta.group === 'season' ? '#b91c1c' : '#0f766e';
    const numColor = numColors[meta.seat];
    return `
      <svg viewBox="0 0 64 88" class="tile-svg" aria-hidden="true">
        <text x="12" y="22" font-size="15" font-weight="800" fill="${numColor}" font-family="sans-serif">${meta.seat}</text>
        <circle cx="49" cy="18" r="5" fill="${mainColor}" opacity="0.22" />
        <circle cx="49" cy="18" r="2.2" fill="${mainColor}" />
        <text x="32" y="57" text-anchor="middle" font-size="33" font-weight="800" fill="${mainColor}" font-family="'Noto Serif TC', 'KaiTi', 'PMingLiU', serif">${meta.char}</text>
        <text x="32" y="77" text-anchor="middle" font-size="11" font-weight="700" fill="#64748b">${WINDS[meta.seat - 1].char}</text>
      </svg>
    `;
  }

  function renderTileFaceHtml(key) {
    const meta = TILE_META[key];
    if (!meta) return '';
    if (meta.suit === 'm') return renderManSvg(meta.rank);
    if (meta.suit === 'p') return renderPinSvg(meta.rank);
    if (meta.suit === 's') return renderSouSvg(meta.rank);
    if (meta.suit === 'z') return renderHonorSvg(meta);
    if (meta.suit === 'f') return renderFlowerSvg(meta);
    return '';
  }

  function getSortOrder(key) {
    return TILE_META[key] ? TILE_META[key].sortOrder : 999;
  }

  global.HKTiles = {
    WINDS,
    DRAGONS,
    FLOWERS,
    TILE_META,
    PLAYABLE_KEYS,
    createFullDeck,
    renderTileFaceHtml,
    getSortOrder
  };
})(window);
