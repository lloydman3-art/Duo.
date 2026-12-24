/* ==========================================================================
   DUO. — Jeu 19 : DUO PARTY (Mario Party à 2 — Local & En ligne)
   Plateau 20 cases, Étoiles, 5 Objets, Boutique, Événements & 6 Mini-jeux
   ========================================================================== */
(function () {
  function initDuoPartyGame() {
    const main = document.getElementById('main-view');
    const RULES = "Avance sur le plateau pour acheter des ⭐ Étoiles avant ton partenaire ! Utilise des objets avant de lancer le dé, gagne des 🪙 pièces sur les cases et affronte l'autre dans un mini-jeu à chaque fin de tour. À la fin, 2 Étoiles Bonus sont attribuées !";

    // 20 cases autour du périmètre 6×6 (coordonnées CSS grid 1-indexées)
    const BOARD_SIZE = 20;
    const SPACE_COORDS = [
      [1,1],[1,2],[1,3],[1,4],[1,5],[1,6],
      [2,6],[3,6],[4,6],[5,6],
      [6,6],[6,5],[6,4],[6,3],[6,2],[6,1],
      [5,1],[4,1],[3,1],[2,1]
    ];
    const SPACES = [
      'start',  'blue',   'chance', 'blue',   'red',    'shop',
      'blue',   'chance', 'duel',   'blue',
      'chance', 'blue',   'red',    'chaos',  'blue',   'shop',
      'chance', 'blue',   'duel',   'red'
    ];
    const SPACE_META = {
      start:  { icon: '🏁', lbl: '+5' },
      blue:   { icon: '+3', lbl: '🪙' },
      red:    { icon: '-3', lbl: '🪙' },
      chance: { icon: '?',  lbl: 'HASARD' },
      shop:   { icon: '🛍️', lbl: 'SHOP' },
      duel:   { icon: '⚔️', lbl: 'DUEL' },
      chaos:  { icon: '😈', lbl: 'CHAOS' }
    };

    const ITEMS = {
      champi: { id: 'champi', icon: '🍄', name: 'Champi +3', price: 4, desc: 'Ajoute +3 à ton dé ce tour.' },
      double: { id: 'double', icon: '🎲', name: 'Double Dé', price: 6, desc: 'Lance 2 dés (2 à 12) ce tour.' },
      aimant: { id: 'aimant', icon: '🧲', name: 'Aimant', price: 5, desc: 'Vole 5 🪙 à ton partenaire.' },
      tuyau:  { id: 'tuyau',  icon: '🚀', name: 'Tuyau Étoile', price: 7, desc: "Téléporte 1 case avant l'Étoile." },
      boo:    { id: 'boo',    icon: '👻', name: 'Boo Voleur', price: 14, desc: 'Vole 1 ⭐ (ou 8 🪙 si 0 ⭐).' }
    };
    const ITEM_IDS = Object.keys(ITEMS);

    const MG_LIST = [
      { id: 'reflex', name: 'Réflexe Éclair', icon: '⚡', desc: 'Tape dès que ça devient VERT !' },
      { id: 'math',   name: 'Calcul Express', icon: '🧠', desc: 'Trouve le bon résultat le plus vite !' },
      { id: 'chrono', name: 'Pile la Cible',  icon: '⏱️', desc: 'Arrête le chrono caché pile sur la cible !' },
      { id: 'rps',    name: 'Pierre-Feuille-Ciseaux', icon: '✊', desc: 'Premier à 2 manches gagnantes !' },
      { id: 'sprint', name: 'Tap-Tap Sprint', icon: '🎯', desc: 'Tape un maximum de fois en 6 secondes !' },
      { id: 'flash',  name: 'Mémoire Flash',  icon: '🧩', desc: 'Mémorise et reproduis la séquence !' }
    ];
    const FLASH_EMOJIS = ['🍓','⚡','🌙','🦊','💎','🔥'];

    const g = {
      phase: 'setup', // setup | board | star_prompt | event | shop | mg_intro | mg_play | mg_end | bonus | end
      roundsTotal: 6,
      round: 1,
      starCost: 10,
      turn: 1,
      starPos: 9,
      players: {
        1: { pos: 0, coins: 10, stars: 0, items: [], mgWins: 0, peakCoins: 10 },
        2: { pos: 0, coins: 10, stars: 0, items: [], mgWins: 0, peakCoins: 10 }
      },
      // Turn & dice state
      diceDisplay: '?',
      diceRolling: false,
      moving: false,
      resolving: false,
      pendingSteps: 0,
      activeBuff: null, // null | 'champi' | 'double'
      lastRoll: 0,
      statusMsg: '',
      // Overlays
      eventData: null, // { icon, title, desc, isChaos }
      shopItems: [],
      // Mini-game
      mg: null,
      // Bonus / end
      bonusInfo: null,
      recorded: false
    };

    function addCoins(pNum, delta) {
      const p = g.players[pNum];
      p.coins = Math.max(0, p.coins + delta);
      if (p.coins > p.peakCoins) p.peakCoins = p.coins;
    }

    function pickNewStarPos(excludePos) {
      const candidates = [];
      for (let i = 1; i < BOARD_SIZE; i++) {
        if (i !== excludePos && SPACES[i] !== 'shop' && SPACES[i] !== 'chaos') candidates.push(i);
      }
      return candidates[Math.floor(Math.random() * candidates.length)] || 9;
    }

    function getStateSnapshot() {
      return {
        round: g.round,
        roundsTotal: g.roundsTotal,
        starCost: g.starCost,
        turn: g.turn,
        starPos: g.starPos,
        players: JSON.parse(JSON.stringify(g.players))
      };
    }

    function applySnapshot(s) {
      if (!s) return;
      g.round = s.round;
      g.roundsTotal = s.roundsTotal;
      g.starCost = s.starCost;
      g.turn = s.turn;
      g.starPos = s.starPos;
      if (s.players) {
        g.players[1] = { ...g.players[1], ...s.players[1] };
        g.players[2] = { ...g.players[2], ...s.players[2] };
      }
    }

    function isMyTurn() {
      return !OnlineMgr.isOnline() || OnlineMgr.myNum() === g.turn;
    }

    function finishPlayerTurn(broadcast) {
      TimerMgr.clearAll();
      g.moving = false;
      g.resolving = false;
      g.diceRolling = false;
      g.pendingSteps = 0;
      g.activeBuff = null;
      g.eventData = null;
      g.shopItems = [];
      const wasTurn = g.turn;
      if (wasTurn === 1) {
        g.turn = 2;
        g.statusMsg = `Au tour de ${state.p2.emoji} ${state.p2.name} !`;
        g.phase = 'board';
        if (broadcast && OnlineMgr.isOnline()) {
          OnlineMgr.send({ type: 'mp_turn_done', nextAction: 'board', snap: getStateSnapshot(), statusMsg: g.statusMsg });
        }
        render();
      } else {
        // End of round -> launch mini-game!
        const mgDef = DeckMgr.drawOne('duoparty_mg', MG_LIST);
        const mgState = createMiniGameState(mgDef.id, false, 5);
        if (broadcast && OnlineMgr.isOnline()) {
          OnlineMgr.send({ type: 'mp_turn_done', nextAction: 'minigame', snap: getStateSnapshot(), mgState });
        }
        g.mg = mgState;
        g.phase = 'mg_intro';
        render();
      }
    }

    function triggerSpaceEffect(spaceIdx, pNum, isActiveActor) {
      const type = SPACES[spaceIdx];
      const pName = (pNum === 1 ? state.p1 : state.p2).name;
      const otherNum = pNum === 1 ? 2 : 1;

      if (type === 'blue') {
        addCoins(pNum, 3);
        g.statusMsg = `${pName} gagne +3 🪙 !`;
        Sound.win();
        showToast(`${pName} : +3 🪙`);
        if (isActiveActor) { g.resolving = true; TimerMgr.setTimeout(() => finishPlayerTurn(true), 700); }
        render();
      } else if (type === 'red') {
        addCoins(pNum, -3);
        g.statusMsg = `${pName} perd -3 🪙…`;
        Sound.buzz();
        showToast(`${pName} : -3 🪙`);
        if (isActiveActor) { g.resolving = true; TimerMgr.setTimeout(() => finishPlayerTurn(true), 700); }
        render();
      } else if (type === 'start') {
        addCoins(pNum, 5);
        g.statusMsg = `Case Départ : +5 🪙 pour ${pName} !`;
        Sound.win();
        showToast(`Case Départ : +5 🪙 !`);
        if (isActiveActor) { g.resolving = true; TimerMgr.setTimeout(() => finishPlayerTurn(true), 700); }
        render();
      } else if (type === 'duel') {
        if (!isActiveActor) return;
        const mgDef = DeckMgr.drawOne('duoparty_mg', MG_LIST);
        const mgState = createMiniGameState(mgDef.id, true, 4);
        if (OnlineMgr.isOnline()) {
          OnlineMgr.send({ type: 'mp_duel_start', snap: getStateSnapshot(), mgState });
        }
        g.mg = mgState;
        g.phase = 'mg_intro';
        Sound.pop();
        render();
      } else if (type === 'shop') {
        if (!isActiveActor) return;
        const offer = DeckMgr.shuffle(ITEM_IDS).slice(0, 3);
        g.shopItems = offer;
        g.phase = 'shop';
        if (OnlineMgr.isOnline()) {
          OnlineMgr.send({ type: 'mp_shop_open', snap: getStateSnapshot(), shopItems: offer });
        }
        Sound.pop();
        render();
      } else if (type === 'chance' || type === 'chaos') {
        if (!isActiveActor) return;
        const ev = rollRandomEvent(type === 'chaos', pNum, otherNum);
        applyEvent(ev);
        g.eventData = ev;
        g.phase = 'event';
        if (OnlineMgr.isOnline()) {
          OnlineMgr.send({ type: 'mp_event', eventData: ev, snap: getStateSnapshot() });
        }
        if (type === 'chaos') Sound.boom(); else Sound.win();
        render();
      }
    }

    function rollRandomEvent(isChaos, pNum, otherNum) {
      const me = pNum === 1 ? state.p1.name : state.p2.name;
      const other = otherNum === 1 ? state.p1.name : state.p2.name;
      if (isChaos) {
        const list = [
          { kind: 'loss', target: pNum, amount: 5, icon: '😈', title: 'Piège Chaos !', desc: `${me} glisse et perd 5 🪙 !`, isChaos: true },
          { kind: 'swap_pos', icon: '🌀', title: 'Échange de places !', desc: `${me} et ${other} échangent leurs positions sur le plateau !`, isChaos: true },
          { kind: 'swap_coins', icon: '💸', title: 'Révolution des pièces !', desc: `${me} et ${other} échangent leurs bourses de pièces !`, isChaos: true },
          { kind: 'star_move', newStar: pickNewStarPos(g.starPos), icon: '💫', title: 'Étoile capricieuse !', desc: "L'Étoile s'envole vers une autre case !", isChaos: true }
        ];
        return list[Math.floor(Math.random() * list.length)];
      }
      const list = [
        { kind: 'gain', target: pNum, amount: 6, icon: '💰', title: 'Coffre trouvé !', desc: `${me} remporte +6 🪙 !`, isChaos: false },
        { kind: 'steal', from: otherNum, to: pNum, amount: 4, icon: '🧲', title: 'Coup de chance !', desc: `${me} pique 4 🪙 à ${other} !`, isChaos: false },
        { kind: 'gift_item', target: pNum, itemId: ITEM_IDS[Math.floor(Math.random() * 4)], icon: '🎁', title: 'Objet gratuit !', desc: `${me} reçoit un objet surprise !`, isChaos: false },
        { kind: 'both_gain', amount: 3, icon: '✨', title: 'Pluie de pièces !', desc: 'Les deux joueurs reçoivent +3 🪙 !', isChaos: false }
      ];
      return list[Math.floor(Math.random() * list.length)];
    }

    function applyEvent(ev) {
      if (!ev) return;
      if (ev.kind === 'gain') addCoins(ev.target, ev.amount);
      else if (ev.kind === 'loss') addCoins(ev.target, -ev.amount);
      else if (ev.kind === 'both_gain') { addCoins(1, ev.amount); addCoins(2, ev.amount); }
      else if (ev.kind === 'steal') {
        const take = Math.min(ev.amount, g.players[ev.from].coins);
        addCoins(ev.from, -take); addCoins(ev.to, take);
      } else if (ev.kind === 'swap_pos') {
        const tmp = g.players[1].pos; g.players[1].pos = g.players[2].pos; g.players[2].pos = tmp;
      } else if (ev.kind === 'swap_coins') {
        const tmp = g.players[1].coins; g.players[1].coins = g.players[2].coins; g.players[2].coins = tmp;
        if (g.players[1].coins > g.players[1].peakCoins) g.players[1].peakCoins = g.players[1].coins;
        if (g.players[2].coins > g.players[2].peakCoins) g.players[2].peakCoins = g.players[2].coins;
      } else if (ev.kind === 'star_move') {
        g.starPos = ev.newStar;
      } else if (ev.kind === 'gift_item') {
        if (g.players[ev.target].items.length < 2) g.players[ev.target].items.push(ev.itemId);
        else addCoins(ev.target, 5);
      }
    }

    function stepMovement(pNum, stepsLeft, isActiveActor) {
      g.moving = true;
      g.pendingSteps = stepsLeft;
      if (stepsLeft <= 0) {
        g.moving = false;
        triggerSpaceEffect(g.players[pNum].pos, pNum, isActiveActor);
        return;
      }
      TimerMgr.setTimeout(() => {
        const p = g.players[pNum];
        const prevPos = p.pos;
        p.pos = (p.pos + 1) % BOARD_SIZE;
        g.pendingSteps = stepsLeft - 1;
        Sound.tick(520 + (g.pendingSteps % 4) * 55);

        // Passing start gives +5 coins (only if not landing directly on it, which handles its own +5)
        if (p.pos === 0 && prevPos !== 0 && g.pendingSteps > 0) {
          addCoins(pNum, 5);
          showToast(`🏁 Tour complet ! +5 🪙`);
        }

        // Reached star space!
        if (p.pos === g.starPos) {
          if (p.coins >= g.starCost) {
            g.moving = false;
            g.phase = 'star_prompt';
            Sound.win();
            render();
            return;
          } else {
            showToast(`⭐ Il faut ${g.starCost} 🪙 pour l'Étoile !`);
          }
        }

        render();
        stepMovement(pNum, g.pendingSteps, isActiveActor);
      }, 170);
    }

    function doRoll(fromRemote, forcedRoll, forcedParts) {
      if (g.phase !== 'board' || g.diceRolling || g.moving || g.resolving) return;
      const online = OnlineMgr.isOnline();
      if (!fromRemote && !isMyTurn()) return;

      const buff = g.activeBuff;
      let total = forcedRoll;
      let parts = forcedParts;
      if (typeof total !== 'number') {
        if (buff === 'double') {
          const d1 = 1 + Math.floor(Math.random() * 6);
          const d2 = 1 + Math.floor(Math.random() * 6);
          parts = [d1, d2];
          total = d1 + d2;
        } else {
          const d1 = 1 + Math.floor(Math.random() * 6);
          parts = buff === 'champi' ? [d1, 3] : [d1];
          total = buff === 'champi' ? d1 + 3 : d1;
        }
      }

      if (!fromRemote && online) {
        OnlineMgr.send({ type: 'mp_roll', by: g.turn, roll: total, diceParts: parts, buff });
      }

      g.activeBuff = null;
      g.diceRolling = true;
      g.lastRoll = total;
      render();
      let ticks = 0;
      const iv = TimerMgr.setInterval(() => {
        ticks++;
        g.diceDisplay = String(1 + Math.floor(Math.random() * (buff === 'double' ? 12 : 6)));
        const dEl = document.getElementById('mp-dice');
        if (dEl) { dEl.textContent = g.diceDisplay; dEl.classList.add('rolling'); }
        Sound.tick(420 + ticks * 40);
        if (ticks >= 7) {
          TimerMgr.clearAll();
          g.diceRolling = false;
          g.diceDisplay = String(total);
          g.statusMsg = parts.length > 1 ? `Dé : ${parts.join(' + ')} = ${total} !` : `Dé : ${total} !`;
          if (dEl) { dEl.textContent = g.diceDisplay; dEl.classList.remove('rolling'); }
          render();
          stepMovement(g.turn, total, !fromRemote);
        }
      }, 75);
    }

    function useItem(itemId, fromRemote) {
      if (g.phase !== 'board' || g.diceRolling || g.moving || g.resolving) return;
      if (!fromRemote && !isMyTurn()) return;
      const pNum = g.turn;
      const otherNum = pNum === 1 ? 2 : 1;
      const p = g.players[pNum];
      const idx = p.items.indexOf(itemId);
      if (idx === -1) return;
      p.items.splice(idx, 1);

      if (!fromRemote && OnlineMgr.isOnline()) {
        OnlineMgr.send({ type: 'mp_use_item', by: pNum, itemId });
      }

      const name = (pNum === 1 ? state.p1 : state.p2).name;
      if (itemId === 'champi') {
        g.activeBuff = 'champi';
        g.statusMsg = `🍄 ${name} active +3 au dé !`;
        Sound.win(); showToast('🍄 +3 ajouté à ton prochain dé !');
        render();
      } else if (itemId === 'double') {
        g.activeBuff = 'double';
        g.statusMsg = `🎲 ${name} active le Double Dé !`;
        Sound.win(); showToast('🎲 Tu vas lancer 2 dés !');
        render();
      } else if (itemId === 'aimant') {
        const take = Math.min(5, g.players[otherNum].coins);
        addCoins(otherNum, -take); addCoins(pNum, take);
        g.statusMsg = `🧲 ${name} vole ${take} 🪙 !`;
        Sound.win(); showToast(`🧲 +${take} 🪙 volées !`);
        render();
      } else if (itemId === 'tuyau') {
        p.pos = (g.starPos - 1 + BOARD_SIZE) % BOARD_SIZE;
        g.statusMsg = `🚀 ${name} fonce devant l'Étoile !`;
        Sound.go(); showToast("🚀 Téléporté juste avant l'Étoile !");
        render();
      } else if (itemId === 'boo') {
        if (g.players[otherNum].stars > 0) {
          g.players[otherNum].stars--;
          p.stars++;
          g.statusMsg = `👻 ${name} vole 1 ⭐ !`;
          Sound.win(); Confetti.fire(45); showToast('👻 1 Étoile volée !');
        } else {
          const take = Math.min(8, g.players[otherNum].coins);
          addCoins(otherNum, -take); addCoins(pNum, take);
          g.statusMsg = `👻 ${name} vole ${take} 🪙 !`;
          Sound.win(); showToast(`👻 ${take} 🪙 volées !`);
        }
        render();
      }
    }

    function buyShopItem(itemId, fromRemote) {
      if (g.phase !== 'shop') return;
      if (!fromRemote && !isMyTurn()) return;
      const pNum = g.turn;
      const p = g.players[pNum];
      const item = ITEMS[itemId];
      if (!item) return;
      if (p.items.length >= 2) { showToast('Maximum 2 objets !'); return; }
      if (p.coins < item.price) { showToast('Pas assez de pièces !'); return; }
      addCoins(pNum, -item.price);
      p.items.push(itemId);
      Sound.win();
      showToast(`${item.icon} ${item.name} acheté !`);
      if (!fromRemote && OnlineMgr.isOnline()) {
        OnlineMgr.send({ type: 'mp_shop_buy', by: pNum, itemId, snap: getStateSnapshot() });
      }
      if (!fromRemote) finishPlayerTurn(true);
    }

    /* ========================================================================
       6 MINI-JEUX INTÉGRÉS
       ======================================================================== */
    function makeMathPrompt() {
      const op = ['+','-','×'][Math.floor(Math.random()*3)];
      let a, b, ans;
      if (op === '+') { a = 12 + Math.floor(Math.random()*38); b = 7 + Math.floor(Math.random()*28); ans = a + b; }
      else if (op === '-') { a = 25 + Math.floor(Math.random()*45); b = 6 + Math.floor(Math.random()*20); ans = a - b; }
      else { a = 3 + Math.floor(Math.random()*8); b = 4 + Math.floor(Math.random()*8); ans = a * b; }
      const choices = new Set([ans]);
      while (choices.size < 4) {
        const offset = (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 9));
        if (ans + offset > 0) choices.add(ans + offset);
      }
      return { q: `${a} ${op} ${b} = ?`, ans, choices: DeckMgr.shuffle([...choices]) };
    }

    function createMiniGameState(id, isDuel, prize) {
      const base = {
        id,
        isDuel: Boolean(isDuel),
        prize: prize || 5,
        localTurn: 1, // used in local sequential mini-games
        res1: null,
        res2: null,
        winner: 0, // 0 draw, 1 p1, 2 p2
        summary: '',
        resolved: false,
        startedAt: 0
      };
      if (id === 'reflex') {
        base.stage = 'wait'; // wait | trap | go
        base.delayMs = 1500 + Math.random() * 2000;
        base.hasTrap = Math.random() < 0.55;
        base.trapAt = 850 + Math.random() * 900;
        base.goTime = 0;
      } else if (id === 'math') {
        base.p1Q = makeMathPrompt();
        base.p2Q = OnlineMgr.isOnline() ? base.p1Q : makeMathPrompt();
        base.startAt = 0;
      } else if (id === 'chrono') {
        base.targetSec = [3.5, 4.5, 5.5][Math.floor(Math.random()*3)];
        base.hidden = false;
        base.running = false;
        base.startAt = 0;
      } else if (id === 'rps') {
        base.s1 = 0; base.s2 = 0;
        base.c1 = null; base.c2 = null;
        base.localPick = 1;
        base.lastBanner = '';
      } else if (id === 'sprint') {
        base.c1 = 0; base.c2 = 0;
        base.timeLeft = 6;
        base.running = false;
      } else if (id === 'flash') {
        base.seq = Array.from({ length: 4 }, () => FLASH_EMOJIS[Math.floor(Math.random()*FLASH_EMOJIS.length)]);
        base.showing = true;
        base.typed = [];
        base.startAt = 0;
      }
      return base;
    }

    function finalizeMiniGame(winner, summary, broadcast) {
      const mg = g.mg;
      if (!mg || mg.resolved) return;
      TimerMgr.clearAll();
      mg.resolved = true;
      mg.winner = winner;
      mg.summary = summary;

      if (winner === 1 || winner === 2) {
        const loser = winner === 1 ? 2 : 1;
        if (mg.isDuel) {
          const take = Math.min(mg.prize, g.players[loser].coins);
          addCoins(loser, -take); addCoins(winner, take);
          mg.summary = `${summary} • +${take} 🪙 volées !`;
        } else {
          addCoins(winner, mg.prize);
          g.players[winner].mgWins++;
          mg.summary = `${summary} • +${mg.prize} 🪙 !`;
        }
        Sound.win(); Confetti.fire(55);
      } else {
        if (!mg.isDuel) { addCoins(1, 2); addCoins(2, 2); mg.summary = `${summary} • +2 🪙 chacun !`; }
        Sound.pop();
      }

      if (broadcast && OnlineMgr.isOnline()) {
        OnlineMgr.send({ type: 'mp_mg_end', winner, summary: mg.summary, snap: getStateSnapshot() });
      }
      g.phase = 'mg_end';
      render();
    }

    function startMiniGamePlay() {
      TimerMgr.clearAll();
      const mg = g.mg;
      g.phase = 'mg_play';
      render();
      if (!mg) return;
      const online = OnlineMgr.isOnline();

      if (mg.id === 'reflex') {
        mg.stage = 'wait';
        render();
        if (mg.hasTrap) {
          TimerMgr.setTimeout(() => {
            if (g.phase !== 'mg_play' || mg.resolved) return;
            mg.stage = 'trap'; Sound.beep(); render();
            TimerMgr.setTimeout(() => {
              if (g.phase === 'mg_play' && !mg.resolved && mg.stage === 'trap') { mg.stage = 'wait'; render(); }
            }, 650);
          }, mg.trapAt);
        }
        const goDelay = mg.hasTrap ? mg.trapAt + 1100 + Math.random() * 1200 : mg.delayMs;
        TimerMgr.setTimeout(() => {
          if (g.phase !== 'mg_play' || mg.resolved) return;
          mg.stage = 'go'; mg.goTime = performance.now(); Sound.go(); render();
        }, goDelay);
      } else if (mg.id === 'math') {
        mg.startAt = performance.now();
      } else if (mg.id === 'chrono') {
        mg.running = true; mg.hidden = false; mg.startAt = performance.now();
        Sound.beep();
        TimerMgr.setInterval(() => {
          if (g.phase !== 'mg_play' || mg.resolved) return;
          const el = (performance.now() - mg.startAt) / 1000;
          if (el >= 1.4 && !mg.hidden) { mg.hidden = true; const c = document.getElementById('mp-ch-disp'); if (c) c.textContent = '?.?? s'; }
          else if (!mg.hidden) { const c = document.getElementById('mp-ch-disp'); if (c) c.textContent = el.toFixed(2) + ' s'; }
          if (el >= mg.targetSec + 4.5) {
            if (online) {
              const me = OnlineMgr.myNum();
              if (me === 1 && mg.res1 === null) submitChrono(1, el);
              if (me === 2 && mg.res2 === null) submitChrono(2, el);
            } else {
              submitChrono(mg.localTurn, el);
            }
          }
        }, 50);
      } else if (mg.id === 'sprint') {
        mg.running = true; mg.timeLeft = 6;
        TimerMgr.setInterval(() => {
          if (g.phase !== 'mg_play' || mg.resolved) return;
          mg.timeLeft--;
          const tEl = document.getElementById('mp-sp-timer');
          if (tEl) tEl.textContent = mg.timeLeft + 's';
          if (mg.timeLeft <= 0) {
            TimerMgr.clearAll(); mg.running = false;
            if (online) {
              const me = OnlineMgr.myNum();
              const myC = me === 1 ? mg.c1 : mg.c2;
              if (me === 1) mg.res1 = myC; else mg.res2 = myC;
              OnlineMgr.send({ type: 'mp_mg_res', by: me, val: myC });
              if (mg.res1 !== null && mg.res2 !== null) resolveSprint();
              else render();
            } else {
              mg.res1 = mg.c1; mg.res2 = mg.c2; resolveSprint();
            }
          }
        }, 1000);
      } else if (mg.id === 'flash') {
        mg.showing = true; mg.typed = [];
        render();
        TimerMgr.setTimeout(() => {
          if (g.phase !== 'mg_play' || mg.resolved) return;
          mg.showing = false; mg.startAt = performance.now(); Sound.beep(); render();
        }, 2100);
      }
    }

    function submitChrono(pNum, val) {
      const mg = g.mg; if (!mg || mg.resolved) return;
      if (pNum === 1) mg.res1 = val; else mg.res2 = val;
      if (OnlineMgr.isOnline()) {
        OnlineMgr.send({ type: 'mp_mg_res', by: pNum, val });
        if (mg.res1 !== null && mg.res2 !== null) resolveChrono();
        else render();
      } else {
        if (mg.localTurn === 1) { mg.localTurn = 2; startMiniGamePlay(); }
        else resolveChrono();
      }
    }

    function resolveChrono() {
      const mg = g.mg; if (!mg) return;
      const e1 = Math.abs(mg.res1 - mg.targetSec), e2 = Math.abs(mg.res2 - mg.targetSec);
      const w = e1 < e2 ? 1 : e2 < e1 ? 2 : 0;
      const txt = `${state.p1.name} ${mg.res1.toFixed(2)}s vs ${state.p2.name} ${mg.res2.toFixed(2)}s`;
      finalizeMiniGame(w, txt, OnlineMgr.isHost());
    }

    function resolveSprint() {
      const mg = g.mg; if (!mg) return;
      const w = mg.res1 > mg.res2 ? 1 : mg.res2 > mg.res1 ? 2 : 0;
      finalizeMiniGame(w, `${state.p1.name} ${mg.res1} taps vs ${state.p2.name} ${mg.res2} taps`, !OnlineMgr.isOnline() || OnlineMgr.isHost());
    }

    function resolveFlash() {
      const mg = g.mg; if (!mg) return;
      // res1/res2 = ms if correct, or 999999 if wrong
      const w = mg.res1 < mg.res2 ? 1 : mg.res2 < mg.res1 ? 2 : 0;
      const fmt = (v) => v >= 99999 ? 'raté' : `${(v/1000).toFixed(2)}s`;
      finalizeMiniGame(w, `${state.p1.name}: ${fmt(mg.res1)} vs ${state.p2.name}: ${fmt(mg.res2)}`, !OnlineMgr.isOnline() || OnlineMgr.isHost());
    }

    function advanceAfterMiniGame(fromRemote) {
      const mg = g.mg;
      const wasDuel = mg && mg.isDuel;
      g.mg = null;
      if (wasDuel) {
        // After duel tile, finish the dueler's turn cleanly
        if (!fromRemote) finishPlayerTurn(true);
        return;
      }
      if (g.round < g.roundsTotal) {
        g.round++;
        g.turn = 1;
        g.statusMsg = `Tour ${g.round}/${g.roundsTotal} — À ${state.p1.emoji} ${state.p1.name} !`;
        g.phase = 'board';
        if (!fromRemote && OnlineMgr.isOnline()) {
          OnlineMgr.send({ type: 'mp_next_round', snap: getStateSnapshot(), statusMsg: g.statusMsg });
        }
        render();
      } else {
        // Award Bonus Stars!
        const bMg = g.players[1].mgWins > g.players[2].mgWins ? 1 : g.players[2].mgWins > g.players[1].mgWins ? 2 : 0;
        const bRich = g.players[1].peakCoins > g.players[2].peakCoins ? 1 : g.players[2].peakCoins > g.players[1].peakCoins ? 2 : 0;
        if (bMg) g.players[bMg].stars++;
        if (bRich) g.players[bRich].stars++;
        g.bonusInfo = { bMg, bRich };
        g.phase = 'bonus';
        Sound.win(); Confetti.fire(75);
        if (!fromRemote && OnlineMgr.isOnline()) {
          OnlineMgr.send({ type: 'mp_bonus', bonusInfo: g.bonusInfo, snap: getStateSnapshot() });
        }
        render();
      }
    }

    function finishPartyGame() {
      const p1 = g.players[1], p2 = g.players[2];
      let w = 'draw';
      if (p1.stars > p2.stars || (p1.stars === p2.stars && p1.coins > p2.coins)) w = 'p1';
      else if (p2.stars > p1.stars || (p1.stars === p2.stars && p2.coins > p1.coins)) w = 'p2';
      if (!g.recorded) {
        g.recorded = true;
        recordMatch('duoparty', 'Duo Party', w, `${p1.stars}⭐(${p1.coins}🪙) — ${p2.stars}⭐(${p2.coins}🪙)`);
        Sound.win(); Confetti.fire(110);
      }
      g.phase = 'end';
      render();
    }

    /* ========================================================================
       SYNCHRO EN LIGNE
       ======================================================================== */
    if (OnlineMgr.isOnline()) {
      OnlineMgr.setGameHandler((msg) => {
        if (msg.type === '__peer_status__') { render(); return; }
        if (msg.type === 'mp_config' && !OnlineMgr.isHost() && g.phase === 'setup') {
          g.roundsTotal = msg.roundsTotal; g.starCost = msg.starCost; render();
        } else if (msg.type === 'mp_start') {
          g.recorded = false; g.bonusInfo = null;
          applySnapshot(msg.snap);
          g.statusMsg = `Tour 1/${g.roundsTotal} — À ${state.p1.emoji} ${state.p1.name} !`;
          g.phase = 'board'; render();
        } else if (msg.type === 'mp_use_item') {
          useItem(msg.itemId, true);
        } else if (msg.type === 'mp_roll') {
          g.activeBuff = msg.buff || null;
          doRoll(true, msg.roll, msg.diceParts);
        } else if (msg.type === 'mp_star_choice') {
          if (msg.bought) {
            addCoins(msg.by, -g.starCost);
            g.players[msg.by].stars++;
            g.starPos = msg.nextStarPos;
            Sound.win(); Confetti.fire(60);
            showToast(`⭐ ${(msg.by===1?state.p1:state.p2).name} achète une Étoile !`);
          }
          g.phase = 'board';
          render();
          stepMovement(msg.by, msg.pendingSteps, false);
        } else if (msg.type === 'mp_event') {
          g.eventData = msg.eventData;
          if (msg.snap) applySnapshot(msg.snap);
          g.phase = 'event';
          if (msg.eventData.isChaos) Sound.boom(); else Sound.win();
          render();
        } else if (msg.type === 'mp_shop_open') {
          if (msg.snap) applySnapshot(msg.snap);
          g.shopItems = msg.shopItems || [];
          g.phase = 'shop'; render();
        } else if (msg.type === 'mp_shop_buy') {
          if (msg.snap) applySnapshot(msg.snap);
          Sound.win();
          render();
        } else if (msg.type === 'mp_duel_start') {
          if (msg.snap) applySnapshot(msg.snap);
          g.mg = msg.mgState; g.phase = 'mg_intro'; Sound.pop(); render();
        } else if (msg.type === 'mp_turn_done') {
          applySnapshot(msg.snap);
          if (msg.nextAction === 'board') {
            g.statusMsg = msg.statusMsg || ''; g.phase = 'board'; render();
          } else {
            g.mg = msg.mgState; g.phase = 'mg_intro'; render();
          }
        } else if (msg.type === 'mp_mg_start') {
          startMiniGamePlay();
        } else if (msg.type === 'mp_mg_res') {
          const mg = g.mg; if (!mg || mg.resolved) return;
          if (msg.by === 1) mg.res1 = msg.val; else mg.res2 = msg.val;
          if (mg.id === 'chrono' && mg.res1 !== null && mg.res2 !== null) resolveChrono();
          else if (mg.id === 'sprint' && mg.res1 !== null && mg.res2 !== null) resolveSprint();
          else if (mg.id === 'flash' && mg.res1 !== null && mg.res2 !== null) resolveFlash();
          else if (mg.id === 'math') {
            if (msg.val === true) finalizeMiniGame(msg.by, `${(msg.by===1?state.p1:state.p2).name} a répondu en premier !`, false);
            else if (mg.res1 === false && mg.res2 === false) finalizeMiniGame(0, 'Deux mauvaises réponses !', false);
          } else if (mg.id === 'reflex') {
            if (msg.val < 0) finalizeMiniGame(msg.by === 1 ? 2 : 1, `Faux départ de ${(msg.by===1?state.p1:state.p2).name} !`, false);
            else finalizeMiniGame(msg.by, `${(msg.by===1?state.p1:state.p2).name} : ${msg.val} ms !`, false);
          }
        } else if (msg.type === 'mp_rps_pick') {
          const mg = g.mg; if (!mg || mg.resolved) return;
          if (msg.by === 1) mg.c1 = msg.pick; else mg.c2 = msg.pick;
          if (mg.c1 && mg.c2) handleRpsRound();
          else render();
        } else if (msg.type === 'mp_mg_end') {
          const mg = g.mg; if (!mg) return;
          TimerMgr.clearAll();
          applySnapshot(msg.snap);
          mg.resolved = true; mg.winner = msg.winner; mg.summary = msg.summary;
          if (msg.winner) { Sound.win(); Confetti.fire(55); } else Sound.pop();
          g.phase = 'mg_end'; render();
        } else if (msg.type === 'mp_next_round') {
          applySnapshot(msg.snap);
          g.mg = null; g.statusMsg = msg.statusMsg || ''; g.phase = 'board'; render();
        } else if (msg.type === 'mp_bonus') {
          applySnapshot(msg.snap);
          g.mg = null; g.bonusInfo = msg.bonusInfo; g.phase = 'bonus';
          Sound.win(); Confetti.fire(75); render();
        } else if (msg.type === 'mp_finish') {
          finishPartyGame();
        } else if (msg.type === 'mp_restart') {
          TimerMgr.clearAll();
          g.phase = 'setup'; g.recorded = false; g.bonusInfo = null; g.mg = null; render();
        }
      });
    }

    function handleRpsRound() {
      const mg = g.mg;
      const icons = { p: '✊', f: '✋', c: '✌️' };
      const c1 = mg.c1, c2 = mg.c2;
      let rw = 0;
      if (c1 !== c2) {
        if ((c1==='p'&&c2==='c') || (c1==='f'&&c2==='p') || (c1==='c'&&c2==='f')) { rw = 1; mg.s1++; }
        else { rw = 2; mg.s2++; }
      }
      mg.lastBanner = `${icons[c1]} vs ${icons[c2]} — ${rw === 0 ? 'Égalité !' : `${(rw===1?state.p1:state.p2).name} marque !`}`;
      mg.c1 = null; mg.c2 = null; mg.localPick = 1;
      if (mg.s1 >= 2 || mg.s2 >= 2) {
        const w = mg.s1 >= 2 ? 1 : 2;
        finalizeMiniGame(w, `${state.p1.name} ${mg.s1}–${mg.s2} ${state.p2.name}`, !OnlineMgr.isOnline() || OnlineMgr.isHost());
      } else {
        Sound.pop(); render();
      }
    }

    /* ========================================================================
       RENDU UI
       ======================================================================== */
    function renderBoardHTML() {
      let html = '<div class="mp-board">';
      for (let i = 0; i < BOARD_SIZE; i++) {
        const [r, c] = SPACE_COORDS[i];
        const t = SPACES[i];
        const meta = SPACE_META[t];
        const hasStar = i === g.starPos;
        const p1Here = g.players[1].pos === i;
        const p2Here = g.players[2].pos === i;
        html += `
          <div class="mp-tile t-${t} ${hasStar?'has-star':''}" style="grid-row:${r};grid-column:${c};">
            ${hasStar ? `<span class="mp-star-badge">⭐</span>` : ''}
            <span>${meta.icon}</span>
            <span class="mp-tlbl">${meta.lbl}</span>
            ${(p1Here || p2Here) ? `<div class="mp-tokens">
              ${p1Here ? `<span class="mp-token p1">${esc(state.p1.emoji)}</span>` : ''}
              ${p2Here ? `<span class="mp-token p2">${esc(state.p2.emoji)}</span>` : ''}
            </div>` : ''}
          </div>`;
      }
      html += `
        <div class="mp-center">
          <div style="font-family:var(--font-mono);font-size:0.68rem;font-weight:700;color:var(--ink-muted);">TOUR ${g.round}/${g.roundsTotal}</div>
          <div style="font-size:0.74rem;font-weight:800;color:var(--accent-amber);">⭐ = ${g.starCost} 🪙</div>
          <div id="mp-dice" class="mp-dice-box ${g.diceRolling?'rolling':''}">${esc(g.diceDisplay)}</div>
          <div style="font-size:0.72rem;font-weight:700;line-height:1.25;max-width:140px;min-height:28px;">${esc(g.statusMsg)}</div>
        </div>
      </div>`;
      return html;
    }

    function renderHudHTML() {
      return `
        <div class="mp-hud">
          ${[1, 2].map(num => {
            const p = g.players[num];
            const prof = num === 1 ? state.p1 : state.p2;
            const active = g.phase === 'board' && g.turn === num;
            return `
              <div class="mp-pcard p${num} ${active?'active':''}">
                <div class="mp-pcard-name">${esc(prof.emoji)} ${esc(prof.name)}</div>
                <div class="mp-pcard-stats"><span>⭐ ${p.stars}</span><span>🪙 ${p.coins}</span></div>
                <div class="mp-pcard-items">
                  ${p.items.length ? p.items.map(id => `<span class="mp-mini-item">${ITEMS[id].icon}</span>`).join('') : `<span style="font-size:0.66rem;opacity:0.55;">Aucun objet</span>`}
                </div>
              </div>`;
          }).join('')}
        </div>`;
    }

    function renderMiniGamePlay() {
      const mg = g.mg;
      const online = OnlineMgr.isOnline();
      const myNum = online ? OnlineMgr.myNum() : mg.localTurn;
      const def = MG_LIST.find(m => m.id === mg.id);
      const header = `<div style="font-family:var(--font-mono);font-size:0.72rem;color:var(--ink-muted);">${mg.isDuel?'⚔️ DUEL 4 🪙':'🎮 MINI-JEU FIN DE TOUR (+5 🪙)'}</div><h2 class="section-title" style="margin:0;">${def.icon} ${def.name}</h2>`;

      if (mg.id === 'reflex') {
        const bg = mg.stage === 'go' ? '#22C55E' : mg.stage === 'trap' ? '#EF4444' : 'var(--pastel-lavender)';
        const col = mg.stage === 'wait' ? 'var(--ink-on-pastel)' : '#fff';
        const lbl = mg.stage === 'go' ? 'TAPE !' : mg.stage === 'trap' ? 'PIÈGE !' : 'ATTENDS…';
        if (online) {
          return `<div class="card-surface mp-mg-card">${header}
            <button id="mp-rf-tap" class="mp-tap-btn" style="background:${bg};color:${col};min-height:190px;">${lbl}</button></div>`;
        }
        return `<div class="card-surface mp-mg-card">${header}
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <button class="mp-tap-btn" data-mprf="1" style="background:${bg};color:${col};min-height:175px;font-size:1.15rem;"><span>${esc(state.p1.emoji)} ${esc(state.p1.name)}</span><span style="font-size:0.9rem;">${lbl}</span></button>
            <button class="mp-tap-btn" data-mprf="2" style="background:${bg};color:${col};min-height:175px;font-size:1.15rem;"><span>${esc(state.p2.emoji)} ${esc(state.p2.name)}</span><span style="font-size:0.9rem;">${lbl}</span></button>
          </div></div>`;
      }

      if (mg.id === 'math') {
        const pNum = online ? myNum : mg.localTurn;
        const qObj = pNum === 1 ? mg.p1Q : mg.p2Q;
        const p = pNum === 1 ? state.p1 : state.p2;
        if (online && (pNum === 1 ? mg.res1 !== null : mg.res2 !== null)) {
          return `<div class="card-surface mp-mg-card">${header}<div class="online-info-banner warn">⏳ En attente de ton partenaire…</div></div>`;
        }
        return `<div class="card-surface mp-mg-card">${header}
          <div style="font-weight:800;font-size:0.84rem;">${esc(p.emoji)} ${esc(p.name)}</div>
          <div style="font-family:var(--font-serif);font-size:2.1rem;font-weight:800;">${esc(qObj.q)}</div>
          <div class="mp-choice-grid">${qObj.choices.map(c => `<button class="mp-choice-btn" data-mpm="${c}">${c}</button>`).join('')}</div>
        </div>`;
      }

      if (mg.id === 'chrono') {
        const pNum = online ? myNum : mg.localTurn;
        const p = pNum === 1 ? state.p1 : state.p2;
        const stopped = pNum === 1 ? mg.res1 !== null : mg.res2 !== null;
        return `<div class="card-surface mp-mg-card">${header}
          <div style="font-weight:800;">${esc(p.emoji)} ${esc(p.name)} • Cible : <strong>${mg.targetSec.toFixed(1)}s</strong></div>
          <div id="mp-ch-disp" style="font-family:var(--font-mono);font-size:2.6rem;font-weight:700;color:var(--accent-pink);">${stopped ? 'ARRÊTÉ ✓' : (mg.hidden ? '?.?? s' : '0.00 s')}</div>
          ${stopped
            ? `<div class="online-info-banner warn">⏳ En attente de ton partenaire…</div>`
            : `<button id="mp-ch-stop" class="btn-pill-pink" style="width:100%;padding:18px;font-size:1.1rem;">STOP !</button>`}
        </div>`;
      }

      if (mg.id === 'rps') {
        const pNum = online ? myNum : mg.localPick;
        const p = pNum === 1 ? state.p1 : state.p2;
        const picked = online && (pNum === 1 ? Boolean(mg.c1) : Boolean(mg.c2));
        return `<div class="card-surface mp-mg-card">${header}
          <div class="mini-score-strip"><span>${esc(state.p1.emoji)} ${mg.s1}</span><span class="vs-pill">Obj. 2</span><span>${mg.s2} ${esc(state.p2.emoji)}</span></div>
          ${mg.lastBanner ? `<div class="online-info-banner live">${esc(mg.lastBanner)}</div>` : ''}
          ${picked
            ? `<div class="online-info-banner warn">🔒 Choix envoyé ! En attente…</div>`
            : `<div style="font-weight:800;font-size:0.86rem;">Choix secret de ${esc(p.emoji)} ${esc(p.name)}</div>
               <div class="mp-rps-row">
                 <button class="mp-rps-btn" data-rps="p">✊<span>Pierre</span></button>
                 <button class="mp-rps-btn" data-rps="f">✋<span>Feuille</span></button>
                 <button class="mp-rps-btn" data-rps="c">✌️<span>Ciseaux</span></button>
               </div>`}
        </div>`;
      }

      if (mg.id === 'sprint') {
        if (online) {
          const me = myNum;
          const cnt = me === 1 ? mg.c1 : mg.c2;
          const done = !mg.running;
          return `<div class="card-surface mp-mg-card">${header}
            <div id="mp-sp-timer" style="font-family:var(--font-mono);font-size:1.5rem;font-weight:700;color:var(--accent-pink);">${mg.timeLeft}s</div>
            ${done
              ? `<div class="online-info-banner warn">Score : ${cnt} taps ! En attente…</div>`
              : `<button id="mp-sp-btn" class="mp-tap-btn" style="background:var(--accent-pink);color:#fff;min-height:175px;"><span id="mp-sp-cnt" style="font-size:2.8rem;">${cnt}</span><span style="font-size:0.9rem;">TAPE VITE !</span></button>`}
          </div>`;
        }
        return `<div class="card-surface mp-mg-card">${header}
          <div id="mp-sp-timer" style="font-family:var(--font-mono);font-size:1.5rem;font-weight:700;color:var(--accent-pink);">${mg.timeLeft}s</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <button class="mp-tap-btn" data-mpsp="1" style="background:var(--pastel-rose);color:var(--ink-on-pastel);min-height:165px;"><span>${esc(state.p1.emoji)}</span><span id="mp-sp-c1" style="font-size:2.1rem;">${mg.c1}</span></button>
            <button class="mp-tap-btn" data-mpsp="2" style="background:var(--pastel-mint);color:var(--ink-on-pastel);min-height:165px;"><span>${esc(state.p2.emoji)}</span><span id="mp-sp-c2" style="font-size:2.1rem;">${mg.c2}</span></button>
          </div>
        </div>`;
      }

      // flash
      const pNum = online ? myNum : mg.localTurn;
      const p = pNum === 1 ? state.p1 : state.p2;
      const done = online && (pNum === 1 ? mg.res1 !== null : mg.res2 !== null);
      return `<div class="card-surface mp-mg-card">${header}
        <div style="font-weight:800;font-size:0.86rem;">${esc(p.emoji)} ${esc(p.name)}</div>
        ${done ? `<div class="online-info-banner warn">⏳ En attente de ton partenaire…</div>`
        : mg.showing
          ? `<div style="font-size:2.3rem;letter-spacing:0.18em;padding:24px 8px;background:var(--pastel-cream);border-radius:18px;">${mg.seq.join(' ')}</div><div style="font-size:0.78rem;color:var(--ink-muted);">Mémorise l'ordre !</div>`
          : `<div style="min-height:42px;font-size:1.7rem;padding:8px;background:var(--bg-surface-2);border-radius:14px;">${mg.typed.join(' ') || '••••'}</div>
             <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">
               ${FLASH_EMOJIS.map(em => `<button class="mp-rps-btn" data-fl="${em}" style="font-size:1.6rem;">${em}</button>`).join('')}
             </div>`}
      </div>`;
    }

    function render() {
      const online = OnlineMgr.isOnline();
      const isHost = !online || OnlineMgr.isHost();
      const myTurn = isMyTurn();
      const curP = g.turn === 1 ? state.p1 : state.p2;
      const partner = OnlineMgr.partnerProfile();
      let body = '';

      if (g.phase === 'setup') {
        body = `
          ${online ? `<div class="online-info-banner ${OnlineMgr.isPeerConnected()?'live':'warn'}">${OnlineMgr.isPeerConnected()?`🟢 En ligne avec ${esc(partner.emoji)} ${esc(partner.name)}`:'🟡 En attente de ton partenaire…'}</div>` : ''}
          <div class="card-surface">
            <h2 class="section-title">Duo Party 🎲⭐</h2>
            <p class="section-sub">Plateau de 20 cases, Étoiles, 5 objets, Boutique, cases Chaos & 6 mini-jeux intégrés !</p>
            ${isHost ? `
              <div style="margin-bottom:14px;">
                <div style="font-size:0.78rem;font-weight:700;margin-bottom:6px;">Nombre de tours</div>
                <div class="pill-group">${[[6,'6 tours (Express)'],[8,'8 tours'],[12,'12 tours']].map(([n,l]) => `<button class="pill-opt ${g.roundsTotal===n?'active':''}" data-mpr="${n}">${l}</button>`).join('')}</div>
              </div>
              <div style="margin-bottom:18px;">
                <div style="font-size:0.78rem;font-weight:700;margin-bottom:6px;">Prix d'une ⭐ Étoile</div>
                <div class="pill-group">${[10, 15].map(c => `<button class="pill-opt ${g.starCost===c?'active':''}" data-mpc="${c}">${c} 🪙</button>`).join('')}</div>
              </div>
              <button id="mp-go" class="btn-pill-pink" style="width:100%;">Lancer la partie !</button>
            ` : `<div class="online-info-banner warn">⏳ En attente que ${esc(partner.name)} lance le plateau…</div>`}
          </div>`;
      } else if (g.phase === 'board') {
        const curPlayer = g.players[g.turn];
        body = `
          ${renderHudHTML()}
          ${renderBoardHTML()}
          <div class="card-surface" style="padding:11px 12px;display:flex;flex-direction:column;gap:9px;">
            ${myTurn && !g.diceRolling && !g.moving && !g.resolving ? `
              ${curPlayer.items.length ? `
                <div class="mp-items-bar">
                  ${curPlayer.items.map(id => `<button class="mp-item-btn" data-mpitem="${id}">${ITEMS[id].icon} ${ITEMS[id].name}</button>`).join('')}
                </div>` : ''}
              <button id="mp-roll" class="btn-pill-pink" style="width:100%;padding:14px;font-size:1rem;">
                ${g.activeBuff==='champi' ? '🍄 Lancer le dé (+3)' : g.activeBuff==='double' ? '🎲 Lancer les 2 dés !' : `🎲 Lancer le dé (${esc(curP.name)})`}
              </button>
            ` : `<div class="online-info-banner warn">${g.moving || g.diceRolling || g.resolving ? '🎲 Action en cours…' : `⏳ Tour de ${esc(curP.emoji)} ${esc(curP.name)}…`}</div>`}
          </div>`;
      } else if (g.phase === 'star_prompt') {
        body = `
          ${renderHudHTML()}
          <div class="card-surface" style="text-align:center;padding:24px 18px;background:#FFF3C4;color:#18181B;">
            <div style="font-size:3rem;">⭐</div>
            <h2 class="section-title">Étoile disponible !</h2>
            <p class="section-sub" style="color:#444;">${esc(curP.emoji)} ${esc(curP.name)}, veux-tu acheter une ⭐ Étoile pour <strong>${g.starCost} 🪙</strong> ?</p>
            ${myTurn ? `
              <div style="display:flex;gap:10px;">
                <button id="mp-star-no" class="btn-pill-soft" style="flex:1;">Garder mes 🪙</button>
                <button id="mp-star-yes" class="btn-pill-dark" style="flex:1;background:#D97706;">⭐ Acheter !</button>
              </div>` : `<div class="online-info-banner">⏳ Choix de ${esc(curP.name)}…</div>`}
          </div>`;
      } else if (g.phase === 'event') {
        const ev = g.eventData;
        body = `
          ${renderHudHTML()}
          <div class="card-surface" style="text-align:center;padding:26px 18px;${ev.isChaos?'background:#27272A;color:#fff;':''}">
            <div style="font-size:3rem;margin-bottom:4px;">${ev.icon}</div>
            <h2 class="section-title">${esc(ev.title)}</h2>
            <p style="font-size:0.9rem;opacity:0.88;margin:0 0 16px;">${esc(ev.desc)}</p>
            ${myTurn ? `<button id="mp-ev-ok" class="btn-pill-pink" style="width:100%;">Continuer →</button>`
              : `<div class="online-info-banner">⏳ En attente de ${esc(curP.name)}…</div>`}
          </div>`;
      } else if (g.phase === 'shop') {
        const p = g.players[g.turn];
        body = `
          ${renderHudHTML()}
          <div class="card-surface">
            <h2 class="section-title" style="text-align:center;">🛍️ Boutique de ${esc(curP.name)}</h2>
            <p class="section-sub" style="text-align:center;">Tu as <strong>${p.coins} 🪙</strong> (${p.items.length}/2 objets)</p>
            <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px;">
              ${g.shopItems.map(id => {
                const it = ITEMS[id];
                const can = myTurn && p.coins >= it.price && p.items.length < 2;
                return `<div class="mp-shop-item">
                  <div><div style="font-weight:800;font-size:0.86rem;">${it.icon} ${it.name}</div><div style="font-size:0.72rem;color:var(--ink-muted);">${it.desc}</div></div>
                  <button class="btn-pill-dark" data-mpbuy="${id}" style="padding:7px 12px;font-size:0.76rem;${can?'':'opacity:0.4;'}" ${can?'':'disabled'}>${it.price} 🪙</button>
                </div>`;
              }).join('')}
            </div>
            ${myTurn ? `<button id="mp-shop-skip" class="btn-pill-soft" style="width:100%;">Passer & continuer →</button>`
              : `<div class="online-info-banner warn">⏳ ${esc(curP.name)} fait ses achats…</div>`}
          </div>`;
      } else if (g.phase === 'mg_intro') {
        const mg = g.mg;
        const def = MG_LIST.find(m => m.id === mg.id);
        body = `
          ${renderHudHTML()}
          <div class="card-surface mp-mg-card">
            <div style="font-family:var(--font-mono);font-size:0.74rem;color:var(--ink-muted);">${mg.isDuel?'⚔️ CASE DUEL — 4 🪙 EN JEU':'🎮 MINI-JEU DE FIN DE TOUR — +5 🪙'}</div>
            <div style="font-size:3rem;">${def.icon}</div>
            <h2 class="section-title" style="margin:0;">${def.name}</h2>
            <p class="section-sub" style="margin:0;">${def.desc}</p>
            ${isHost || !online
              ? `<button id="mp-mg-go" class="btn-pill-pink" style="width:100%;">C'est parti !</button>`
              : `<div class="online-info-banner warn">⏳ ${esc(partner.name)} lance le mini-jeu…</div>`}
          </div>`;
      } else if (g.phase === 'mg_play') {
        body = renderHudHTML() + renderMiniGamePlay();
      } else if (g.phase === 'mg_end') {
        const mg = g.mg;
        const wP = mg.winner === 1 ? state.p1 : mg.winner === 2 ? state.p2 : null;
        body = `
          ${renderHudHTML()}
          <div class="card-surface mp-mg-card">
            <div style="font-size:2.8rem;">${wP ? '🏆' : '🤝'}</div>
            <h2 class="section-title" style="margin:0;">${wP ? `${esc(wP.emoji)} ${esc(wP.name)} gagne !` : 'Égalité !'}</h2>
            <p class="section-sub" style="margin:0;">${esc(mg.summary)}</p>
            ${isHost || !online
              ? `<button id="mp-mg-next" class="btn-pill-pink" style="width:100%;">${mg.isDuel ? 'Retour au plateau →' : (g.round < g.roundsTotal ? `Tour ${g.round+1} →` : '⭐ Étoiles Bonus !')}</button>`
              : `<div class="online-info-banner warn">⏳ En attente de ${esc(partner.name)}…</div>`}
          </div>`;
      } else if (g.phase === 'bonus') {
        const b = g.bonusInfo;
        const label = (n) => n ? `${(n===1?state.p1:state.p2).emoji} ${(n===1?state.p1:state.p2).name} (+1 ⭐)` : 'Égalité (0 ⭐)';
        body = `
          <div class="card-surface" style="text-align:center;padding:26px 18px;">
            <div style="font-size:2.8rem;margin-bottom:6px;">🌟</div>
            <h2 class="section-title">Étoiles Bonus !</h2>
            <div style="display:flex;flex-direction:column;gap:10px;margin:14px 0;">
              <div class="bg-lavender" style="color:var(--ink-on-pastel);padding:12px;border-radius:14px;">
                <div style="font-size:0.74rem;font-weight:700;opacity:0.8;">🏆 Étoile Mini-Jeux</div>
                <div style="font-family:var(--font-serif);font-size:1.15rem;font-weight:800;">${esc(label(b.bMg))}</div>
              </div>
              <div class="bg-cream" style="color:var(--ink-on-pastel);padding:12px;border-radius:14px;">
                <div style="font-size:0.74rem;font-weight:700;opacity:0.8;">🪙 Étoile Richesse (record de pièces)</div>
                <div style="font-family:var(--font-serif);font-size:1.15rem;font-weight:800;">${esc(label(b.bRich))}</div>
              </div>
            </div>
            ${isHost || !online
              ? `<button id="mp-show-podium" class="btn-pill-pink" style="width:100%;">🏆 Voir le grand gagnant !</button>`
              : `<div class="online-info-banner warn">⏳ En attente de ${esc(partner.name)}…</div>`}
          </div>`;
      } else {
        const p1 = g.players[1], p2 = g.players[2];
        const w = (p1.stars > p2.stars || (p1.stars === p2.stars && p1.coins > p2.coins)) ? state.p1
          : (p2.stars > p1.stars || (p1.stars === p2.stars && p2.coins > p1.coins)) ? state.p2 : null;
        body = `
          <div class="card-surface" style="text-align:center;padding:28px 18px;">
            <div style="font-size:3.2rem;margin-bottom:6px;">👑</div>
            <h2 class="section-title">${w ? `${esc(w.emoji)} ${esc(w.name)} remporte la Party !` : 'Égalité légendaire !'}</h2>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:16px 0;">
              <div class="bg-rose" style="color:var(--ink-on-pastel);padding:14px;border-radius:16px;">
                <div style="font-weight:800;">${esc(state.p1.emoji)} ${esc(state.p1.name)}</div>
                <div style="font-family:var(--font-serif);font-size:1.7rem;font-weight:800;">${p1.stars} ⭐</div>
                <div style="font-family:var(--font-mono);font-size:0.78rem;">${p1.coins} 🪙</div>
              </div>
              <div class="bg-mint" style="color:var(--ink-on-pastel);padding:14px;border-radius:16px;">
                <div style="font-weight:800;">${esc(state.p2.emoji)} ${esc(state.p2.name)}</div>
                <div style="font-family:var(--font-serif);font-size:1.7rem;font-weight:800;">${p2.stars} ⭐</div>
                <div style="font-family:var(--font-mono);font-size:0.78rem;">${p2.coins} 🪙</div>
              </div>
            </div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              <div style="display:flex;gap:10px;">
                <button id="mp-rep" class="btn-pill-pink" style="flex:1;">Rejouer</button>
                <button id="mp-hom" class="btn-pill-soft" style="flex:1;">Menu</button>
              </div>
              <button id="mp-gage" class="btn-pill-dark" style="width:100%;">🎯 Roue des gages</button>
            </div>
          </div>`;
      }

      main.innerHTML = topbarHTML('Duo Party', `T${g.round}/${g.roundsTotal}`, RULES) + `<div class="game-scroll">${body}</div>`;
      bindTopbar('Duo Party', RULES);

      if (g.phase === 'setup' && isHost) {
        const sync = () => { if (online) OnlineMgr.send({ type: 'mp_config', roundsTotal: g.roundsTotal, starCost: g.starCost }); };
        main.querySelectorAll('[data-mpr]').forEach(b => b.onclick = () => { Sound.click(); g.roundsTotal = +b.dataset.mpr; sync(); render(); });
        main.querySelectorAll('[data-mpc]').forEach(b => b.onclick = () => { Sound.click(); g.starCost = +b.dataset.mpc; sync(); render(); });
        document.getElementById('mp-go').onclick = () => {
          Sound.pop();
          g.round = 1; g.turn = 1; g.starPos = pickNewStarPos(0);
          g.players = {
            1: { pos: 0, coins: 10, stars: 0, items: [], mgWins: 0, peakCoins: 10 },
            2: { pos: 0, coins: 10, stars: 0, items: [], mgWins: 0, peakCoins: 10 }
          };
          g.diceDisplay = '?'; g.activeBuff = null; g.recorded = false; g.bonusInfo = null;
          g.statusMsg = `Tour 1/${g.roundsTotal} — À ${state.p1.emoji} ${state.p1.name} !`;
          if (online) OnlineMgr.send({ type: 'mp_start', snap: getStateSnapshot() });
          g.phase = 'board'; render();
        };
      } else if (g.phase === 'board' && myTurn) {
        main.querySelectorAll('[data-mpitem]').forEach(b => b.onclick = () => useItem(b.dataset.mpitem, false));
        const rBtn = document.getElementById('mp-roll');
        if (rBtn) rBtn.onclick = () => doRoll(false);
      } else if (g.phase === 'star_prompt' && myTurn) {
        const handleStar = (bought) => {
          let nextStarPos = g.starPos;
          if (bought) {
            addCoins(g.turn, -g.starCost);
            g.players[g.turn].stars++;
            nextStarPos = pickNewStarPos(g.starPos);
            g.starPos = nextStarPos;
            Sound.win(); Confetti.fire(65);
          } else Sound.click();
          if (online) OnlineMgr.send({ type: 'mp_star_choice', by: g.turn, bought, nextStarPos, pendingSteps: g.pendingSteps });
          g.phase = 'board'; render();
          stepMovement(g.turn, g.pendingSteps, true);
        };
        document.getElementById('mp-star-yes').onclick = () => handleStar(true);
        document.getElementById('mp-star-no').onclick = () => handleStar(false);
      } else if (g.phase === 'event' && myTurn) {
        document.getElementById('mp-ev-ok').onclick = () => finishPlayerTurn(true);
      } else if (g.phase === 'shop' && myTurn) {
        main.querySelectorAll('[data-mpbuy]').forEach(b => b.onclick = () => buyShopItem(b.dataset.mpbuy, false));
        document.getElementById('mp-shop-skip').onclick = () => finishPlayerTurn(true);
      } else if (g.phase === 'mg_intro' && (isHost || !online)) {
        document.getElementById('mp-mg-go').onclick = () => {
          Sound.pop();
          if (online) OnlineMgr.send({ type: 'mp_mg_start' });
          startMiniGamePlay();
        };
      } else if (g.phase === 'mg_play') {
        const mg = g.mg;
        const myNum = online ? OnlineMgr.myNum() : mg.localTurn;
        if (mg.id === 'reflex') {
          const tap = (pNum) => {
            if (mg.resolved) return;
            if (mg.stage === 'go') {
              const ms = Math.round(performance.now() - mg.goTime);
              if (online) OnlineMgr.send({ type: 'mp_mg_res', by: pNum, val: ms });
              finalizeMiniGame(pNum, `${(pNum===1?state.p1:state.p2).name} : ${ms} ms !`, online);
            } else {
              if (online) OnlineMgr.send({ type: 'mp_mg_res', by: pNum, val: -1 });
              finalizeMiniGame(pNum === 1 ? 2 : 1, `Faux départ de ${(pNum===1?state.p1:state.p2).name} !`, online);
            }
          };
          const b = document.getElementById('mp-rf-tap');
          if (b) b.onpointerdown = () => tap(OnlineMgr.myNum());
          main.querySelectorAll('[data-mprf]').forEach(el => el.onpointerdown = () => tap(+el.dataset.mprf));
        } else if (mg.id === 'math') {
          main.querySelectorAll('[data-mpm]').forEach(b => b.onclick = () => {
            const pNum = online ? myNum : mg.localTurn;
            const qObj = pNum === 1 ? mg.p1Q : mg.p2Q;
            const ok = (+b.dataset.mpm === qObj.ans);
            const ms = Math.round(performance.now() - mg.startAt);
            if (online) {
              if (pNum === 1) mg.res1 = ok; else mg.res2 = ok;
              OnlineMgr.send({ type: 'mp_mg_res', by: pNum, val: ok });
              if (ok) finalizeMiniGame(pNum, `${(pNum===1?state.p1:state.p2).name} a répondu en premier !`, false);
              else if (mg.res1 === false && mg.res2 === false) finalizeMiniGame(0, 'Deux mauvaises réponses !', false);
              else render();
            } else {
              const scoreVal = ok ? ms : 999999;
              if (pNum === 1) { mg.res1 = scoreVal; mg.localTurn = 2; Sound.pop(); startMiniGamePlay(); }
              else {
                mg.res2 = scoreVal;
                const w = mg.res1 < mg.res2 ? 1 : mg.res2 < mg.res1 ? 2 : 0;
                const fmt = (v) => v >= 99999 ? 'raté' : `${(v/1000).toFixed(2)}s`;
                finalizeMiniGame(w, `${state.p1.name}: ${fmt(mg.res1)} vs ${state.p2.name}: ${fmt(mg.res2)}`, false);
              }
            }
          });
        } else if (mg.id === 'chrono') {
          const stop = document.getElementById('mp-ch-stop');
          if (stop) stop.onclick = () => {
            const el = (performance.now() - mg.startAt) / 1000;
            Sound.click();
            submitChrono(online ? myNum : mg.localTurn, el);
          };
        } else if (mg.id === 'rps') {
          main.querySelectorAll('[data-rps]').forEach(b => b.onclick = () => {
            const pick = b.dataset.rps; Sound.click();
            if (online) {
              if (myNum === 1) mg.c1 = pick; else mg.c2 = pick;
              OnlineMgr.send({ type: 'mp_rps_pick', by: myNum, pick });
              if (mg.c1 && mg.c2) handleRpsRound(); else render();
            } else {
              if (mg.localPick === 1) { mg.c1 = pick; mg.localPick = 2; render(); }
              else { mg.c2 = pick; handleRpsRound(); }
            }
          });
        } else if (mg.id === 'sprint') {
          const sb = document.getElementById('mp-sp-btn');
          if (sb) sb.onpointerdown = () => {
            if (!mg.running) return;
            if (myNum === 1) mg.c1++; else mg.c2++;
            const c = document.getElementById('mp-sp-cnt');
            if (c) c.textContent = String(myNum === 1 ? mg.c1 : mg.c2);
            Sound.tick(520 + (myNum===1?mg.c1:mg.c2)*12);
          };
          main.querySelectorAll('[data-mpsp]').forEach(el => el.onpointerdown = () => {
            if (!mg.running) return;
            const n = +el.dataset.mpsp;
            if (n === 1) mg.c1++; else mg.c2++;
            const c = document.getElementById(`mp-sp-c${n}`);
            if (c) c.textContent = String(n === 1 ? mg.c1 : mg.c2);
          });
        } else if (mg.id === 'flash') {
          main.querySelectorAll('[data-fl]').forEach(b => b.onclick = () => {
            Sound.click();
            mg.typed.push(b.dataset.fl);
            if (mg.typed.length >= mg.seq.length) {
              const ok = mg.typed.every((v, i) => v === mg.seq[i]);
              const scoreVal = ok ? Math.round(performance.now() - mg.startAt) : 999999;
              if (online) {
                if (myNum === 1) mg.res1 = scoreVal; else mg.res2 = scoreVal;
                OnlineMgr.send({ type: 'mp_mg_res', by: myNum, val: scoreVal });
                if (mg.res1 !== null && mg.res2 !== null) resolveFlash(); else render();
              } else {
                if (mg.localTurn === 1) { mg.res1 = scoreVal; mg.localTurn = 2; startMiniGamePlay(); }
                else { mg.res2 = scoreVal; resolveFlash(); }
              }
            } else render();
          });
        }
      } else if (g.phase === 'mg_end' && (isHost || !online)) {
        document.getElementById('mp-mg-next').onclick = () => advanceAfterMiniGame(false);
      } else if (g.phase === 'bonus' && (isHost || !online)) {
        document.getElementById('mp-show-podium').onclick = () => {
          if (online) OnlineMgr.send({ type: 'mp_finish' });
          finishPartyGame();
        };
      } else if (g.phase === 'end') {
        document.getElementById('mp-rep').onclick = () => {
          Sound.pop();
          if (online) OnlineMgr.send({ type: 'mp_restart' });
          g.phase = 'setup'; g.recorded = false; g.bonusInfo = null; g.mg = null; render();
        };
        document.getElementById('mp-hom').onclick = () => { Sound.click(); switchTab('hub'); };
        document.getElementById('mp-gage').onclick = () => { Sound.click(); switchTab('gages'); };
      }
    }

    render();
  }

  window.DUO_EXTRA_GAMES = Object.assign(window.DUO_EXTRA_GAMES || {}, {
    duoparty: initDuoPartyGame
  });
})();
