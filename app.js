// Hong Kong Mahjong Trainer Main Application Controller

(function (global) {
  'use strict';

  const { WINDS, TILE_META, createFullDeck, renderTileFaceHtml, getSortOrder } = global.HKTiles;
  const {
    FALSE_HU_PENALTY,
    DEFAULT_RULES,
    getPointsForFan,
    shuffleArray,
    evaluateWinningHand,
    getWaitsFor13,
    analyzeNearTenpai,
    drawInitialHand,
    createNearWinDeck
  } = global.HKEngine;
  const { NOTES_SECTIONS } = global.HKNotesData;

  const STORAGE_KEY = 'hk_mahjong_trainer_v1';

  const state = {
    roundNumber: 1,
    roundWind: 1, // 1=東, 2=南, 3=西, 4=北
    seatWind: 1,  // 1=東, 2=南, 3=西, 4=北
    dealMode: 'random', // 'random' | 'nearWin'
    rules: Object.assign({}, DEFAULT_RULES),
    wall: [],
    hand: [],
    flowers: [],
    discards: [],
    newTileId: null,
    selectedIndex: null,
    dragIndex: null,
    claimedFan: 1,
    roundEnded: false,
    totalScore: 0,
    totalFan: 0,
    wins: 0,
    falseHus: 0,
    history: []
  };

  // DOM References
  const el = {
    windDisplay: document.getElementById('wind-display'),
    roundWallDisplay: document.getElementById('round-wall-display'),
    totalScoreDisplay: document.getElementById('total-score-display'),
    totalFanDisplay: document.getElementById('total-fan-display'),
    recordDisplay: document.getElementById('record-display'),
    roundWindChar: document.getElementById('round-wind-char'),
    seatWindChar: document.getElementById('seat-wind-char'),
    activeRulesSummary: document.getElementById('active-rules-summary'),
    flowerCountBadge: document.getElementById('flower-count-badge'),
    flowersList: document.getElementById('flowers-list'),
    missedWinBanner: document.getElementById('missed-win-banner'),
    missedWinTitle: document.getElementById('missed-win-title'),
    missedWinDesc: document.getElementById('missed-win-desc'),
    dismissMissedBtn: document.getElementById('dismiss-missed-btn'),
    flowerToast: document.getElementById('flower-toast'),
    discardCountBadge: document.getElementById('discard-count-badge'),
    discardRiver: document.getElementById('discard-river'),
    discardDropzone: document.getElementById('discard-dropzone'),
    playerHand: document.getElementById('player-hand'),
    sortHandBtn: document.getElementById('sort-hand-btn'),
    newHandBtn: document.getElementById('new-hand-btn'),
    discardSelectedBtn: document.getElementById('discard-selected-btn'),
    huBtn: document.getElementById('hu-btn'),
    modeRandomBtn: document.getElementById('mode-random-btn'),
    modeNearBtn: document.getElementById('mode-near-btn'),
    openNotesBtn: document.getElementById('open-notes-btn'),
    openHistoryBtn: document.getElementById('open-history-btn'),
    openSettingsBtn: document.getElementById('open-settings-btn'),
    // Claim modal
    claimModal: document.getElementById('claim-modal'),
    claimWindSummary: document.getElementById('claim-wind-summary'),
    claimFlowerSummary: document.getElementById('claim-flower-summary'),
    claimHandPreview: document.getElementById('claim-hand-preview'),
    claimFlowersPreview: document.getElementById('claim-flowers-preview'),
    fanMinusBtn: document.getElementById('fan-minus-btn'),
    fanPlusBtn: document.getElementById('fan-plus-btn'),
    claimedFanValue: document.getElementById('claimed-fan-value'),
    fanQuickGrid: document.getElementById('fan-quick-grid'),
    confirmHuBtn: document.getElementById('confirm-hu-btn'),
    // Result modal
    resultModal: document.getElementById('result-modal'),
    resultHeader: document.getElementById('result-header'),
    resultBadge: document.getElementById('result-badge'),
    resultModalTitle: document.getElementById('result-modal-title'),
    resultSummaryText: document.getElementById('result-summary-text'),
    resultClaimedFan: document.getElementById('result-claimed-fan'),
    resultActualFan: document.getElementById('result-actual-fan'),
    resultPointsDelta: document.getElementById('result-points-delta'),
    resultBreakdownSection: document.getElementById('result-breakdown-section'),
    resultBreakdownList: document.getElementById('result-breakdown-list'),
    resultHandSnapshot: document.getElementById('result-hand-snapshot'),
    resultFlowersSnapshot: document.getElementById('result-flowers-snapshot'),
    resultTenpaiHint: document.getElementById('result-tenpai-hint'),
    nextRoundBtn: document.getElementById('next-round-btn'),
    // Notes, History, Settings
    notesModal: document.getElementById('notes-modal'),
    notesTabHands: document.getElementById('notes-tab-hands'),
    historyModal: document.getElementById('history-modal'),
    historyList: document.getElementById('history-list'),
    settingsModal: document.getElementById('settings-modal'),
    settingRoundWind: document.getElementById('setting-round-wind'),
    settingSeatWind: document.getElementById('setting-seat-wind'),
    settingSevenPairs: document.getElementById('setting-seven-pairs'),
    settingMaxFan: document.getElementById('setting-max-fan'),
    saveSettingsBtn: document.getElementById('save-settings-btn'),
    resetStatsBtn: document.getElementById('reset-stats-btn')
  };

  let flowerToastTimer = null;

  function loadPersistedStats() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (typeof saved.totalScore === 'number') state.totalScore = saved.totalScore;
      if (typeof saved.totalFan === 'number') state.totalFan = saved.totalFan;
      if (typeof saved.wins === 'number') state.wins = saved.wins;
      if (typeof saved.falseHus === 'number') state.falseHus = saved.falseHus;
      if (Array.isArray(saved.history)) state.history = saved.history.slice(0, 40);
      if (saved.dealMode === 'random' || saved.dealMode === 'nearWin') state.dealMode = saved.dealMode;
      if (saved.rules) {
        state.rules = Object.assign({}, DEFAULT_RULES, {
          allowSevenPairs: Boolean(saved.rules.allowSevenPairs),
          maxFan: Number(saved.rules.maxFan) || DEFAULT_RULES.maxFan
        });
      }
    } catch (_) {
      // Ignore storage errors
    }
  }

  function savePersistedStats() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          totalScore: state.totalScore,
          totalFan: state.totalFan,
          wins: state.wins,
          falseHus: state.falseHus,
          history: state.history.slice(0, 40),
          dealMode: state.dealMode,
          rules: state.rules
        })
      );
    } catch (_) {
      // Ignore storage errors
    }
  }

  function pickRandom(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function getWindLabel(roundW, seatW) {
    return `${WINDS[roundW - 1].char}圈 · ${WINDS[seatW - 1].char}位`;
  }

  function showFlowerToast(msg) {
    el.flowerToast.textContent = msg;
    el.flowerToast.classList.remove('hidden');
    if (flowerToastTimer) clearTimeout(flowerToastTimer);
    flowerToastTimer = setTimeout(() => {
      el.flowerToast.classList.add('hidden');
    }, 3400);
  }

  function hideMissedBanner() {
    el.missedWinBanner.classList.add('hidden');
  }

  function dealNewRound() {
    const deck = state.dealMode === 'nearWin' ? createNearWinDeck() : shuffleArray(createFullDeck());
    const dealt = drawInitialHand(deck);
    state.hand = dealt.hand;
    state.flowers = dealt.flowers;
    state.wall = dealt.wall;
    state.discards = [];
    state.newTileId = null;
    state.selectedIndex = null;
    state.dragIndex = null;
    state.roundEnded = false;
    hideMissedBanner();

    if (state.flowers.length > 0) {
      const fNames = state.flowers.map((f) => TILE_META[f.key].char).join('、');
      showFlowerToast(`開局摸到花牌「${fNames}」，已置於花牌區並自動補花！`);
    }

    renderAll();
  }

  function advanceWind() {
    state.roundNumber++;
    if (state.seatWind < 4) {
      state.seatWind++;
    } else {
      state.seatWind = 1;
      state.roundWind = state.roundWind < 4 ? state.roundWind + 1 : 1;
    }
  }

  function createTileElement(tileObj, sizeClass) {
    const div = document.createElement('div');
    const meta = TILE_META[tileObj.key];
    div.className = `tile-card ${sizeClass || ''}`.trim();
    div.innerHTML = renderTileFaceHtml(tileObj.key);
    div.title = meta ? meta.label : tileObj.key;
    return div;
  }

  function renderHeaderAndWind() {
    el.windDisplay.textContent = getWindLabel(state.roundWind, state.seatWind);
    el.roundWallDisplay.textContent = `第 ${state.roundNumber} 局 · 餘 ${state.wall.length} 張`;
    el.totalScoreDisplay.textContent = `${state.totalScore} 分`;
    el.totalFanDisplay.textContent = `${state.totalFan} 番`;
    el.recordDisplay.textContent = `${state.wins} / ${state.falseHus}`;

    el.roundWindChar.textContent = WINDS[state.roundWind - 1].char;
    el.seatWindChar.textContent = WINDS[state.seatWind - 1].char;
    el.activeRulesSummary.textContent = `港式 ${state.rules.maxFan} 番制`;

    el.modeRandomBtn.classList.toggle('active', state.dealMode === 'random');
    el.modeNearBtn.classList.toggle('active', state.dealMode === 'nearWin');
  }

  function renderFlowers() {
    el.flowerCountBadge.textContent = `${state.flowers.length} / 8 隻`;
    el.flowersList.innerHTML = '';
    if (state.flowers.length === 0) {
      const hint = document.createElement('span');
      hint.className = 'empty-hint';
      hint.textContent = '暫無花牌';
      el.flowersList.appendChild(hint);
      return;
    }
    state.flowers.forEach((f) => {
      const tileEl = createTileElement(f, 'tile-sm');
      if (TILE_META[f.key].seat === state.seatWind) {
        tileEl.classList.add('tile-seat-match');
        tileEl.title = `${TILE_META[f.key].label}（正花）`;
      }
      el.flowersList.appendChild(tileEl);
    });
  }

  function renderDiscardRiver() {
    el.discardCountBadge.textContent = `${state.discards.length} 張`;
    el.discardRiver.innerHTML = '';
    if (state.discards.length === 0) {
      const hint = document.createElement('span');
      hint.className = 'empty-hint';
      hint.textContent = '尚未出牌';
      el.discardRiver.appendChild(hint);
      return;
    }
    state.discards.forEach((t) => {
      el.discardRiver.appendChild(createTileElement(t, 'tile-sm'));
    });
    el.discardRiver.scrollTop = el.discardRiver.scrollHeight;
  }

  function clearHandDragIndicators() {
    el.playerHand.querySelectorAll('.tile-card').forEach((node) => {
      node.classList.remove('drag-over-left', 'drag-over-right');
    });
  }

  function renderHand() {
    el.playerHand.innerHTML = '';
    state.hand.forEach((tileObj, idx) => {
      const tileEl = createTileElement(tileObj, '');
      tileEl.setAttribute('role', 'listitem');
      tileEl.draggable = !state.roundEnded;
      tileEl.dataset.index = String(idx);

      if (state.selectedIndex === idx) {
        tileEl.classList.add('selected');
      }
      if (state.newTileId === tileObj.id) {
        tileEl.classList.add('is-new');
        const badge = document.createElement('span');
        badge.className = 'new-badge';
        badge.textContent = '新摸';
        tileEl.appendChild(badge);
      }

      // Click to select / deselect
      tileEl.addEventListener('click', () => {
        if (state.roundEnded) return;
        state.selectedIndex = state.selectedIndex === idx ? null : idx;
        renderHand();
        updateActionButtons();
      });

      // Drag start
      tileEl.addEventListener('dragstart', (e) => {
        if (state.roundEnded) {
          e.preventDefault();
          return;
        }
        state.dragIndex = idx;
        state.selectedIndex = null;
        tileEl.classList.add('dragging');
        el.discardDropzone.classList.add('drag-active');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', String(idx));
        }
      });

      tileEl.addEventListener('dragend', () => {
        state.dragIndex = null;
        tileEl.classList.remove('dragging');
        el.discardDropzone.classList.remove('drag-active', 'drag-hover');
        clearHandDragIndicators();
      });

      // Drag over another hand tile to reorder
      tileEl.addEventListener('dragover', (e) => {
        if (state.dragIndex === null || state.dragIndex === idx) return;
        e.preventDefault();
        clearHandDragIndicators();
        const rect = tileEl.getBoundingClientRect();
        const isLeft = e.clientX < rect.left + rect.width / 2;
        tileEl.classList.add(isLeft ? 'drag-over-left' : 'drag-over-right');
      });

      tileEl.addEventListener('dragleave', () => {
        tileEl.classList.remove('drag-over-left', 'drag-over-right');
      });

      tileEl.addEventListener('drop', (e) => {
        e.preventDefault();
        clearHandDragIndicators();
        const fromIdx = state.dragIndex !== null ? state.dragIndex : parseInt(e.dataTransfer.getData('text/plain'), 10);
        if (Number.isNaN(fromIdx) || fromIdx === idx) return;

        const rect = tileEl.getBoundingClientRect();
        const isLeft = e.clientX < rect.left + rect.width / 2;
        let targetIdx = isLeft ? idx : idx + 1;
        if (fromIdx < targetIdx) targetIdx--;

        const [moved] = state.hand.splice(fromIdx, 1);
        state.hand.splice(targetIdx, 0, moved);
        state.dragIndex = null;
        renderHand();
        updateActionButtons();
      });

      el.playerHand.appendChild(tileEl);
    });
  }

  function updateActionButtons() {
    el.discardSelectedBtn.disabled = state.roundEnded || state.selectedIndex === null;
    el.huBtn.disabled = state.roundEnded;
  }

  function renderAll() {
    renderHeaderAndWind();
    renderFlowers();
    renderDiscardRiver();
    renderHand();
    updateActionButtons();
  }

  // --- Discard Logic (出牌 + 漏糊檢查 + 補花摸牌) ---
  function handleDiscard(index) {
    if (state.roundEnded || index < 0 || index >= state.hand.length) return;

    // 1. Check if player ALREADY had a winning hand before discarding
    const handKeysBefore = state.hand.map((t) => t.key);
    const flowerKeysBefore = state.flowers.map((f) => f.key);
    const preCheck = evaluateWinningHand(
      handKeysBefore,
      flowerKeysBefore,
      state.roundWind,
      state.seatWind,
      state.rules
    );

    if (preCheck.isWin) {
      const itemsStr = preCheck.items.map((it) => `${it.name}(${it.fan}番)`).join('、');
      el.missedWinTitle.textContent = pickRandom([
        `喂喂喂！剛才已經可以食「${preCheck.handType}（${preCheck.bestFan} 番）」啦，真係唔食？`,
        `走雞啦！一手 ${preCheck.bestFan} 番「${preCheck.handType}」就咁俾你打走咗！`,
        `唔係掛？${preCheck.bestFan} 番糊都睇唔到定係嫌細，決心要追大牌？`
      ]);
      el.missedWinDesc.textContent = `剛才手牌已成：${itemsStr}（共 ${preCheck.bestFan} 番）。好啦，當你志在千里追大牌，現已摸入新牌繼續！`;
      el.missedWinBanner.classList.remove('hidden');
    } else {
      hideMissedBanner();
    }

    // 2. Remove discarded tile -> discard river
    const [discarded] = state.hand.splice(index, 1);
    state.discards.push(discarded);
    state.selectedIndex = null;
    state.newTileId = null;

    // 3. Draw replacement tile (handling flowers / 補花)
    const drawnFlowers = [];
    let drawnPlayable = null;

    while (state.wall.length > 0) {
      const next = state.wall.shift();
      if (TILE_META[next.key].isFlower) {
        state.flowers.push(next);
        drawnFlowers.push(next);
      } else {
        drawnPlayable = next;
        break;
      }
    }

    if (drawnFlowers.length > 0) {
      const names = drawnFlowers.map((f) => TILE_META[f.key].char).join('、');
      if (state.flowers.length === 8) {
        showFlowerToast(`摸到花牌「${names}」！八仙過海齊晒八隻花啦，仲唔快啲按「糊」食 8 番？`);
      } else {
        showFlowerToast(`摸到花牌「${names}」，已自動置於花牌區並補花！`);
      }
    }

    if (drawnPlayable) {
      state.hand.push(drawnPlayable);
      state.newTileId = drawnPlayable.id;
      renderAll();
      return;
    }

    // Wall ran out before drawing a playable replacement!
    renderAll();
    handleWallExhausted();
  }

  function handleWallExhausted() {
    state.roundEnded = true;
    updateActionButtons();

    // Check if player has 8 flowers (花糊) even if wall emptied during 補花
    const handKeys = state.hand.map((t) => t.key);
    const flowerKeys = state.flowers.map((f) => f.key);

    let waits = [];
    if (handKeys.length === 13) {
      waits = getWaitsFor13(handKeys, flowerKeys, state.roundWind, state.seatWind, state.rules);
    } else if (handKeys.length === 14) {
      const near = analyzeNearTenpai(handKeys, flowerKeys, state.roundWind, state.seatWind, state.rules);
      if (near.length > 0) {
        waits = near[0].waits;
      }
    }

    recordRoundHistory({
      type: 'draw',
      label: '流局',
      claimedFan: '-',
      actualFan: '-',
      delta: 0
    });

    openResultModal({
      status: 'draw',
      badge: '流局',
      title: state.flowers.length === 8 ? '八仙過海都唔糊？摸乾牌山流局！' : '牌山摸乾晒啦（流局）',
      summary:
        state.flowers.length === 8
          ? '暈低！你明明已經集齊 8 隻花牌（八仙過海），竟然唔按「糊」一直摸到牌山乾晒！下次睇緊啲花牌區啦！'
          : waits.length > 0
            ? '就差臨門一腳！摸到成座牌山見底都等唔到你隻糊牌，睇嚟今日運氣去咗排隊買奶茶，本局流局收場！'
            : '摸勻成副牌山都未砌得掂一鋪糊，睇嚟要飲啖水冷靜下先，本局流局不計分。',
      claimedText: '-',
      actualText: '-',
      delta: 0,
      items: [],
      waits
    });
  }

  // --- Claim Hu Modal ---
  function openClaimModal() {
    if (state.roundEnded) return;
    el.claimWindSummary.textContent = getWindLabel(state.roundWind, state.seatWind);
    el.claimFlowerSummary.textContent =
      state.flowers.length === 0
        ? '花牌：無花'
        : `花牌（${state.flowers.length} 隻）：${state.flowers.map((f) => TILE_META[f.key].char).join(' ')}`;

    el.claimHandPreview.innerHTML = '';
    state.hand.forEach((t) => {
      el.claimHandPreview.appendChild(createTileElement(t, 'tile-sm'));
    });

    el.claimFlowersPreview.innerHTML = '';
    state.flowers.forEach((f) => {
      el.claimFlowersPreview.appendChild(createTileElement(f, 'tile-xs'));
    });

    setClaimedFan(Math.min(state.claimedFan, state.rules.maxFan));
    el.claimModal.classList.remove('hidden');
  }

  function setClaimedFan(val) {
    const clamped = Math.max(0, Math.min(state.rules.maxFan, val));
    state.claimedFan = clamped;
    el.claimedFanValue.textContent = String(clamped);
    el.fanQuickGrid.querySelectorAll('.fan-chip-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.fan) === clamped);
    });
  }

  function renderFanQuickGrid() {
    el.fanQuickGrid.innerHTML = '';
    for (let f = 0; f <= state.rules.maxFan; f++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'fan-chip-btn';
      btn.dataset.fan = String(f);
      btn.textContent = `${f} 番`;
      btn.addEventListener('click', () => setClaimedFan(f));
      el.fanQuickGrid.appendChild(btn);
    }
  }

  function confirmHuClaim() {
    el.claimModal.classList.add('hidden');
    state.roundEnded = true;
    updateActionButtons();

    const handKeys = state.hand.map((t) => t.key);
    const flowerKeys = state.flowers.map((f) => f.key);
    const evalRes = evaluateWinningHand(handKeys, flowerKeys, state.roundWind, state.seatWind, state.rules);
    const claimed = state.claimedFan;

    if (!evalRes.isWin) {
      // Case 1: Not a winning hand -> 詐糊（未成糊）
      const delta = -FALSE_HU_PENALTY;
      state.totalScore += delta;
      state.falseHus++;

      const nearOptions = analyzeNearTenpai(handKeys, flowerKeys, state.roundWind, state.seatWind, state.rules);
      recordRoundHistory({
        type: 'bad',
        label: '詐糊（未成糊）',
        claimedFan: `${claimed} 番`,
        actualFan: '未成糊',
        delta
      });

      const invalidTitle = pickRandom([
        '咪發夢啦，呢鋪邊度係糊呀！詐糊！',
        '眼花定手震？咁都叫食糊？標準詐糊！',
        '師兄你當自己玩緊第二隻 Game？未成糊呀！詐糊！',
        '嘩！無厘頭推牌食糊，全枱即刻拍枱：詐糊呀！'
      ]);
      const extraBoast =
        claimed >= 8
          ? `未成糊仲要夠膽死報 ${claimed} 番，勇氣可嘉但荷包流血！`
          : `明明未夠牌仲報 ${claimed} 番，乖乖地奉上 ${FALSE_HU_PENALTY} 分學費啦！`;
      const invalidSummary =
        nearOptions.length > 0
          ? `你差少少就叫到糊咋喎，點知心急推牌變咗送錢俾三家！${extraBoast}`
          : `四組面子加一對眼都未砌齊（亦唔係十三么或八仙過海花糊）就敢嗌糊？${extraBoast}`;

      openResultModal({
        status: 'invalid',
        badge: '詐糊',
        title: invalidTitle,
        summary: invalidSummary,
        claimedText: `${claimed} 番`,
        actualText: '未成糊',
        delta,
        items: [],
        nearTenpai: nearOptions
      });
      return;
    }

    const actual = evalRes.bestFan;

    if (actual < claimed) {
      // Case 2: Valid hand, but claimed MORE fan than actual -> 報大數（詐糊）
      const delta = -FALSE_HU_PENALTY;
      state.totalScore += delta;
      state.falseHus++;

      recordRoundHistory({
        type: 'bad',
        label: '報大數（詐糊）',
        claimedFan: `${claimed} 番`,
        actualFan: `${actual} 番`,
        delta
      });

      const overTitle = pickRandom([
        '報大數（詐糊）！當雀友唔識數番咩？',
        '太貪心啦！數多咗番數——報大數（詐糊）！',
        '計數機壞咗？報多咗番，報大數當詐糊！',
        '人要知足呀施主！報大數（詐糊），食唔落要吐返出嚟！'
      ]);
      const overDiff = claimed - actual;
      const overSummary = pickRandom([
        `牌係糊到「${evalRes.handType}」無錯，但你獅子開大口報 ${claimed} 番，實際最高得 ${actual} 番（作大咗 ${overDiff} 番）！港式規矩講到明：報大數等於詐糊，照扣 ${FALSE_HU_PENALTY} 分！`,
        `明明只有 ${actual} 番嘅「${evalRes.handType}」，你竟然敢報 ${claimed} 番？俾人捉到正啦，多報 ${overDiff} 番視同詐糊，請即賠 ${FALSE_HU_PENALTY} 分！`
      ]);

      openResultModal({
        status: 'over',
        badge: '報大數（詐糊）',
        title: overTitle,
        summary: overSummary,
        claimedText: `${claimed} 番`,
        actualText: `${actual} 番`,
        delta,
        items: evalRes.items,
        isCapped: evalRes.isCapped,
        rawFan: evalRes.rawFan
      });
      return;
    }

    // Case 3: Valid win (actual >= claimed) -> win claimed fan only, note actual fan!
    const delta = getPointsForFan(claimed);
    state.totalScore += delta;
    state.totalFan += claimed;
    state.wins++;

    if (actual === claimed) {
      recordRoundHistory({
        type: 'win',
        label: `食糊（${evalRes.handType}）`,
        claimedFan: `${claimed} 番`,
        actualFan: `${actual} 番`,
        delta
      });

      let winTitle = `食糊！番數完全正確（${actual} 番）`;
      let winSummary;
      if (actual >= 10) {
        winTitle = `神仙牌降臨！${actual} 番「${evalRes.handType}」準確食糊！`;
        winSummary = `嘩！成副「${evalRes.handType}」${actual} 番大牌都俾你計到一分不差，全枱呆晒，穩袋 ${delta} 分！`;
      } else if (actual === 0) {
        winTitle = `食糊！0 番雞糊（贏得 1 分蚊肉）`;
        winSummary = `雖然係 0 番雞糊得 1 分，但勝在你有自知之明唔亂報大數，安全食出好過詐糊！`;
      } else {
        winSummary = pickRandom([
          `算數精準過計數機！「${evalRes.handType}」實打實 ${actual} 番，一毫子都無計錯，袋穩 +${delta} 分！`,
          `好眼力！你嘅「${evalRes.handType}」實為 ${actual} 番，同你所報完全一致，全數贏得 ${delta} 分！`
        ]);
      }

      openResultModal({
        status: 'win',
        badge: '食糊成功',
        title: winTitle,
        summary: winSummary,
        claimedText: `${claimed} 番`,
        actualText: `${actual} 番`,
        delta,
        items: evalRes.items,
        isCapped: evalRes.isCapped,
        rawFan: evalRes.rawFan
      });
    } else {
      recordRoundHistory({
        type: 'under',
        label: `食糊・報細數（${evalRes.handType}）`,
        claimedFan: `${claimed} 番`,
        actualFan: `${actual} 番`,
        delta
      });

      const missedFan = actual - claimed;
      const missedPts = getPointsForFan(actual) - delta;
      const underTitle = pickRandom([
        `食糊（報細數）！益晒三家只贏 ${claimed} 番！`,
        `有錢唔賺？明明 ${actual} 番，做乜報細數報 ${claimed} 番！`,
        `謙虛過頭啦！少報 ${missedFan} 番，銀包好肉痛！`,
        `係咪計漏咗花或者風位？報細數只收得 ${claimed} 番！`
      ]);
      const underSummary = pickRandom([
        `恭喜食到「${evalRes.handType}」！不過你咁客氣只報 ${claimed} 番，所以只可以按你所報收 ${claimed} 番（+${delta} 分）；其實呢鋪值 ${actual} 番，白白蝕咗 ${missedFan} 番（少賺 ${missedPts} 分），快啲睇下下面漏計咗邊項！`,
        `哎呀！牌都食咗，做乜同自己銀包過唔去報少 ${missedFan} 番？照規矩你報 ${claimed} 番就只計 ${claimed} 番（+${delta} 分），本來可以袋 ${getPointsForFan(actual)} 分㗎！`
      ]);

      openResultModal({
        status: 'under',
        badge: '食糊（報細數）',
        title: underTitle,
        summary: underSummary,
        claimedText: `${claimed} 番`,
        actualText: `${actual} 番`,
        delta,
        items: evalRes.items,
        isCapped: evalRes.isCapped,
        rawFan: evalRes.rawFan
      });
    }
  }

  function openResultModal(info) {
    renderHeaderAndWind();
    savePersistedStats();

    el.resultHeader.className = `modal-header result-header ${info.status}`;
    el.resultBadge.textContent = info.badge;
    el.resultModalTitle.textContent = info.title;
    el.resultSummaryText.textContent = info.summary;
    el.resultClaimedFan.textContent = info.claimedText;
    el.resultActualFan.textContent = info.actualText;
    el.resultPointsDelta.textContent = info.delta > 0 ? `+${info.delta} 分` : `${info.delta} 分`;
    el.resultPointsDelta.style.color = info.delta > 0 ? '#059669' : info.delta < 0 ? '#dc2626' : '#334155';

    // Breakdown list
    el.resultBreakdownList.innerHTML = '';
    if (info.items && info.items.length > 0) {
      el.resultBreakdownSection.classList.remove('hidden');
      info.items.forEach((it) => {
        const li = document.createElement('li');
        li.innerHTML = `
          <div>
            <strong>${it.name}</strong>
            <span class="breakdown-desc">${it.desc}</span>
          </div>
          <span class="breakdown-fan">+${it.fan} 番</span>
        `;
        el.resultBreakdownList.appendChild(li);
      });
      if (info.isCapped) {
        const li = document.createElement('li');
        li.innerHTML = `
          <div>
            <strong>番數封頂調整</strong>
            <span class="breakdown-desc">原合計 ${info.rawFan} 番，按上限 ${state.rules.maxFan} 番封頂</span>
          </div>
          <span class="breakdown-fan">封頂 ${state.rules.maxFan} 番</span>
        `;
        el.resultBreakdownList.appendChild(li);
      }
    } else {
      el.resultBreakdownSection.classList.add('hidden');
    }

    // Snapshots
    el.resultHandSnapshot.innerHTML = '';
    state.hand.forEach((t) => el.resultHandSnapshot.appendChild(createTileElement(t, 'tile-xs')));
    el.resultFlowersSnapshot.innerHTML = '';
    state.flowers.forEach((f) => el.resultFlowersSnapshot.appendChild(createTileElement(f, 'tile-xs')));

    // Tenpai / Near-tenpai helper
    el.resultTenpaiHint.innerHTML = '';
    el.resultTenpaiHint.classList.add('hidden');
    if (info.nearTenpai && info.nearTenpai.length > 0) {
      const sample = info.nearTenpai.slice(0, 3);
      const lines = sample.map((opt) => {
        const waitLabels = opt.waits.map((w) => `${TILE_META[w.key].label}(${w.bestFan}番)`).join('、');
        return `• 若打出「<strong>${TILE_META[opt.discardKey].label}</strong>」，即可叫糊：${waitLabels}`;
      });
      el.resultTenpaiHint.innerHTML = `<strong>叫糊提示：</strong><br />${lines.join('<br />')}`;
      el.resultTenpaiHint.classList.remove('hidden');
    } else if (info.waits && info.waits.length > 0) {
      const waitLabels = info.waits.map((w) => `${TILE_META[w.key].label}(${w.bestFan}番)`).join('、');
      el.resultTenpaiHint.innerHTML = `<strong>本局聽牌：</strong>你當時已叫糊等待：${waitLabels}`;
      el.resultTenpaiHint.classList.remove('hidden');
    }

    el.resultModal.classList.remove('hidden');
  }

  function recordRoundHistory(entry) {
    state.history.unshift({
      round: state.roundNumber,
      wind: getWindLabel(state.roundWind, state.seatWind),
      type: entry.type,
      label: entry.label,
      claimedFan: entry.claimedFan,
      actualFan: entry.actualFan,
      delta: entry.delta
    });
    if (state.history.length > 40) state.history.length = 40;
  }

  function renderHistoryModal() {
    el.historyList.innerHTML = '';
    if (state.history.length === 0) {
      el.historyList.innerHTML = '<p class="empty-hint" style="color:#64748b;">暫無已完成的牌局紀錄。</p>';
      return;
    }
    state.history.forEach((h) => {
      const row = document.createElement('div');
      row.className = 'history-row';
      const deltaStr = h.delta > 0 ? `+${h.delta} 分` : `${h.delta} 分`;
      const deltaColor = h.delta > 0 ? '#059669' : h.delta < 0 ? '#dc2626' : '#475569';
      row.innerHTML = `
        <div>
          <strong>第 ${h.round} 局</strong>（${h.wind}）
          <span class="history-tag ${h.type}">${h.label}</span>
        </div>
        <div style="text-align:right;">
          <span>報 ${h.claimedFan} / 實 ${h.actualFan}</span>
          <strong style="margin-left:10px;color:${deltaColor};">${deltaStr}</strong>
        </div>
      `;
      el.historyList.appendChild(row);
    });
  }

  function renderNotesSheet() {
    el.notesTabHands.innerHTML = '';
    NOTES_SECTIONS.forEach((sec) => {
      const group = document.createElement('div');
      group.className = 'notes-group';
      group.innerHTML = `
        <div class="notes-group-header">
          <span>${sec.title}</span>
          <span class="notes-group-badge">${sec.badge}</span>
        </div>
      `;

      sec.items.forEach((item) => {
        const itemEl = document.createElement('div');
        itemEl.className = 'notes-item';
        itemEl.innerHTML = `
          <div class="notes-item-top">
            <span class="notes-item-name">${item.name}</span>
            <span class="notes-item-fan">${item.fan}</span>
          </div>
          <p class="notes-item-desc">${item.desc}</p>
        `;
        if (item.example && item.example.length > 0) {
          const exRow = document.createElement('div');
          exRow.className = 'notes-example-row';
          item.example.forEach((k) => {
            exRow.appendChild(createTileElement({ key: k }, 'tile-xs'));
          });
          itemEl.appendChild(exRow);
        }
        group.appendChild(itemEl);
      });

      el.notesTabHands.appendChild(group);
    });
  }

  function syncSettingsInputs() {
    el.settingRoundWind.value = String(state.roundWind);
    el.settingSeatWind.value = String(state.seatWind);
    el.settingSevenPairs.checked = Boolean(state.rules.allowSevenPairs);
    el.settingMaxFan.value = String(state.rules.maxFan);
  }

  function bindEvents() {
    // Discard dropzone
    el.discardDropzone.addEventListener('dragover', (e) => {
      if (state.roundEnded) return;
      e.preventDefault();
      el.discardDropzone.classList.add('drag-hover');
    });

    el.discardDropzone.addEventListener('dragleave', () => {
      el.discardDropzone.classList.remove('drag-hover');
    });

    el.discardDropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      el.discardDropzone.classList.remove('drag-active', 'drag-hover');
      if (state.roundEnded) return;
      const fromIdx = state.dragIndex !== null ? state.dragIndex : parseInt(e.dataTransfer.getData('text/plain'), 10);
      state.dragIndex = null;
      if (!Number.isNaN(fromIdx)) {
        handleDiscard(fromIdx);
      }
    });

    // Allow dropping a hand tile onto empty space in the hand rack to move it to the end
    el.playerHand.addEventListener('dragover', (e) => {
      if (state.roundEnded || state.dragIndex === null) return;
      if (e.target === el.playerHand) {
        e.preventDefault();
      }
    });

    el.playerHand.addEventListener('drop', (e) => {
      if (state.roundEnded || e.target !== el.playerHand) return;
      e.preventDefault();
      clearHandDragIndicators();
      const fromIdx = state.dragIndex !== null ? state.dragIndex : parseInt(e.dataTransfer.getData('text/plain'), 10);
      if (Number.isNaN(fromIdx) || fromIdx < 0 || fromIdx >= state.hand.length) return;
      const [moved] = state.hand.splice(fromIdx, 1);
      state.hand.push(moved);
      state.dragIndex = null;
      renderHand();
      updateActionButtons();
    });

    // Buttons
    el.sortHandBtn.addEventListener('click', () => {
      if (state.roundEnded) return;
      state.hand.sort((a, b) => getSortOrder(a.key) - getSortOrder(b.key));
      state.selectedIndex = null;
      renderHand();
      updateActionButtons();
    });

    el.newHandBtn.addEventListener('click', () => {
      dealNewRound();
    });

    el.discardSelectedBtn.addEventListener('click', () => {
      if (state.selectedIndex !== null) {
        handleDiscard(state.selectedIndex);
      }
    });

    el.huBtn.addEventListener('click', openClaimModal);
    el.dismissMissedBtn.addEventListener('click', hideMissedBanner);

    // Mode toggle
    [el.modeRandomBtn, el.modeNearBtn].forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.dataset.mode;
        if (state.dealMode === nextMode) return;
        state.dealMode = nextMode;
        savePersistedStats();
        dealNewRound();
      });
    });

    // Claim modal controls
    el.fanMinusBtn.addEventListener('click', () => setClaimedFan(state.claimedFan - 1));
    el.fanPlusBtn.addEventListener('click', () => setClaimedFan(state.claimedFan + 1));
    el.confirmHuBtn.addEventListener('click', confirmHuClaim);

    // Next round from result modal
    el.nextRoundBtn.addEventListener('click', () => {
      el.resultModal.classList.add('hidden');
      advanceWind();
      dealNewRound();
    });

    // Open Notes, History, Settings
    el.openNotesBtn.addEventListener('click', () => el.notesModal.classList.remove('hidden'));
    el.openHistoryBtn.addEventListener('click', () => {
      renderHistoryModal();
      el.historyModal.classList.remove('hidden');
    });
    el.openSettingsBtn.addEventListener('click', () => {
      syncSettingsInputs();
      el.settingsModal.classList.remove('hidden');
    });

    // Save settings
    el.saveSettingsBtn.addEventListener('click', () => {
      state.roundWind = Number(el.settingRoundWind.value);
      state.seatWind = Number(el.settingSeatWind.value);
      state.rules.allowSevenPairs = el.settingSevenPairs.checked;
      state.rules.maxFan = Number(el.settingMaxFan.value);
      renderFanQuickGrid();
      savePersistedStats();
      renderAll();
      el.settingsModal.classList.add('hidden');
    });

    el.resetStatsBtn.addEventListener('click', () => {
      state.totalScore = 0;
      state.totalFan = 0;
      state.wins = 0;
      state.falseHus = 0;
      state.history = [];
      state.roundNumber = 1;
      state.roundWind = 1;
      state.seatWind = 1;
      savePersistedStats();
      syncSettingsInputs();
      renderAll();
    });

    // Notes tabs
    document.querySelectorAll('.notes-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.notes-tab').forEach((t) => t.classList.remove('active'));
        document.querySelectorAll('.notes-panel').forEach((p) => p.classList.remove('active'));
        tab.classList.add('active');
        const targetId = `notes-tab-${tab.dataset.notesTab}`;
        document.getElementById(targetId).classList.add('active');
      });
    });

    // Generic modal close buttons & backdrop click
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById(btn.dataset.closeModal).classList.add('hidden');
      });
    });

    [el.claimModal, el.notesModal, el.historyModal, el.settingsModal].forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.classList.add('hidden');
      });
    });
  }

  function init() {
    loadPersistedStats();
    renderNotesSheet();
    renderFanQuickGrid();
    bindEvents();
    dealNewRound();
  }

  init();
})(window);
