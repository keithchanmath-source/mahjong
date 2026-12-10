// Hong Kong Mahjong (香港麻雀) Winning Hand Solver & Fan Calculator

(function (global) {
  'use strict';

  const { TILE_META, PLAYABLE_KEYS, WINDS, createFullDeck } = global.HKTiles;

  const FAN_TO_POINTS = {
    0: 1,
    1: 2,
    2: 4,
    3: 8,
    4: 16,
    5: 24,
    6: 32,
    7: 48,
    8: 64,
    9: 96,
    10: 128,
    11: 192,
    12: 256,
    13: 384
  };

  const FALSE_HU_PENALTY = 64; // 8番滿糊標準罰分

  const DEFAULT_RULES = {
    allowSevenPairs: false,
    maxFan: 13
  };

  function getPointsForFan(fan) {
    const f = Math.max(0, Math.min(13, fan));
    return FAN_TO_POINTS[f] ?? 384;
  }

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  // Convert 14 keys to 34-length frequency array
  function keysToCounts(handKeys) {
    const counts = new Array(34).fill(0);
    for (const key of handKeys) {
      const meta = TILE_META[key];
      if (!meta || meta.isFlower) return null;
      counts[meta.sortOrder]++;
    }
    return counts;
  }

  function indexToKey(idx) {
    return PLAYABLE_KEYS[idx];
  }

  // Enumerate all unique (pairIdx, melds[4]) decompositions
  // Each meld is { type: 'tri' | 'seq', idx: startIdx }
  function findAllStandardDecompositions(counts) {
    const results = [];
    const seenKeys = new Set();

    function extractMelds(c, melds) {
      let first = -1;
      for (let i = 0; i < 34; i++) {
        if (c[i] > 0) {
          first = i;
          break;
        }
      }
      if (first === -1) {
        const sorted = melds
          .slice()
          .sort((a, b) => (a.type !== b.type ? a.type.localeCompare(b.type) : a.idx - b.idx));
        const sig = sorted.map((m) => `${m.type}:${m.idx}`).join('|');
        return [[sig, sorted]];
      }

      const branches = [];

      // Try Triplet (刻子)
      if (c[first] >= 3) {
        c[first] -= 3;
        melds.push({ type: 'tri', idx: first });
        branches.push(...extractMelds(c, melds));
        melds.pop();
        c[first] += 3;
      }

      // Try Sequence (順子) — only for suit tiles (idx < 27) and rank <= 7
      if (first < 27 && first % 9 <= 6 && c[first + 1] > 0 && c[first + 2] > 0) {
        c[first]--;
        c[first + 1]--;
        c[first + 2]--;
        melds.push({ type: 'seq', idx: first });
        branches.push(...extractMelds(c, melds));
        melds.pop();
        c[first]++;
        c[first + 1]++;
        c[first + 2]++;
      }

      return branches;
    }

    for (let pairIdx = 0; pairIdx < 34; pairIdx++) {
      if (counts[pairIdx] >= 2) {
        counts[pairIdx] -= 2;
        const meldResults = extractMelds(counts, []);
        for (const entry of meldResults) {
          const [sig, sortedMelds] = entry;
          const fullSig = `${pairIdx}=${sig}`;
          if (!seenKeys.has(fullSig)) {
            seenKeys.add(fullSig);
            results.push({ pairIdx, melds: sortedMelds });
          }
        }
        counts[pairIdx] += 2;
      }
    }

    return results;
  }

  function isThirteenOrphans(counts) {
    const required = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
    let total = 0;
    for (const idx of required) {
      if (counts[idx] < 1) return false;
      total += counts[idx];
    }
    return total === 14;
  }

  function isNineGates(counts) {
    for (let s = 0; s < 3; s++) {
      const base = s * 9;
      let suitSum = 0;
      for (let r = 0; r < 9; r++) {
        suitSum += counts[base + r];
      }
      if (suitSum !== 14) continue;
      if (counts[base] < 3 || counts[base + 8] < 3) continue;
      let ok = true;
      for (let r = 1; r <= 7; r++) {
        if (counts[base + r] < 1) {
          ok = false;
          break;
        }
      }
      if (ok) return true;
    }
    return false;
  }

  function isSevenPairs(counts) {
    let pairs = 0;
    for (let i = 0; i < 34; i++) {
      if (counts[i] % 2 !== 0) return false;
      pairs += counts[i] / 2;
    }
    return pairs === 7;
  }

  function evaluateFlowerItems(flowerKeys, seatWind) {
    const items = [];
    const set = new Set(flowerKeys);
    if (set.size === 0) {
      items.push({ name: '無花', fan: 1, desc: '全手牌沒有任何花牌' });
      return items;
    }

    const seasonKeys = ['f1', 'f2', 'f3', 'f4'];
    const plantKeys = ['f5', 'f6', 'f7', 'f8'];

    const hasAllSeasons = seasonKeys.every((k) => set.has(k));
    const hasAllPlants = plantKeys.every((k) => set.has(k));

    if (hasAllSeasons) {
      items.push({ name: '一台花（春夏秋冬）', fan: 2, desc: '集齊春夏秋冬四張花牌（已計入該組正花）' });
    } else {
      const seatSeasonKey = `f${seatWind}`;
      if (set.has(seatSeasonKey)) {
        const fMeta = TILE_META[seatSeasonKey];
        items.push({
          name: `正花（${fMeta.char}）`,
          fan: 1,
          desc: `${WINDS[seatWind - 1].char}位對應 ${fMeta.char} (${seatWind})`
        });
      }
    }

    if (hasAllPlants) {
      items.push({ name: '一台花（梅蘭菊竹）', fan: 2, desc: '集齊梅蘭菊竹四張花牌（已計入該組正花）' });
    } else {
      const seatPlantKey = `f${seatWind + 4}`;
      if (set.has(seatPlantKey)) {
        const fMeta = TILE_META[seatPlantKey];
        items.push({
          name: `正花（${fMeta.char}）`,
          fan: 1,
          desc: `${WINDS[seatWind - 1].char}位對應 ${fMeta.char} (${seatWind})`
        });
      }
    }

    return items;
  }

  function getHandTileIndicesFromDecomp(decomp) {
    const idxs = [decomp.pairIdx, decomp.pairIdx];
    for (const m of decomp.melds) {
      if (m.type === 'tri') {
        idxs.push(m.idx, m.idx, m.idx);
      } else {
        idxs.push(m.idx, m.idx + 1, m.idx + 2);
      }
    }
    return idxs;
  }

  function evaluateDecomposition(decomp, flowerKeys, roundWind, seatWind, rules) {
    const { pairIdx, melds } = decomp;
    const allIdxs = getHandTileIndicesFromDecomp(decomp);
    const items = [];

    const windTriplets = melds.filter((m) => m.type === 'tri' && m.idx >= 27 && m.idx <= 30).length;
    const windPair = pairIdx >= 27 && pairIdx <= 30;
    const dragonTriplets = melds.filter((m) => m.type === 'tri' && m.idx >= 31 && m.idx <= 33).length;
    const dragonPair = pairIdx >= 31 && pairIdx <= 33;

    // Limit Hands (例牌)
    if (windTriplets === 4) {
      return {
        handType: '大四喜',
        rawFan: 13,
        bestFan: Math.min(13, rules.maxFan),
        isCapped: 13 > rules.maxFan,
        items: [{ name: '大四喜（例牌）', fan: 13, desc: '齊集東南西北四組刻子，獨立計為最高例牌' }]
      };
    }

    const allHonor = allIdxs.every((i) => i >= 27);
    if (allHonor) {
      return {
        handType: '字一色',
        rawFan: 10,
        bestFan: Math.min(10, rules.maxFan),
        isCapped: 10 > rules.maxFan,
        items: [{ name: '字一色（例牌）', fan: 10, desc: '全副牌由風牌及三元牌組成' }]
      };
    }

    const terminalSet = new Set([0, 8, 9, 17, 18, 26]);
    const allTerminal = allIdxs.every((i) => terminalSet.has(i));
    if (allTerminal) {
      return {
        handType: '清么九',
        rawFan: 10,
        bestFan: Math.min(10, rules.maxFan),
        isCapped: 10 > rules.maxFan,
        items: [{ name: '清么九（例牌）', fan: 10, desc: '全副牌只由一、九數字牌組成' }]
      };
    }

    // Standard accumulation
    const allSeq = melds.every((m) => m.type === 'seq');
    const allTri = melds.every((m) => m.type === 'tri');

    if (allSeq) {
      items.push({ name: '平糊', fan: 1, desc: '四組順子加一對眼' });
    }

    if (allTri) {
      items.push({ name: '對對糊', fan: 3, desc: '四組刻子加一對眼' });
    }

    // Suit check
    const suits = new Set();
    let hasHonor = false;
    for (const idx of allIdxs) {
      if (idx < 9) suits.add('m');
      else if (idx < 18) suits.add('p');
      else if (idx < 27) suits.add('s');
      else hasHonor = true;
    }

    if (suits.size === 1 && !hasHonor) {
      items.push({ name: '清一色', fan: 7, desc: '全副牌只屬同一花色，沒有字牌' });
    } else if (suits.size === 1 && hasHonor) {
      items.push({ name: '混一色', fan: 3, desc: '全副牌由單一數字花色及字牌組成' });
    }

    // 花么九 (混老頭): all tiles are terminals or honors, and both exist
    const allTermOrHonor = allIdxs.every((i) => i >= 27 || terminalSet.has(i));
    if (allTermOrHonor && !allHonor && !allTerminal) {
      items.push({ name: '花么九', fan: 1, desc: '全副牌只由么九牌及字牌組成（混老頭加計）' });
    }

    // Dragons (三元牌)
    if (dragonTriplets === 3) {
      items.push({ name: '大三元', fan: 8, desc: '齊集紅中、發財、白板三組刻子' });
    } else if (dragonTriplets === 2 && dragonPair) {
      items.push({ name: '小三元', fan: 5, desc: '三元牌兩組刻子加一對眼（已計入兩組三元刻）' });
    } else {
      for (const m of melds) {
        if (m.type === 'tri' && m.idx >= 31 && m.idx <= 33) {
          const name = TILE_META[indexToKey(m.idx)].label;
          items.push({ name: `${name}刻子`, fan: 1, desc: '三元牌刻子' });
        }
      }
    }

    // Winds (風牌)
    if (windTriplets === 3 && windPair) {
      items.push({ name: '小四喜', fan: 6, desc: '風牌三組刻子加一對眼（已計入風牌番數）' });
    } else {
      const roundIdx = 26 + roundWind;
      const seatIdx = 26 + seatWind;
      for (const m of melds) {
        if (m.type === 'tri' && m.idx === roundIdx) {
          items.push({ name: `圈風刻（${WINDS[roundWind - 1].char}）`, fan: 1, desc: '符合當前圈風之風牌刻子' });
        }
        if (m.type === 'tri' && m.idx === seatIdx) {
          items.push({ name: `門風刻（${WINDS[seatWind - 1].char}）`, fan: 1, desc: '符合當前坐位之門風刻子' });
        }
      }
    }

    // Flowers
    items.push(...evaluateFlowerItems(flowerKeys, seatWind));

    const rawFan = items.reduce((sum, it) => sum + it.fan, 0);
    const bestFan = Math.min(rawFan, rules.maxFan);

    // Choose representative label
    const priorityNames = ['大三元', '小四喜', '清一色', '小三元', '混一色', '對對糊', '平糊'];
    const mainLabel = priorityNames.find((p) => items.some((it) => it.name === p)) || '雞糊（成糊）';

    return {
      handType: mainLabel,
      rawFan,
      bestFan,
      isCapped: rawFan > rules.maxFan,
      items
    };
  }

  function evaluateWinningHand(handKeys, flowerKeys, roundWind, seatWind, customRules) {
    const rules = Object.assign({}, DEFAULT_RULES, customRules || {});
    const candidates = [];

    // 1. 花糊 (八仙過海 - 8 flowers)
    if (flowerKeys && flowerKeys.length === 8) {
      const raw = 8;
      candidates.push({
        handType: '花糊（八仙過海）',
        rawFan: raw,
        bestFan: Math.min(raw, rules.maxFan),
        isCapped: raw > rules.maxFan,
        items: [{ name: '花糊（八仙過海）', fan: 8, desc: '集齊春夏秋冬梅蘭菊竹共八隻花牌，直接成糊' }]
      });
    }

    if (handKeys && handKeys.length === 14) {
      const counts = keysToCounts(handKeys);
      if (counts) {
        // 2. 十三么
        if (isThirteenOrphans(counts)) {
          const raw = 13;
          candidates.push({
            handType: '十三么',
            rawFan: raw,
            bestFan: Math.min(raw, rules.maxFan),
            isCapped: raw > rules.maxFan,
            items: [{ name: '十三么（例牌）', fan: 13, desc: '十三張不同么九及字牌，另加其中一張作眼' }]
          });
        }

        // 3. 九蓮寶燈
        if (isNineGates(counts)) {
          const raw = 10;
          candidates.push({
            handType: '九蓮寶燈',
            rawFan: raw,
            bestFan: Math.min(raw, rules.maxFan),
            isCapped: raw > rules.maxFan,
            items: [{ name: '九蓮寶燈（例牌）', fan: 10, desc: '同一花色 1112345678999 加任一同花色牌' }]
          });
        }

        // 4. Optional 嚦咕嚦咕 (七對子)
        if (rules.allowSevenPairs && isSevenPairs(counts)) {
          const items = [{ name: '嚦咕嚦咕（七對子）', fan: 4, desc: '七對不同或成雙的對子' }];
          items.push(...evaluateFlowerItems(flowerKeys || [], seatWind));
          const raw = items.reduce((s, x) => s + x.fan, 0);
          candidates.push({
            handType: '嚦咕嚦咕',
            rawFan: raw,
            bestFan: Math.min(raw, rules.maxFan),
            isCapped: raw > rules.maxFan,
            items
          });
        }

        // 5. Standard 4 melds + 1 pair
        const decomps = findAllStandardDecompositions(counts.slice());
        for (const decomp of decomps) {
          candidates.push(evaluateDecomposition(decomp, flowerKeys || [], roundWind, seatWind, rules));
        }
      }
    }

    if (candidates.length === 0) {
      return {
        isWin: false,
        bestFan: 0,
        rawFan: 0,
        handType: '未成糊',
        items: [],
        isCapped: false
      };
    }

    candidates.sort((a, b) => b.bestFan - a.bestFan || b.rawFan - a.rawFan);
    const winner = candidates[0];
    return Object.assign({ isWin: true }, winner);
  }

  // Check what tiles a 13-tile hand is waiting on (聽牌 / 叫糊)
  function getWaitsFor13(hand13Keys, flowerKeys, roundWind, seatWind, rules) {
    const counts = keysToCounts(hand13Keys);
    if (!counts) return [];
    const waits = [];
    for (let i = 0; i < 34; i++) {
      if (counts[i] >= 4) continue; // Cannot have 5th copy
      const testHand = hand13Keys.concat(PLAYABLE_KEYS[i]);
      const res = evaluateWinningHand(testHand, flowerKeys || [], roundWind, seatWind, rules);
      if (res.isWin) {
        waits.push({
          key: PLAYABLE_KEYS[i],
          bestFan: res.bestFan,
          handType: res.handType
        });
      }
    }
    return waits;
  }

  // For a 14-tile non-winning hand, find which single discards lead to Tenpai (叫糊)
  function analyzeNearTenpai(hand14Keys, flowerKeys, roundWind, seatWind, rules) {
    const seenDiscard = new Set();
    const options = [];
    for (let i = 0; i < hand14Keys.length; i++) {
      const discardKey = hand14Keys[i];
      if (seenDiscard.has(discardKey)) continue;
      seenDiscard.add(discardKey);
      const hand13 = hand14Keys.slice(0, i).concat(hand14Keys.slice(i + 1));
      const waits = getWaitsFor13(hand13, flowerKeys, roundWind, seatWind, rules);
      if (waits.length > 0) {
        options.push({ discardKey, waits });
      }
    }
    return options;
  }

  // Draw tiles from wall until 14 non-flower tiles (or wall empty)
  function drawInitialHand(deck) {
    const wall = deck.slice();
    const hand = [];
    const flowers = [];
    while (hand.length < 14 && wall.length > 0) {
      const tile = wall.shift();
      if (TILE_META[tile.key].isFlower) {
        flowers.push(tile);
      } else {
        hand.push(tile);
      }
    }
    return { hand, flowers, wall };
  }

  // Build a realistic near-win (1-shanten or tenpai) 14-tile hand from a genuine 144-tile deck
  function createNearWinDeck() {
    const fullDeck = createFullDeck();
    const availableByKey = {};
    for (const t of fullDeck) {
      if (!availableByKey[t.key]) availableByKey[t.key] = [];
      availableByKey[t.key].push(t);
    }

    function takeKey(key) {
      const pool = availableByKey[key];
      if (pool && pool.length > 0) return pool.pop();
      return null;
    }

    const picked = [];
    const patterns = ['standard', 'halfFlush', 'allTriplets', 'thirteenOrphans', 'flowersNearWin'];
    const chosen = patterns[Math.floor(Math.random() * patterns.length)];

    function addMeld(suit, forceTriplet) {
      if (forceTriplet || Math.random() < 0.35) {
        const r = 1 + Math.floor(Math.random() * 9);
        const k = `${r}${suit}`;
        if ((availableByKey[k] || []).length >= 3) {
          picked.push(takeKey(k), takeKey(k), takeKey(k));
          return true;
        }
      }
      const r = 1 + Math.floor(Math.random() * 7);
      const k1 = `${r}${suit}`;
      const k2 = `${r + 1}${suit}`;
      const k3 = `${r + 2}${suit}`;
      if ((availableByKey[k1] || []).length >= 1 && (availableByKey[k2] || []).length >= 1 && (availableByKey[k3] || []).length >= 1) {
        picked.push(takeKey(k1), takeKey(k2), takeKey(k3));
        return true;
      }
      return false;
    }

    if (chosen === 'thirteenOrphans') {
      const orphans = ['1m', '9m', '1p', '9p', '1s', '9s', '1z', '2z', '3z', '4z', '5z', '6z', '7z'];
      const shuffled = shuffleArray(orphans);
      // Give 11 or 12 of the 13 orphans + 2-3 noise tiles
      const keepCount = 11 + Math.floor(Math.random() * 2);
      for (let i = 0; i < keepCount; i++) {
        picked.push(takeKey(shuffled[i]));
      }
      const dupKey = shuffled[Math.floor(Math.random() * keepCount)];
      if (picked.length < 14) picked.push(takeKey(dupKey));
    } else if (chosen === 'halfFlush') {
      const suit = ['m', 'p', 's'][Math.floor(Math.random() * 3)];
      for (let m = 0; m < 3; m++) addMeld(suit, false);
      const honor = ['1z', '2z', '3z', '4z', '5z', '6z', '7z'][Math.floor(Math.random() * 7)];
      if ((availableByKey[honor] || []).length >= 3) {
        picked.push(takeKey(honor), takeKey(honor));
      }
    } else if (chosen === 'allTriplets') {
      const suits = ['m', 'p', 's', 'z'];
      let added = 0;
      let tries = 0;
      while (added < 3 && tries < 20) {
        tries++;
        const s = suits[Math.floor(Math.random() * suits.length)];
        if (s === 'z') {
          const h = `${1 + Math.floor(Math.random() * 7)}z`;
          if ((availableByKey[h] || []).length >= 3) {
            picked.push(takeKey(h), takeKey(h), takeKey(h));
            added++;
          }
        } else if (addMeld(s, true)) {
          added++;
        }
      }
    } else {
      const suits = ['m', 'p', 's'];
      for (let m = 0; m < 3; m++) {
        addMeld(suits[Math.floor(Math.random() * suits.length)], false);
      }
      // Add a pair
      const pairSuit = suits[Math.floor(Math.random() * suits.length)];
      const pairRank = 1 + Math.floor(Math.random() * 9);
      const pk = `${pairRank}${pairSuit}`;
      if ((availableByKey[pk] || []).length >= 2) {
        picked.push(takeKey(pk), takeKey(pk));
      }
    }

    // Collect remaining playable tiles + flowers
    const remainingPlayable = [];
    const remainingFlowers = [];
    for (const key of Object.keys(availableByKey)) {
      for (const t of availableByKey[key]) {
        if (TILE_META[t.key].isFlower) remainingFlowers.push(t);
        else remainingPlayable.push(t);
      }
    }

    const shuffledPlayable = shuffleArray(remainingPlayable);
    while (picked.length < 14 && shuffledPlayable.length > 0) {
      picked.push(shuffledPlayable.pop());
    }

    // Optionally front-load 1-2 flowers into the opening hand for flower practice
    const openingFlowers = [];
    const shuffledFlowers = shuffleArray(remainingFlowers);
    const flowerDrop = chosen === 'flowersNearWin' ? 4 : Math.floor(Math.random() * 3);
    for (let i = 0; i < flowerDrop && shuffledFlowers.length > 0; i++) {
      openingFlowers.push(shuffledFlowers.pop());
    }

    const restWall = shuffleArray(shuffledPlayable.concat(shuffledFlowers));
    return shuffleArray(picked.concat(openingFlowers)).concat(restWall);
  }

  global.HKEngine = {
    FAN_TO_POINTS,
    FALSE_HU_PENALTY,
    DEFAULT_RULES,
    getPointsForFan,
    shuffleArray,
    evaluateWinningHand,
    getWaitsFor13,
    analyzeNearTenpai,
    drawInitialHand,
    createNearWinDeck
  };
})(window);
