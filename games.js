/* ==========================================================================
   DUO. — 6 nouveaux jeux (Local & En ligne via OnlineMgr)
   Puissance 4, Dessine & Devine, Bataille Navale, Quiz Duo, Mot Mystère, Memory
   ========================================================================== */
(function () {
  /* ==========================================================================
     JEU 13 : PUISSANCE 4 (7×6 — Local & En ligne)
     ========================================================================== */
  function initPuissance4Game() {
    const main = document.getElementById('main-view');
    const RULES = "Aligne 4 pions de ta couleur à l'horizontale, la verticale ou en diagonale avant ton partenaire !";
    const ROWS = 6, COLS = 7;

    const g = {
      phase: 'setup', // setup | play | roundEnd | matchEnd
      targetWins: 2,
      scores: { p1: 0, p2: 0 },
      turn: 1,
      board: [],
      winCells: [],
      lastCell: null,
      roundWinner: 0, // 0 draw, 1 p1, 2 p2
      recorded: false
    };

    function emptyBoard() {
      return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    }

    function findWin(board, r, c, p) {
      const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
      for (const [dr, dc] of dirs) {
        const line = [[r, c]];
        for (const sign of [1, -1]) {
          let nr = r + dr * sign, nc = c + dc * sign;
          while (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && board[nr][nc] === p) {
            line.push([nr, nc]);
            nr += dr * sign; nc += dc * sign;
          }
        }
        if (line.length >= 4) return line;
      }
      return null;
    }

    function isBoardFull(board) {
      return board[0].every(v => v !== 0);
    }

    function dropInCol(col, fromRemote) {
      if (g.phase !== 'play') return false;
      const online = OnlineMgr.isOnline();
      if (!fromRemote && online && OnlineMgr.myNum() !== g.turn) {
        showToast('Attends ton tour !');
        return false;
      }
      let row = -1;
      for (let r = ROWS - 1; r >= 0; r--) {
        if (g.board[r][col] === 0) { row = r; break; }
      }
      if (row === -1) return false;

      const p = g.turn;
      g.board[row][col] = p;
      g.lastCell = `${row}:${col}`;
      Sound.pop();

      if (!fromRemote && online) {
        OnlineMgr.send({ type: 'p4_drop', col });
      }

      const win = findWin(g.board, row, col, p);
      if (win) {
        g.winCells = win.map(([rr, cc]) => `${rr}:${cc}`);
        g.roundWinner = p;
        if (p === 1) g.scores.p1++; else g.scores.p2++;
        const matchOver = g.scores.p1 >= g.targetWins || g.scores.p2 >= g.targetWins;
        g.phase = matchOver ? 'matchEnd' : 'roundEnd';
        if (matchOver && !g.recorded) {
          g.recorded = true;
          recordMatch('puissance4', 'Puissance 4', p === 1 ? 'p1' : 'p2', `${g.scores.p1}-${g.scores.p2}`);
          Confetti.fire(95);
        }
        Sound.win();
      } else if (isBoardFull(g.board)) {
        g.roundWinner = 0;
        g.phase = 'roundEnd';
        Sound.buzz();
      } else {
        g.turn = p === 1 ? 2 : 1;
      }
      render();
      return true;
    }

    function startRound(starter) {
      g.board = emptyBoard();
      g.winCells = [];
      g.lastCell = null;
      g.turn = starter || 1;
      g.phase = 'play';
      render();
    }

    if (OnlineMgr.isOnline()) {
      OnlineMgr.setGameHandler((msg) => {
        if (msg.type === '__peer_status__') { render(); return; }
        if (msg.type === 'p4_start') {
          g.targetWins = msg.targetWins; g.scores = { p1: 0, p2: 0 }; g.recorded = false;
          startRound(1);
        } else if (msg.type === 'p4_drop') {
          dropInCol(msg.col, true);
        } else if (msg.type === 'p4_next') {
          startRound(msg.starter);
        } else if (msg.type === 'p4_restart') {
          g.phase = 'setup'; g.scores = { p1: 0, p2: 0 }; g.recorded = false; render();
        }
      });
    }

    function render() {
      const online = OnlineMgr.isOnline();
      const isHost = !online || OnlineMgr.isHost();
      const myTurn = !online || OnlineMgr.myNum() === g.turn;
      const curP = g.turn === 1 ? state.p1 : state.p2;
      const partner = OnlineMgr.partnerProfile();
      let body = '';

      if (g.phase === 'setup') {
        body = `
          ${online ? `<div class="online-info-banner ${OnlineMgr.isPeerConnected()?'live':'warn'}">${OnlineMgr.isPeerConnected()?`🟢 En ligne avec ${esc(partner.emoji)} ${esc(partner.name)}`:'🟡 En attente de ton partenaire…'}</div>` : ''}
          <div class="card-surface">
            <h2 class="section-title">Puissance 4 🔴🟡</h2>
            <p class="section-sub">Le classique indémodable ! Aligne 4 pions pour gagner la manche.</p>
            ${isHost ? `
              <div style="margin-bottom:18px;">
                <div style="font-size:0.78rem;font-weight:700;margin-bottom:6px;">Format</div>
                <div class="pill-group">
                  <button class="pill-opt ${g.targetWins===1?'active':''}" data-p4w="1">1 manche</button>
                  <button class="pill-opt ${g.targetWins===2?'active':''}" data-p4w="2">BO3</button>
                  <button class="pill-opt ${g.targetWins===3?'active':''}" data-p4w="3">BO5</button>
                </div>
              </div>
              <button id="p4-go" class="btn-pill-pink" style="width:100%;">Jouer</button>
            ` : `<div class="online-info-banner warn">⏳ En attente que ${esc(partner.name)} lance la partie…</div>`}
          </div>`;
      } else {
        let cellsHTML = '';
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            const v = g.board[r][c];
            const key = `${r}:${c}`;
            const isWin = g.winCells.includes(key);
            const isLast = g.lastCell === key;
            cellsHTML += `<button class="p4-cell ${isWin?'win':''}" data-p4c="${c}" aria-label="Colonne ${c+1}">${v ? `<span class="p4-disc p${v} ${isLast?'last':''}"></span>` : ''}</button>`;
          }
        }
        const statusText = g.phase === 'play'
          ? (online ? (myTurn ? `À toi ! (${g.turn===1?'Rose':'Jaune'})` : `Tour de ${esc(curP.emoji)} ${esc(curP.name)}…`) : `Tour de ${esc(curP.emoji)} ${esc(curP.name)} (${g.turn===1?'Rose':'Jaune'})`)
          : (g.roundWinner === 0 ? 'Match nul !' : `🏆 ${(g.roundWinner===1?state.p1:state.p2).emoji} ${(g.roundWinner===1?state.p1:state.p2).name} gagne !`);

        body = `
          <div class="mini-score-strip">
            <span style="color:var(--accent-pink);">${esc(state.p1.emoji)} ${esc(state.p1.name)} (${g.scores.p1})</span>
            <span class="vs-pill">Obj. ${g.targetWins}</span>
            <span style="color:#D97706;">(${g.scores.p2}) ${esc(state.p2.name)} ${esc(state.p2.emoji)}</span>
          </div>
          <div class="card-surface" style="text-align:center;">
            <div style="font-weight:800;margin-bottom:10px;">${statusText}</div>
            <div class="p4-drop-row">
              ${Array.from({ length: COLS }, (_, c) => `<button class="p4-drop-btn" data-p4c="${c}" ${g.phase!=='play'||!myTurn||g.board[0][c]!==0?'disabled':''}>↓</button>`).join('')}
            </div>
            <div class="p4-board">${cellsHTML}</div>
            ${g.phase === 'roundEnd' ? (isHost
              ? `<button id="p4-next" class="btn-pill-pink" style="width:100%;margin-top:12px;">Manche suivante →</button>`
              : `<div class="online-info-banner warn" style="margin-top:12px;">⏳ ${esc(partner.name)} lance la manche suivante…</div>`) : ''}
            ${g.phase === 'matchEnd' ? `
              <div style="display:flex;gap:10px;margin-top:12px;">
                <button id="p4-rep" class="btn-pill-pink" style="flex:1;">Rejouer</button>
                <button id="p4-hom" class="btn-pill-soft" style="flex:1;">Menu</button>
              </div>` : ''}
          </div>`;
      }

      main.innerHTML = topbarHTML('Puissance 4', `${g.scores.p1}–${g.scores.p2}`, RULES) + `<div class="game-scroll">${body}</div>`;
      bindTopbar('Puissance 4', RULES);

      if (g.phase === 'setup' && isHost) {
        main.querySelectorAll('[data-p4w]').forEach(b => b.onclick = () => { Sound.click(); g.targetWins = +b.dataset.p4w; render(); });
        document.getElementById('p4-go').onclick = () => {
          Sound.pop(); g.scores = { p1: 0, p2: 0 }; g.recorded = false;
          if (online) OnlineMgr.send({ type: 'p4_start', targetWins: g.targetWins });
          startRound(1);
        };
      } else if (g.phase === 'play') {
        main.querySelectorAll('[data-p4c]').forEach(el => el.onclick = () => dropInCol(+el.dataset.p4c, false));
      } else if (g.phase === 'roundEnd' && isHost) {
        document.getElementById('p4-next').onclick = () => {
          Sound.pop();
          const starter = g.roundWinner === 1 ? 2 : 1;
          if (online) OnlineMgr.send({ type: 'p4_next', starter });
          startRound(starter);
        };
      } else if (g.phase === 'matchEnd') {
        document.getElementById('p4-rep').onclick = () => {
          Sound.pop();
          if (online) OnlineMgr.send({ type: 'p4_restart' });
          g.phase = 'setup'; g.scores = { p1: 0, p2: 0 }; g.recorded = false; render();
        };
        document.getElementById('p4-hom').onclick = () => { Sound.click(); switchTab('hub'); };
      }
    }

    render();
  }

  /* ==========================================================================
     JEU 14 : DESSINE & DEVINE (Pictionary Canvas temps réel)
     ========================================================================== */
  function initDessineGame() {
    const main = document.getElementById('main-view');
    const RULES = "Dessine le mot secret avec ton doigt sans écrire de lettres ni de chiffres ! En ligne, le dessin apparaît en direct chez ton partenaire qui peut proposer ses réponses dans le chat.";
    const WORDS = (window.DUO_EXTRA_DATA && window.DUO_EXTRA_DATA.dessineWords) || ['Chat', 'Soleil', 'Pizza', 'Avion'];
    const COLORS = ['#18181B', '#E84C88', '#EF4444', '#F59E0B', '#22C55E', '#3B82F6', '#8B5CF6'];
    const CW = 360, CH = 300;

    const g = {
      phase: 'setup', // setup | curtain | play | turn_end | end
      duration: 90,
      roundsTotal: 2,
      round: 1,
      drawer: 1,
      word: '',
      timeLeft: 90,
      scores: { p1: 0, p2: 0 },
      strokes: [], // array of { color, size, pts: [[nx,ny], ...] }
      color: '#18181B',
      brushSize: 6,
      eraser: false,
      guesses: [],
      roundResult: null, // { found: bool, word, by }
      recorded: false
    };

    function redrawCanvas() {
      const canvas = document.getElementById('ds-canvas');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, CW, CH);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      g.strokes.forEach(s => {
        if (!s.pts || !s.pts.length) return;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.size;
        ctx.beginPath();
        s.pts.forEach(([nx, ny], idx) => {
          const x = nx * CW, y = ny * CH;
          if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        if (s.pts.length === 1) ctx.lineTo(s.pts[0][0] * CW + 0.1, s.pts[0][1] * CH);
        ctx.stroke();
      });
    }

    function appendSegment(color, size, x0, y0, x1, y1) {
      const canvas = document.getElementById('ds-canvas');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      ctx.strokeStyle = color;
      ctx.lineWidth = size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(x0 * CW, y0 * CH);
      ctx.lineTo(x1 * CW, y1 * CH);
      ctx.stroke();
    }

    function startTimer(isAuth) {
      TimerMgr.clearAll();
      g.timeLeft = g.duration;
      TimerMgr.setInterval(() => {
        if (g.phase !== 'play') return;
        g.timeLeft = Math.max(0, g.timeLeft - 1);
        const el = document.getElementById('ds-timer');
        if (el) el.textContent = g.timeLeft + 's';
        if (g.timeLeft <= 5 && g.timeLeft > 0) Sound.beep();
        if (g.timeLeft <= 0 && isAuth) {
          finishTurn(false, true);
        }
      }, 1000);
    }

    function finishTurn(found, broadcast) {
      if (g.phase !== 'play') return;
      TimerMgr.clearAll();
      const guesser = g.drawer === 1 ? 2 : 1;
      if (found) {
        if (guesser === 1) g.scores.p1++; else g.scores.p2++;
        Sound.win(); Confetti.fire(55);
      } else {
        Sound.boom();
      }
      g.roundResult = { found, word: g.word, guesser };
      if (broadcast && OnlineMgr.isOnline()) {
        OnlineMgr.send({ type: 'ds_turn_end', found, word: g.word, guesser, scores: g.scores });
      }
      g.phase = 'turn_end';
      render();
    }

    function beginCurtain(round, drawer, word) {
      TimerMgr.clearAll();
      g.round = round;
      g.drawer = drawer;
      g.word = word || '';
      g.strokes = [];
      g.guesses = [];
      g.roundResult = null;
      g.timeLeft = g.duration;
      g.phase = 'curtain';
      render();
    }

    function beginPlay() {
      g.phase = 'play';
      render();
      redrawCanvas();
      const isAuth = !OnlineMgr.isOnline() || OnlineMgr.myNum() === g.drawer;
      startTimer(isAuth);
    }

    if (OnlineMgr.isOnline()) {
      OnlineMgr.setGameHandler((msg) => {
        if (msg.type === '__peer_status__') { render(); return; }
        if (msg.type === 'ds_start') {
          g.duration = msg.duration; g.roundsTotal = msg.roundsTotal; g.scores = { p1: 0, p2: 0 }; g.recorded = false;
          beginCurtain(1, 1, '');
        } else if (msg.type === 'ds_go') {
          // Drawer keeps secret word; guesser intentionally receives empty word
          if (OnlineMgr.myNum() !== g.drawer) g.word = '';
          beginPlay();
        } else if (msg.type === 'ds_stroke') {
          if (g.phase !== 'play') return;
          if (msg.isStart) {
            g.strokes.push({ color: msg.color, size: msg.size, pts: [[msg.x, msg.y]] });
            appendSegment(msg.color, msg.size, msg.x, msg.y, msg.x, msg.y);
          } else {
            let st = g.strokes[g.strokes.length - 1];
            if (!st) { st = { color: msg.color, size: msg.size, pts: [] }; g.strokes.push(st); }
            const prev = st.pts[st.pts.length - 1] || [msg.x, msg.y];
            st.pts.push([msg.x, msg.y]);
            appendSegment(st.color, st.size, prev[0], prev[1], msg.x, msg.y);
          }
        } else if (msg.type === 'ds_clear') {
          g.strokes = []; redrawCanvas();
        } else if (msg.type === 'ds_undo') {
          g.strokes.pop(); redrawCanvas();
        } else if (msg.type === 'ds_guess') {
          if (g.phase !== 'play') return;
          const hit = (OnlineMgr.myNum() === g.drawer) && (normalizeWord(msg.text) === normalizeWord(g.word));
          g.guesses.unshift({ by: msg.by, text: msg.text, hit });
          if (hit) {
            finishTurn(true, true);
          } else {
            Sound.click();
            updateGuessLogDOM();
          }
        } else if (msg.type === 'ds_turn_end') {
          TimerMgr.clearAll();
          g.scores = { ...msg.scores };
          g.roundResult = { found: msg.found, word: msg.word, guesser: msg.guesser };
          if (msg.found) { Sound.win(); Confetti.fire(55); } else Sound.boom();
          g.phase = 'turn_end'; render();
        } else if (msg.type === 'ds_next') {
          if (msg.done) {
            g.scores = { ...msg.scores };
            if (!g.recorded) {
              g.recorded = true;
              const w = g.scores.p1 > g.scores.p2 ? 'p1' : g.scores.p2 > g.scores.p1 ? 'p2' : 'draw';
              recordMatch('dessine', 'Dessine & Devine', w, `${g.scores.p1}-${g.scores.p2}`);
              Sound.win(); Confetti.fire(95);
            }
            g.phase = 'end'; render();
          } else {
            const w = OnlineMgr.myNum() === msg.drawer ? (DeckMgr.drawOne('dessine', WORDS)) : '';
            beginCurtain(msg.round, msg.drawer, w);
          }
        } else if (msg.type === 'ds_restart') {
          g.phase = 'setup'; g.scores = { p1: 0, p2: 0 }; g.recorded = false; render();
        }
      });
    }

    function updateGuessLogDOM() {
      const box = document.getElementById('ds-guess-log');
      if (!box) return;
      box.innerHTML = g.guesses.slice(0, 6).map(item => {
        const p = item.by === 1 ? state.p1 : state.p2;
        return `<div class="ds-guess-item ${item.hit?'hit':''}">${esc(p.emoji)} <b>${esc(item.text)}</b>${item.hit ? ' ✓' : ''}</div>`;
      }).join('');
    }

    function bindCanvas() {
      const canvas = document.getElementById('ds-canvas');
      if (!canvas) return;
      const online = OnlineMgr.isOnline();
      let drawing = false;
      let lastSendTs = 0;

      const getPos = (e) => {
        const rect = canvas.getBoundingClientRect();
        return [
          Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
          Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
        ];
      };

      canvas.addEventListener('pointerdown', (e) => {
        drawing = true;
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
        const [x, y] = getPos(e);
        const col = g.eraser ? '#FFFFFF' : g.color;
        const sz = g.eraser ? 18 : g.brushSize;
        g.strokes.push({ color: col, size: sz, pts: [[x, y]] });
        appendSegment(col, sz, x, y, x, y);
        if (online) OnlineMgr.send({ type: 'ds_stroke', isStart: true, color: col, size: sz, x, y });
      });

      canvas.addEventListener('pointermove', (e) => {
        if (!drawing) return;
        const now = performance.now();
        if (now - lastSendTs < 18) return;
        lastSendTs = now;
        const [x, y] = getPos(e);
        const st = g.strokes[g.strokes.length - 1];
        if (!st) return;
        const prev = st.pts[st.pts.length - 1];
        st.pts.push([x, y]);
        appendSegment(st.color, st.size, prev[0], prev[1], x, y);
        if (online) OnlineMgr.send({ type: 'ds_stroke', isStart: false, color: st.color, size: st.size, x, y });
      });

      const stop = () => { drawing = false; };
      canvas.addEventListener('pointerup', stop);
      canvas.addEventListener('pointercancel', stop);
    }

    function render() {
      const online = OnlineMgr.isOnline();
      const isHost = !online || OnlineMgr.isHost();
      const iAmDrawer = !online || OnlineMgr.myNum() === g.drawer;
      const drawerP = g.drawer === 1 ? state.p1 : state.p2;
      const guessP = g.drawer === 1 ? state.p2 : state.p1;
      const partner = OnlineMgr.partnerProfile();
      let body = '';

      if (g.phase === 'setup') {
        body = `
          ${online ? `<div class="online-info-banner ${OnlineMgr.isPeerConnected()?'live':'warn'}">${OnlineMgr.isPeerConnected()?`🟢 En ligne avec ${esc(partner.emoji)} ${esc(partner.name)}`:'🟡 En attente de ton partenaire…'}</div>` : ''}
          <div class="card-surface">
            <h2 class="section-title">Dessine & Devine 🎨</h2>
            <p class="section-sub">Dessine au doigt : ton partenaire voit chaque trait apparaître en temps réel !</p>
            ${isHost ? `
              <div style="margin-bottom:14px;">
                <div style="font-size:0.78rem;font-weight:700;margin-bottom:6px;">Temps pour dessiner</div>
                <div class="pill-group">${[60, 90, 120].map(s => `<button class="pill-opt ${g.duration===s?'active':''}" data-dsd="${s}">${s}s</button>`).join('')}</div>
              </div>
              <div style="margin-bottom:18px;">
                <div style="font-size:0.78rem;font-weight:700;margin-bottom:6px;">Manches</div>
                <div class="pill-group">
                  <button class="pill-opt ${g.roundsTotal===2?'active':''}" data-dsr="2">2 manches (1 chacun)</button>
                  <button class="pill-opt ${g.roundsTotal===4?'active':''}" data-dsr="4">4 manches (2 chacun)</button>
                </div>
              </div>
              <button id="ds-start" class="btn-pill-pink" style="width:100%;">Commencer</button>
            ` : `<div class="online-info-banner warn">⏳ En attente que ${esc(partner.name)} lance…</div>`}
          </div>`;
      } else if (g.phase === 'curtain') {
        body = `
          <div class="card-surface" style="text-align:center;padding:28px 18px;">
            <div style="font-family:var(--font-mono);font-size:0.74rem;color:var(--ink-muted);margin-bottom:6px;">MANCHE ${g.round}/${g.roundsTotal}</div>
            <div style="font-size:2.8rem;margin-bottom:6px;">🎨</div>
            ${iAmDrawer ? `
              <h2 class="section-title">À toi de dessiner, ${esc(drawerP.name)} !</h2>
              <p class="section-sub">${online ? 'Ton mot secret t\'attend.' : `${esc(guessP.name)}, ne regarde pas le mot !`}</p>
              <div style="background:var(--pastel-cream);color:var(--ink-on-pastel);padding:12px 16px;border-radius:16px;font-family:var(--font-serif);font-size:1.55rem;font-weight:800;margin:12px 0 16px;">${esc(g.word)}</div>
              <button id="ds-go" class="btn-pill-pink" style="width:100%;">C'est parti — Dessiner !</button>
            ` : `
              <h2 class="section-title">${esc(drawerP.emoji)} ${esc(drawerP.name)} va dessiner !</h2>
              <p class="section-sub">Prépare-toi à deviner son dessin en direct !</p>
              <div class="online-info-banner warn">⏳ En attente du premier trait…</div>
            `}
          </div>`;
      } else if (g.phase === 'play') {
        body = `
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span style="font-weight:800;font-size:0.86rem;">${iAmDrawer ? `🎨 Dessine : <span style="color:var(--accent-pink);">${esc(g.word)}</span>` : `👀 ${esc(drawerP.name)} dessine…`}</span>
            <span id="ds-timer" style="font-family:var(--font-mono);font-size:1.25rem;font-weight:700;color:var(--accent-pink);">${g.timeLeft}s</span>
          </div>
          <div class="ds-canvas-wrap">
            <canvas id="ds-canvas" width="${CW}" height="${CH}"></canvas>
          </div>
          ${iAmDrawer ? `
            <div class="card-surface" style="padding:10px 12px;">
              <div class="ds-palette">
                ${COLORS.map(c => `<button class="ds-color-dot ${!g.eraser&&g.color===c?'active':''}" data-dsc="${c}" style="background:${c};" aria-label="Couleur"></button>`).join('')}
              </div>
              <div class="ds-toolbar">
                <div style="display:flex;gap:5px;">
                  <button class="ds-tool-btn ${!g.eraser&&g.brushSize===3?'active':''}" data-dss="3">Fin</button>
                  <button class="ds-tool-btn ${!g.eraser&&g.brushSize===6?'active':''}" data-dss="6">Moyen</button>
                  <button class="ds-tool-btn ${!g.eraser&&g.brushSize===11?'active':''}" data-dss="11">Gros</button>
                  <button id="ds-eraser" class="ds-tool-btn ${g.eraser?'active':''}">Gomme</button>
                </div>
                <div style="display:flex;gap:5px;">
                  <button id="ds-undo" class="ds-tool-btn">↩</button>
                  <button id="ds-clear" class="ds-tool-btn">🗑</button>
                </div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px;">
                <button id="ds-skip" class="btn-pill-soft" style="padding:10px;font-size:0.82rem;">Passer</button>
                <button id="ds-found" class="btn-pill-pink" style="padding:10px;font-size:0.82rem;">✓ Trouvé !</button>
              </div>
            </div>
          ` : `
            <div class="card-surface" style="padding:11px 12px;">
              <form id="ds-guess-form" style="display:flex;gap:7px;">
                <input id="ds-guess-in" class="input-field" placeholder="Propose un mot…" autocomplete="off" style="padding:10px 12px;font-size:0.9rem;" />
                <button type="submit" class="btn-pill-pink" style="padding:10px 14px;">OK</button>
              </form>
            </div>
          `}
          <div class="card-surface" style="padding:10px 12px;${g.guesses.length?'':'display:none;'}" id="ds-log-wrap">
            <div id="ds-guess-log" class="ds-guess-log"></div>
          </div>`;
      } else if (g.phase === 'turn_end') {
        const rr = g.roundResult || { found: false, word: g.word, guesser: g.drawer === 1 ? 2 : 1 };
        const isLast = g.round >= g.roundsTotal;
        body = `
          <div class="card-surface" style="text-align:center;padding:24px 18px;">
            <div style="font-size:2.8rem;margin-bottom:4px;">${rr.found ? '🎉' : '⏰'}</div>
            <h2 class="section-title">${rr.found ? 'Trouvé ! +1 point !' : 'Temps écoulé !'}</h2>
            <p class="section-sub">Le mot était : <strong style="color:var(--accent-pink);font-size:1.1rem;">${esc(rr.word)}</strong></p>
            <div class="mini-score-strip" style="margin:12px 0;">
              <span>${esc(state.p1.emoji)} ${esc(state.p1.name)} : ${g.scores.p1}</span>
              <span>${esc(state.p2.name)} : ${g.scores.p2} ${esc(state.p2.emoji)}</span>
            </div>
            ${isHost || !online
              ? `<button id="ds-next" class="btn-pill-pink" style="width:100%;">${isLast ? '🏆 Voir le résultat final' : 'Manche suivante →'}</button>`
              : `<div class="online-info-banner warn">⏳ En attente de ${esc(partner.name)}…</div>`}
          </div>`;
      } else {
        const wt = g.scores.p1 > g.scores.p2 ? `${state.p1.emoji} ${state.p1.name} gagne !` : g.scores.p2 > g.scores.p1 ? `${state.p2.emoji} ${state.p2.name} gagne !` : 'Égalité parfaite !';
        body = `
          <div class="card-surface" style="text-align:center;padding:28px 18px;">
            <div style="font-size:3rem;margin-bottom:6px;">🎨🏆</div>
            <h2 class="section-title">${esc(wt)}</h2>
            <p class="section-sub">${esc(state.p1.name)} : ${g.scores.p1} • ${esc(state.p2.name)} : ${g.scores.p2}</p>
            <div style="display:flex;gap:10px;">
              <button id="ds-rep" class="btn-pill-pink" style="flex:1;">Rejouer</button>
              <button id="ds-hom" class="btn-pill-soft" style="flex:1;">Menu</button>
            </div>
          </div>`;
      }

      main.innerHTML = topbarHTML('Dessine & Devine', `${g.scores.p1}–${g.scores.p2}`, RULES) + `<div class="game-scroll">${body}</div>`;
      bindTopbar('Dessine & Devine', RULES);

      if (g.phase === 'setup' && isHost) {
        main.querySelectorAll('[data-dsd]').forEach(b => b.onclick = () => { Sound.click(); g.duration = +b.dataset.dsd; render(); });
        main.querySelectorAll('[data-dsr]').forEach(b => b.onclick = () => { Sound.click(); g.roundsTotal = +b.dataset.dsr; render(); });
        document.getElementById('ds-start').onclick = () => {
          Sound.pop(); g.scores = { p1: 0, p2: 0 }; g.recorded = false;
          if (online) OnlineMgr.send({ type: 'ds_start', duration: g.duration, roundsTotal: g.roundsTotal });
          const w = (!online || OnlineMgr.myNum() === 1) ? DeckMgr.drawOne('dessine', WORDS) : '';
          beginCurtain(1, 1, w);
        };
      } else if (g.phase === 'curtain' && iAmDrawer) {
        document.getElementById('ds-go').onclick = () => {
          Sound.pop();
          if (online) OnlineMgr.send({ type: 'ds_go' });
          beginPlay();
        };
      } else if (g.phase === 'play') {
        redrawCanvas();
        updateGuessLogDOM();
        if (iAmDrawer) {
          bindCanvas();
          main.querySelectorAll('[data-dsc]').forEach(b => b.onclick = () => {
            g.eraser = false; g.color = b.dataset.dsc;
            main.querySelectorAll('[data-dsc]').forEach(x => x.classList.toggle('active', x.dataset.dsc === g.color));
            const er = document.getElementById('ds-eraser'); if (er) er.classList.remove('active');
          });
          main.querySelectorAll('[data-dss]').forEach(b => b.onclick = () => {
            g.eraser = false; g.brushSize = +b.dataset.dss;
            main.querySelectorAll('[data-dss]').forEach(x => x.classList.toggle('active', +x.dataset.dss === g.brushSize));
            const er = document.getElementById('ds-eraser'); if (er) er.classList.remove('active');
          });
          document.getElementById('ds-eraser').onclick = () => {
            g.eraser = !g.eraser;
            document.getElementById('ds-eraser').classList.toggle('active', g.eraser);
          };
          document.getElementById('ds-undo').onclick = () => {
            Sound.click(); g.strokes.pop(); redrawCanvas();
            if (online) OnlineMgr.send({ type: 'ds_undo' });
          };
          document.getElementById('ds-clear').onclick = () => {
            Sound.click(); g.strokes = []; redrawCanvas();
            if (online) OnlineMgr.send({ type: 'ds_clear' });
          };
          document.getElementById('ds-skip').onclick = () => finishTurn(false, true);
          document.getElementById('ds-found').onclick = () => finishTurn(true, true);
        } else {
          const form = document.getElementById('ds-guess-form');
          if (form) form.onsubmit = (e) => {
            e.preventDefault();
            const inp = document.getElementById('ds-guess-in');
            const text = inp.value.trim();
            if (!text) return;
            inp.value = '';
            Sound.click();
            g.guesses.unshift({ by: OnlineMgr.myNum(), text, hit: false });
            const lw = document.getElementById('ds-log-wrap'); if (lw) lw.style.display = '';
            updateGuessLogDOM();
            OnlineMgr.send({ type: 'ds_guess', by: OnlineMgr.myNum(), text });
          };
        }
      } else if (g.phase === 'turn_end' && (isHost || !online)) {
        document.getElementById('ds-next').onclick = () => {
          Sound.pop();
          if (g.round < g.roundsTotal) {
            const nr = g.round + 1, nd = g.drawer === 1 ? 2 : 1;
            if (online) OnlineMgr.send({ type: 'ds_next', done: false, round: nr, drawer: nd });
            const w = (!online || OnlineMgr.myNum() === nd) ? DeckMgr.drawOne('dessine', WORDS) : '';
            beginCurtain(nr, nd, w);
          } else {
            if (!g.recorded) {
              g.recorded = true;
              const w = g.scores.p1 > g.scores.p2 ? 'p1' : g.scores.p2 > g.scores.p1 ? 'p2' : 'draw';
              recordMatch('dessine', 'Dessine & Devine', w, `${g.scores.p1}-${g.scores.p2}`);
              Sound.win(); Confetti.fire(95);
            }
            if (online) OnlineMgr.send({ type: 'ds_next', done: true, scores: g.scores });
            g.phase = 'end'; render();
          }
        };
      } else if (g.phase === 'end') {
        document.getElementById('ds-rep').onclick = () => {
          Sound.pop();
          if (online) OnlineMgr.send({ type: 'ds_restart' });
          g.phase = 'setup'; g.scores = { p1: 0, p2: 0 }; g.recorded = false; render();
        };
        document.getElementById('ds-hom').onclick = () => { Sound.click(); switchTab('hub'); };
      }
    }

    render();
  }

  /* ==========================================================================
     JEU 15 : BATAILLE NAVALE EXPRESS (6×6 — Flotte [3, 2, 2, 1])
     ========================================================================== */
  function initBatailleNavaleGame() {
    const main = document.getElementById('main-view');
    const RULES = "Grille express 6×6 ! Place tes 4 bateaux (tailles 3, 2, 2, 1) ou laisse le hasard décider. Touche un bateau ennemi = tu rejoues aussitôt ! Coule toute la flotte adverse pour gagner.";
    const SIZE = 6;
    const SHIP_SIZES = [3, 2, 2, 1];

    function randomFleet() {
      const cells = Array(SIZE * SIZE).fill(-1);
      const ships = [];
      for (let sid = 0; sid < SHIP_SIZES.length; sid++) {
        const len = SHIP_SIZES[sid];
        let placed = false;
        for (let tries = 0; tries < 200 && !placed; tries++) {
          const horiz = Math.random() < 0.5;
          const r = Math.floor(Math.random() * (horiz ? SIZE : SIZE - len + 1));
          const c = Math.floor(Math.random() * (horiz ? SIZE - len + 1 : SIZE));
          const idxList = [];
          let ok = true;
          for (let k = 0; k < len; k++) {
            const idx = (r + (horiz ? 0 : k)) * SIZE + (c + (horiz ? k : 0));
            if (cells[idx] !== -1) { ok = false; break; }
            idxList.push(idx);
          }
          if (ok) {
            idxList.forEach(i => cells[i] = sid);
            ships.push({ len, cells: idxList });
            placed = true;
          }
        }
      }
      return { cells, ships };
    }

    const g = {
      phase: 'place', // place | pass_place | wait_ready | curtain | play | end
      placingPlayer: 1,
      fleet1: randomFleet(),
      fleet2: randomFleet(),
      shots1: Array(SIZE * SIZE).fill(0), // P1 shots on P2: 0 unknown, 1 miss, 2 hit, 3 sunk
      shots2: Array(SIZE * SIZE).fill(0), // P2 shots on P1
      ready1: false,
      ready2: false,
      turn: 1,
      winner: 0,
      lastMsg: '',
      recorded: false
    };

    function markSunkIfAny(fleet, shots) {
      fleet.ships.forEach(sh => {
        if (sh.cells.every(ci => shots[ci] === 2 || shots[ci] === 3)) {
          sh.cells.forEach(ci => shots[ci] = 3);
        }
      });
    }

    function allSunk(fleet, shots) {
      return fleet.ships.every(sh => sh.cells.every(ci => shots[ci] === 2 || shots[ci] === 3));
    }

    function fireAt(shooter, idx, fromRemote) {
      if (g.phase !== 'play') return;
      const online = OnlineMgr.isOnline();
      if (!fromRemote && online && OnlineMgr.myNum() !== g.turn) return;
      const shots = shooter === 1 ? g.shots1 : g.shots2;
      const targetFleet = shooter === 1 ? g.fleet2 : g.fleet1;
      if (shots[idx] !== 0) return;

      const hit = targetFleet.cells[idx] !== -1;
      shots[idx] = hit ? 2 : 1;
      if (hit) {
        markSunkIfAny(targetFleet, shots);
        Sound.win();
        const isSunk = shots[idx] === 3;
        g.lastMsg = isSunk ? '💥 Coulé ! Tu rejoues !' : '🔥 Touché ! Tu rejoues !';
      } else {
        Sound.buzz();
        g.lastMsg = '🌊 Plouf… à l’eau !';
      }

      if (!fromRemote && online) {
        OnlineMgr.send({ type: 'bn_fire', shooter, idx });
      }

      if (allSunk(targetFleet, shots)) {
        g.winner = shooter;
        g.phase = 'end';
        if (!g.recorded) {
          g.recorded = true;
          recordMatch('bataille', 'Bataille Navale', shooter === 1 ? 'p1' : 'p2', 'Flotte coulée');
          Confetti.fire(95);
        }
        render();
        return;
      }

      if (!hit) {
        g.turn = shooter === 1 ? 2 : 1;
        if (!online) { g.phase = 'curtain'; render(); return; }
      }
      render();
    }

    if (OnlineMgr.isOnline()) {
      OnlineMgr.setGameHandler((msg) => {
        if (msg.type === '__peer_status__') { render(); return; }
        if (msg.type === 'bn_ready') {
          if (msg.by === 1) { g.fleet1 = msg.fleet; g.ready1 = true; }
          else { g.fleet2 = msg.fleet; g.ready2 = true; }
          if (g.ready1 && g.ready2) { g.turn = 1; g.phase = 'play'; g.lastMsg = ''; render(); }
          else if (g.phase === 'wait_ready') render();
        } else if (msg.type === 'bn_fire') {
          fireAt(msg.shooter, msg.idx, true);
        } else if (msg.type === 'bn_restart') {
          g.fleet1 = randomFleet(); g.fleet2 = randomFleet();
          g.shots1.fill(0); g.shots2.fill(0);
          g.ready1 = false; g.ready2 = false; g.winner = 0; g.recorded = false; g.lastMsg = '';
          g.phase = 'place'; render();
        }
      });
    }

    function renderGrid(fleet, shots, interactive, showOwnShips) {
      return `<div class="bn-grid">${Array.from({ length: SIZE * SIZE }, (_, i) => {
        const s = shots ? shots[i] : 0;
        const hasShip = fleet && fleet.cells[i] !== -1;
        let cls = 'bn-cell', lbl = '';
        if (s === 3) { cls += ' sunk'; lbl = '☠'; }
        else if (s === 2) { cls += ' hit'; lbl = '🔥'; }
        else if (s === 1) { cls += ' miss'; lbl = '•'; }
        else if (showOwnShips && hasShip) { cls += ' ship'; lbl = '■'; }
        return `<button class="${cls}" ${interactive && s===0 ? `data-bni="${i}"` : 'disabled'}>${lbl}</button>`;
      }).join('')}</div>`;
    }

    function renderMiniGrid(fleet, shots) {
      return `<div class="bn-mini-grid">${Array.from({ length: SIZE * SIZE }, (_, i) => {
        const s = shots[i];
        const hasShip = fleet.cells[i] !== -1;
        let cls = 'bn-mini-cell';
        if (s === 3) cls += ' sunk';
        else if (s === 2) cls += ' hit';
        else if (s === 1) cls += ' miss';
        else if (hasShip) cls += ' ship';
        return `<span class="${cls}"></span>`;
      }).join('')}</div>`;
    }

    function render() {
      const online = OnlineMgr.isOnline();
      const myNum = online ? OnlineMgr.myNum() : g.turn;
      const partner = OnlineMgr.partnerProfile();
      let body = '';

      if (g.phase === 'place') {
        const who = online ? myNum : g.placingPlayer;
        const p = who === 1 ? state.p1 : state.p2;
        const fl = who === 1 ? g.fleet1 : g.fleet2;
        body = `
          ${online ? `<div class="online-info-banner ${OnlineMgr.isPeerConnected()?'live':'warn'}">${OnlineMgr.isPeerConnected()?`🟢 En ligne avec ${esc(partner.emoji)} ${esc(partner.name)}`:'🟡 En attente…'}</div>` : ''}
          <div class="card-surface" style="text-align:center;">
            <h2 class="section-title">Flotte de ${esc(p.emoji)} ${esc(p.name)}</h2>
            <p class="section-sub">4 navires (3, 2, 2, 1 cases). Appuie sur Mélanger jusqu'à ce que la disposition te plaise !</p>
            ${renderGrid(fl, null, false, true)}
            <div style="display:flex;gap:8px;margin-top:14px;">
              <button id="bn-rand" class="btn-pill-soft" style="flex:1;">🎲 Mélanger</button>
              <button id="bn-ready" class="btn-pill-pink" style="flex:1;">✓ C'est prêt !</button>
            </div>
          </div>`;
      } else if (g.phase === 'pass_place') {
        body = `
          <div class="card-surface" style="text-align:center;padding:30px 18px;">
            <div style="font-size:2.6rem;margin-bottom:6px;">${esc(state.p2.emoji)}</div>
            <h2 class="section-title">Passe à ${esc(state.p2.name)}</h2>
            <p class="section-sub">La flotte de ${esc(state.p1.name)} est bien cachée.</p>
            <button id="bn-p2-place" class="btn-pill-pink" style="width:100%;">Placer ma flotte →</button>
          </div>`;
      } else if (g.phase === 'wait_ready') {
        body = `
          <div class="card-surface" style="text-align:center;padding:32px 18px;">
            <div style="font-size:2.6rem;margin-bottom:8px;">⚓</div>
            <h2 class="section-title">Flotte prête !</h2>
            <p class="section-sub">En attente que ${esc(partner.emoji)} ${esc(partner.name)} place ses navires…</p>
          </div>`;
      } else if (g.phase === 'curtain') {
        const p = g.turn === 1 ? state.p1 : state.p2;
        body = `
          <div class="card-surface" style="text-align:center;padding:30px 18px;">
            <div style="font-size:2.4rem;margin-bottom:6px;">${g.lastMsg}</div>
            <h2 class="section-title">Passe à ${esc(p.emoji)} ${esc(p.name)}</h2>
            <p class="section-sub">C'est à toi de tirer !</p>
            <button id="bn-resume" class="btn-pill-pink" style="width:100%;">Afficher mon radar →</button>
          </div>`;
      } else if (g.phase === 'play') {
        const viewer = online ? myNum : g.turn;
        const myTurn = !online || myNum === g.turn;
        const myFleet = viewer === 1 ? g.fleet1 : g.fleet2;
        const myShots = viewer === 1 ? g.shots1 : g.shots2;
        const oppShots = viewer === 1 ? g.shots2 : g.shots1;
        const leftOpp = (viewer === 1 ? g.fleet2 : g.fleet1).ships.filter(sh => !sh.cells.every(ci => myShots[ci] === 3)).length;
        const curP = g.turn === 1 ? state.p1 : state.p2;
        body = `
          <div class="mini-score-strip">
            <span>${myTurn ? '🎯 À toi de tirer !' : `⏳ Tour de ${esc(curP.name)}`}</span>
            <span class="vs-pill">${leftOpp} navire${leftOpp>1?'s':''}</span>
          </div>
          ${g.lastMsg ? `<div class="online-info-banner ${g.lastMsg.includes('🔥')||g.lastMsg.includes('💥')?'live':''}">${esc(g.lastMsg)}</div>` : ''}
          <div class="card-surface" style="text-align:center;">
            <div style="font-family:var(--font-mono);font-size:0.7rem;color:var(--ink-muted);margin-bottom:8px;">RADAR ADVERSE</div>
            ${renderGrid(null, myShots, myTurn, false)}
          </div>
          <div class="card-surface" style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;">
            <div>
              <div style="font-family:var(--font-mono);font-size:0.7rem;color:var(--ink-muted);">TA FLOTTE</div>
              <div style="font-size:0.8rem;font-weight:700;margin-top:3px;">■ Bateau • 🔥 Touché</div>
            </div>
            ${renderMiniGrid(myFleet, oppShots)}
          </div>`;
      } else {
        const wP = g.winner === 1 ? state.p1 : state.p2;
        body = `
          <div class="card-surface" style="text-align:center;padding:28px 18px;">
            <div style="font-size:3rem;margin-bottom:6px;">🚢🏆</div>
            <h2 class="section-title">${esc(wP.emoji)} ${esc(wP.name)} a coulé la flotte !</h2>
            <p class="section-sub">Victoire navale bien méritée !</p>
            <div style="display:flex;gap:10px;">
              <button id="bn-rep" class="btn-pill-pink" style="flex:1;">Rejouer</button>
              <button id="bn-hom" class="btn-pill-soft" style="flex:1;">Menu</button>
            </div>
          </div>`;
      }

      main.innerHTML = topbarHTML('Bataille Navale', '6×6', RULES) + `<div class="game-scroll">${body}</div>`;
      bindTopbar('Bataille Navale', RULES);

      if (g.phase === 'place') {
        document.getElementById('bn-rand').onclick = () => {
          Sound.click();
          const who = online ? myNum : g.placingPlayer;
          if (who === 1) g.fleet1 = randomFleet(); else g.fleet2 = randomFleet();
          render();
        };
        document.getElementById('bn-ready').onclick = () => {
          Sound.pop();
          if (online) {
            if (myNum === 1) { g.ready1 = true; OnlineMgr.send({ type: 'bn_ready', by: 1, fleet: g.fleet1 }); }
            else { g.ready2 = true; OnlineMgr.send({ type: 'bn_ready', by: 2, fleet: g.fleet2 }); }
            if (g.ready1 && g.ready2) { g.turn = 1; g.phase = 'play'; g.lastMsg = ''; render(); }
            else { g.phase = 'wait_ready'; render(); }
          } else {
            if (g.placingPlayer === 1) { g.phase = 'pass_place'; render(); }
            else { g.turn = 1; g.phase = 'play'; g.lastMsg = ''; render(); }
          }
        };
      } else if (g.phase === 'pass_place') {
        document.getElementById('bn-p2-place').onclick = () => { Sound.click(); g.placingPlayer = 2; g.phase = 'place'; render(); };
      } else if (g.phase === 'curtain') {
        document.getElementById('bn-resume').onclick = () => { Sound.click(); g.lastMsg = ''; g.phase = 'play'; render(); };
      } else if (g.phase === 'play') {
        main.querySelectorAll('[data-bni]').forEach(b => b.onclick = () => fireAt(online ? myNum : g.turn, +b.dataset.bni, false));
      } else if (g.phase === 'end') {
        document.getElementById('bn-rep').onclick = () => {
          Sound.pop();
          if (online) OnlineMgr.send({ type: 'bn_restart' });
          g.fleet1 = randomFleet(); g.fleet2 = randomFleet();
          g.shots1.fill(0); g.shots2.fill(0);
          g.ready1 = false; g.ready2 = false; g.winner = 0; g.recorded = false; g.lastMsg = '';
          g.placingPlayer = 1; g.phase = 'place'; render();
        };
        document.getElementById('bn-hom').onclick = () => { Sound.click(); switchTab('hub'); };
      }
    }

    render();
  }

  /* ==========================================================================
     JEU 16 : QUIZ DUO ("Tu me connais ?" — Réponses simultanées + validation)
     ========================================================================== */
  function initQuizDuoGame() {
    const main = document.getElementById('main-view');
    const RULES = "À chaque manche, une question concerne l'un de vous deux. Le Sujet écrit la vraie réponse pendant que l'autre essaie de deviner ! Puis on compare et le Sujet valide (+1 pt si bien vu).";
    const QS = (window.DUO_EXTRA_DATA && window.DUO_EXTRA_DATA.quizDuoQuestions) || ["Quel est mon plat préféré ?"];

    const g = {
      phase: 'setup', // setup | answer_online | sub_local | pass_local | guess_local | reveal | end
      roundsTotal: 6,
      round: 1,
      subject: 1,
      question: '',
      realAns: '',
      guessAns: '',
      lastHit: null,
      scores: { p1: 0, p2: 0 },
      recorded: false
    };

    if (OnlineMgr.isOnline()) {
      OnlineMgr.setGameHandler((msg) => {
        if (msg.type === '__peer_status__') { render(); return; }
        if (msg.type === 'qd_start_round') {
          g.roundsTotal = msg.roundsTotal; g.round = msg.round; g.subject = msg.subject;
          g.question = msg.question; g.realAns = ''; g.guessAns = ''; g.lastHit = null;
          g.scores = msg.scores ? { ...msg.scores } : g.scores; g.recorded = false;
          g.phase = 'answer_online'; render();
        } else if (msg.type === 'qd_real') {
          g.realAns = msg.text;
          if (g.realAns && g.guessAns) { g.phase = 'reveal'; Sound.pop(); }
          render();
        } else if (msg.type === 'qd_guess') {
          g.guessAns = msg.text;
          if (g.realAns && g.guessAns) { g.phase = 'reveal'; Sound.pop(); }
          render();
        } else if (msg.type === 'qd_judge') {
          g.lastHit = msg.hit;
          g.scores = { ...msg.scores };
          if (msg.hit) Sound.win(); else Sound.buzz();
          render();
        } else if (msg.type === 'qd_end') {
          g.scores = { ...msg.scores };
          if (!g.recorded) {
            g.recorded = true;
            const w = g.scores.p1 > g.scores.p2 ? 'p1' : g.scores.p2 > g.scores.p1 ? 'p2' : 'draw';
            recordMatch('quizduo', 'Quiz Duo', w, `${g.scores.p1}-${g.scores.p2}`);
            Sound.win(); Confetti.fire(95);
          }
          g.phase = 'end'; render();
        } else if (msg.type === 'qd_restart') {
          g.phase = 'setup'; g.scores = { p1: 0, p2: 0 }; g.recorded = false; render();
        }
      });
    }

    function render() {
      const online = OnlineMgr.isOnline();
      const isHost = !online || OnlineMgr.isHost();
      const myNum = online ? OnlineMgr.myNum() : 1;
      const iAmSub = !online || myNum === g.subject;
      const subP = g.subject === 1 ? state.p1 : state.p2;
      const guessP = g.subject === 1 ? state.p2 : state.p1;
      const partner = OnlineMgr.partnerProfile();
      let body = '';

      if (g.phase === 'setup') {
        body = `
          ${online ? `<div class="online-info-banner ${OnlineMgr.isPeerConnected()?'live':'warn'}">${OnlineMgr.isPeerConnected()?`🟢 En ligne avec ${esc(partner.emoji)} ${esc(partner.name)}`:'🟡 En attente…'}</div>` : ''}
          <div class="card-surface">
            <h2 class="section-title">Quiz Duo 💬</h2>
            <p class="section-sub">Connais-tu vraiment les goûts et habitudes de ton partenaire ? (105 questions !)</p>
            ${isHost ? `
              <div style="margin-bottom:18px;">
                <div style="font-size:0.78rem;font-weight:700;margin-bottom:6px;">Manches</div>
                <div class="pill-group">${[4, 6, 8].map(n => `<button class="pill-opt ${g.roundsTotal===n?'active':''}" data-qdr="${n}">${n} manches</button>`).join('')}</div>
              </div>
              <button id="qd-go" class="btn-pill-pink" style="width:100%;">Commencer</button>
            ` : `<div class="online-info-banner warn">⏳ En attente que ${esc(partner.name)} lance…</div>`}
          </div>`;
      } else if (g.phase === 'answer_online') {
        const myDone = iAmSub ? Boolean(g.realAns) : Boolean(g.guessAns);
        body = `
          <div class="card-surface" style="text-align:center;">
            <div style="font-family:var(--font-mono);font-size:0.72rem;color:var(--ink-muted);margin-bottom:6px;">MANCHE ${g.round}/${g.roundsTotal} • À PROPOS DE ${esc(subP.emoji)} ${esc(subP.name)}</div>
            <div style="font-family:var(--font-serif);font-size:1.35rem;font-weight:800;line-height:1.25;margin-bottom:14px;">« ${esc(g.question)} »</div>
            ${myDone
              ? `<div class="online-info-banner live">🔒 Réponse envoyée ! En attente de ${esc(partner.name)}…</div>`
              : `<div style="font-size:0.8rem;font-weight:700;color:var(--accent-pink);margin-bottom:8px;">${iAmSub ? 'Écris ta vraie réponse :' : `Devine ce que ${esc(subP.name)} va répondre :`}</div>
                 <input id="qd-in" class="input-field" placeholder="Ta réponse…" maxlength="80" autocomplete="off" />
                 <button id="qd-sub" class="btn-pill-pink" style="width:100%;margin-top:10px;">Valider en secret</button>`}
          </div>`;
      } else if (g.phase === 'sub_local') {
        body = `
          <div class="card-surface" style="text-align:center;">
            <div style="font-family:var(--font-mono);font-size:0.72rem;color:var(--ink-muted);margin-bottom:6px;">MANCHE ${g.round}/${g.roundsTotal} • ${esc(subP.emoji)} ${esc(subP.name)}</div>
            <div style="font-family:var(--font-serif);font-size:1.3rem;font-weight:800;margin-bottom:12px;">« ${esc(g.question)} »</div>
            <p class="section-sub">Écris ta vraie réponse sans montrer à ${esc(guessP.name)}.</p>
            <input id="qd-in" class="input-field" placeholder="Ta vraie réponse…" maxlength="80" autocomplete="off" />
            <button id="qd-sub" class="btn-pill-pink" style="width:100%;margin-top:10px;">Cacher & passer à ${esc(guessP.name)}</button>
          </div>`;
      } else if (g.phase === 'pass_local') {
        body = `
          <div class="card-surface" style="text-align:center;padding:30px 18px;">
            <div style="font-size:2.6rem;margin-bottom:6px;">${esc(guessP.emoji)}</div>
            <h2 class="section-title">Passe à ${esc(guessP.name)}</h2>
            <p class="section-sub">La réponse de ${esc(subP.name)} est bien cachée.</p>
            <button id="qd-pass-ok" class="btn-pill-pink" style="width:100%;">Deviner la réponse →</button>
          </div>`;
      } else if (g.phase === 'guess_local') {
        body = `
          <div class="card-surface" style="text-align:center;">
            <div style="font-family:var(--font-mono);font-size:0.72rem;color:var(--ink-muted);margin-bottom:6px;">DEVINEUR : ${esc(guessP.emoji)} ${esc(guessP.name)}</div>
            <div style="font-family:var(--font-serif);font-size:1.3rem;font-weight:800;margin-bottom:12px;">« ${esc(g.question)} »</div>
            <input id="qd-in" class="input-field" placeholder="Selon toi, ${esc(subP.name)} répond quoi ?" maxlength="80" autocomplete="off" />
            <button id="qd-sub" class="btn-pill-pink" style="width:100%;margin-top:10px;">Révéler les deux réponses</button>
          </div>`;
      } else if (g.phase === 'reveal') {
        body = `
          <div class="card-surface" style="text-align:center;">
            <div style="font-family:var(--font-mono);font-size:0.72rem;color:var(--ink-muted);margin-bottom:6px;">« ${esc(g.question)} »</div>
            <div style="display:flex;flex-direction:column;gap:9px;margin:12px 0 14px;">
              <div class="bg-mint" style="color:var(--ink-on-pastel);padding:12px;border-radius:15px;">
                <div style="font-size:0.72rem;font-weight:700;opacity:0.78;">Vraie réponse de ${esc(subP.emoji)} ${esc(subP.name)}</div>
                <div style="font-family:var(--font-serif);font-size:1.25rem;font-weight:800;">${esc(g.realAns)}</div>
              </div>
              <div class="bg-rose" style="color:var(--ink-on-pastel);padding:12px;border-radius:15px;">
                <div style="font-size:0.72rem;font-weight:700;opacity:0.78;">Prédiction de ${esc(guessP.emoji)} ${esc(guessP.name)}</div>
                <div style="font-family:var(--font-serif);font-size:1.25rem;font-weight:800;">${esc(g.guessAns)}</div>
              </div>
            </div>
            ${g.lastHit === null ? (iAmSub
              ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                   <button id="qd-miss" class="btn-pill-soft" style="padding:13px;">❌ Raté</button>
                   <button id="qd-hit" class="btn-pill-pink" style="padding:13px;">✅ Bien vu (+1)</button>
                 </div>`
              : `<div class="online-info-banner warn">⏳ ${esc(subP.name)} valide ta réponse…</div>`)
            : `
              <div style="font-weight:800;margin-bottom:10px;color:${g.lastHit?'var(--accent-forest)':'var(--accent-pink)'};">
                ${g.lastHit ? `🎉 +1 point pour ${esc(guessP.name)} !` : '😅 Dommage, 0 point !'}
              </div>
              ${isHost || !online
                ? `<button id="qd-next" class="btn-pill-pink" style="width:100%;">${g.round < g.roundsTotal ? 'Manche suivante →' : 'Résultat final'}</button>`
                : `<div class="online-info-banner warn">⏳ En attente de ${esc(partner.name)}…</div>`}`}
          </div>`;
      } else {
        const wt = g.scores.p1 > g.scores.p2 ? `${state.p1.emoji} ${state.p1.name} gagne !` : g.scores.p2 > g.scores.p1 ? `${state.p2.emoji} ${state.p2.name} gagne !` : 'Égalité parfaite !';
        body = `
          <div class="card-surface" style="text-align:center;padding:28px 18px;">
            <div style="font-size:3rem;margin-bottom:6px;">💬🏆</div>
            <h2 class="section-title">${esc(wt)}</h2>
            <p class="section-sub">${esc(state.p1.name)} : ${g.scores.p1} • ${esc(state.p2.name)} : ${g.scores.p2}</p>
            <div style="display:flex;gap:10px;">
              <button id="qd-rep" class="btn-pill-pink" style="flex:1;">Rejouer</button>
              <button id="qd-hom" class="btn-pill-soft" style="flex:1;">Menu</button>
            </div>
          </div>`;
      }

      main.innerHTML = topbarHTML('Quiz Duo', `${g.scores.p1}–${g.scores.p2}`, RULES) + `<div class="game-scroll">${body}</div>`;
      bindTopbar('Quiz Duo', RULES);

      if (g.phase === 'setup' && isHost) {
        main.querySelectorAll('[data-qdr]').forEach(b => b.onclick = () => { Sound.click(); g.roundsTotal = +b.dataset.qdr; render(); });
        document.getElementById('qd-go').onclick = () => {
          Sound.pop(); g.scores = { p1: 0, p2: 0 }; g.round = 1; g.subject = 1; g.recorded = false;
          g.question = DeckMgr.drawOne('quizduo', QS);
          g.realAns = ''; g.guessAns = ''; g.lastHit = null;
          if (online) {
            OnlineMgr.send({ type: 'qd_start_round', roundsTotal: g.roundsTotal, round: 1, subject: 1, question: g.question, scores: g.scores });
            g.phase = 'answer_online';
          } else g.phase = 'sub_local';
          render();
        };
      } else if (g.phase === 'answer_online') {
        const btn = document.getElementById('qd-sub');
        const inp = document.getElementById('qd-in');
        if (btn && inp) {
          inp.focus();
          btn.onclick = () => {
            const text = inp.value.trim(); if (!text) { showToast('Écris une réponse !'); return; }
            Sound.pop();
            if (iAmSub) { g.realAns = text; OnlineMgr.send({ type: 'qd_real', text }); }
            else { g.guessAns = text; OnlineMgr.send({ type: 'qd_guess', text }); }
            if (g.realAns && g.guessAns) g.phase = 'reveal';
            render();
          };
        }
      } else if (g.phase === 'sub_local') {
        const inp = document.getElementById('qd-in'); inp.focus();
        document.getElementById('qd-sub').onclick = () => {
          const text = inp.value.trim(); if (!text) { showToast('Écris une réponse !'); return; }
          Sound.pop(); g.realAns = text; g.phase = 'pass_local'; render();
        };
      } else if (g.phase === 'pass_local') {
        document.getElementById('qd-pass-ok').onclick = () => { Sound.click(); g.phase = 'guess_local'; render(); };
      } else if (g.phase === 'guess_local') {
        const inp = document.getElementById('qd-in'); inp.focus();
        document.getElementById('qd-sub').onclick = () => {
          const text = inp.value.trim(); if (!text) { showToast('Écris une réponse !'); return; }
          Sound.pop(); g.guessAns = text; g.phase = 'reveal'; render();
        };
      } else if (g.phase === 'reveal') {
        const hitBtn = document.getElementById('qd-hit');
        const missBtn = document.getElementById('qd-miss');
        if (hitBtn) hitBtn.onclick = () => {
          g.lastHit = true;
          const guesser = g.subject === 1 ? 2 : 1;
          if (guesser === 1) g.scores.p1++; else g.scores.p2++;
          Sound.win();
          if (online) OnlineMgr.send({ type: 'qd_judge', hit: true, scores: g.scores });
          render();
        };
        if (missBtn) missBtn.onclick = () => {
          g.lastHit = false; Sound.buzz();
          if (online) OnlineMgr.send({ type: 'qd_judge', hit: false, scores: g.scores });
          render();
        };
        const nxt = document.getElementById('qd-next');
        if (nxt) nxt.onclick = () => {
          Sound.click();
          if (g.round < g.roundsTotal) {
            g.round++; g.subject = g.subject === 1 ? 2 : 1;
            g.question = DeckMgr.drawOne('quizduo', QS);
            g.realAns = ''; g.guessAns = ''; g.lastHit = null;
            if (online) {
              OnlineMgr.send({ type: 'qd_start_round', roundsTotal: g.roundsTotal, round: g.round, subject: g.subject, question: g.question, scores: g.scores });
              g.phase = 'answer_online';
            } else g.phase = 'sub_local';
            render();
          } else {
            if (!g.recorded) {
              g.recorded = true;
              const w = g.scores.p1 > g.scores.p2 ? 'p1' : g.scores.p2 > g.scores.p1 ? 'p2' : 'draw';
              recordMatch('quizduo', 'Quiz Duo', w, `${g.scores.p1}-${g.scores.p2}`);
              Sound.win(); Confetti.fire(95);
            }
            if (online) OnlineMgr.send({ type: 'qd_end', scores: g.scores });
            g.phase = 'end'; render();
          }
        };
      } else if (g.phase === 'end') {
        document.getElementById('qd-rep').onclick = () => {
          Sound.pop();
          if (online) OnlineMgr.send({ type: 'qd_restart' });
          g.phase = 'setup'; g.scores = { p1: 0, p2: 0 }; g.recorded = false; render();
        };
        document.getElementById('qd-hom').onclick = () => { Sound.click(); switchTab('hub'); };
      }
    }

    render();
  }

  /* ==========================================================================
     JEU 17 : MOT MYSTÈRE (Wordle / Sutom 5 lettres — Course & Duel Secret)
     ========================================================================== */
  function initMotMystereGame() {
    const main = document.getElementById('main-view');
    const RULES = "Devine le mot secret de 5 lettres en 6 essais ! Vert = bonne lettre au bon endroit. Jaune = bonne lettre au mauvais endroit. Gris = absente.";
    const WORDS = (window.DUO_EXTRA_DATA && window.DUO_EXTRA_DATA.motMystereWords) || ['ARBRE', 'AMOUR', 'PLAGE', 'TABLE', 'SPORT'];
    const KB_ROWS = [
      ['A','Z','E','R','T','Y','U','I','O','P'],
      ['Q','S','D','F','G','H','J','K','L','M'],
      ['ENTER','W','X','C','V','B','N','DEL']
    ];

    const g = {
      phase: 'setup', // setup | pick_secret | wait_secret | play | end
      mode: 'race', // race | duel
      secret: 'ARBRE',
      mySecretToOpp: '',
      guesses: [], // [{ word, evals: ['correct'|'present'|'absent', ...] }]
      oppEvals: [], // remote mini-grid colors only (no letters)
      current: '',
      keyState: {},
      won: false,
      lost: false,
      oppDone: false,
      oppWon: false,
      winner: 0, // 0 draw, 1 p1, 2 p2
      recorded: false
    };

    function evalGuess(guess, secret) {
      const res = Array(5).fill('absent');
      const counts = {};
      for (let i = 0; i < 5; i++) {
        if (guess[i] === secret[i]) res[i] = 'correct';
        else counts[secret[i]] = (counts[secret[i]] || 0) + 1;
      }
      for (let i = 0; i < 5; i++) {
        if (res[i] === 'correct') continue;
        if (counts[guess[i]] > 0) {
          res[i] = 'present';
          counts[guess[i]]--;
        }
      }
      return res;
    }

    function mergeKeyState(word, evals) {
      const rank = { absent: 1, present: 2, correct: 3 };
      for (let i = 0; i < 5; i++) {
        const ch = word[i], ev = evals[i];
        if (!g.keyState[ch] || rank[ev] > rank[g.keyState[ch]]) g.keyState[ch] = ev;
      }
    }

    function cleanWord5(s) {
      return String(s || '').trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Z]/g, '').slice(0, 5);
    }

    function handleKey(k) {
      if (g.phase !== 'play' || g.won || g.lost) return;
      if (k === 'DEL' || k === 'BACKSPACE') {
        if (g.current.length) { g.current = g.current.slice(0, -1); Sound.click(); render(); }
      } else if (k === 'ENTER') {
        if (g.current.length < 5) { showToast('5 lettres requises !'); Sound.buzz(); return; }
        const word = g.current;
        const evals = evalGuess(word, g.secret);
        g.guesses.push({ word, evals });
        mergeKeyState(word, evals);
        g.current = '';
        const isWin = evals.every(e => e === 'correct');
        const isLoss = !isWin && g.guesses.length >= 6;
        if (isWin) { g.won = true; Sound.win(); Confetti.fire(75); }
        else if (isLoss) { g.lost = true; Sound.buzz(); }
        else Sound.pop();

        if (OnlineMgr.isOnline()) {
          OnlineMgr.send({ type: 'mm_progress', evals, done: isWin || isLoss, won: isWin, tries: g.guesses.length });
          if (isWin) {
            g.winner = OnlineMgr.myNum();
            if (!g.recorded) {
              g.recorded = true;
              recordMatch('motmystere', 'Mot Mystère', g.winner === 1 ? 'p1' : 'p2', `${g.guesses.length}/6`);
            }
            OnlineMgr.send({ type: 'mm_win', by: g.winner, tries: g.guesses.length, secret: g.secret });
            g.phase = 'end';
          } else if (isLoss && g.oppDone) {
            g.phase = 'end';
          }
        } else {
          if (isWin || isLoss) {
            if (isWin && !g.recorded) {
              g.recorded = true;
              recordMatch('motmystere', 'Mot Mystère', 'coop', `Trouvé en ${g.guesses.length}/6`);
            }
            g.phase = 'end';
          }
        }
        render();
      } else if (/^[A-Z]$/.test(k)) {
        if (g.current.length < 5) { g.current += k; Sound.click(); render(); }
      }
    }

    const onPhysKey = (e) => {
      if (g.phase !== 'play' || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const k = e.key.toUpperCase();
      if (k === 'BACKSPACE' || k === 'ENTER' || /^[A-Z]$/.test(k)) {
        e.preventDefault();
        handleKey(k);
      }
    };
    window.addEventListener('keydown', onPhysKey);
    window.__cleanupGameKeyListener = () => window.removeEventListener('keydown', onPhysKey);

    function startPlay(secretWord) {
      g.secret = cleanWord5(secretWord);
      g.guesses = [];
      g.oppEvals = [];
      g.current = '';
      g.keyState = {};
      g.won = false;
      g.lost = false;
      g.oppDone = false;
      g.oppWon = false;
      g.winner = 0;
      g.recorded = false;
      g.phase = 'play';
      render();
    }

    if (OnlineMgr.isOnline()) {
      OnlineMgr.setGameHandler((msg) => {
        if (msg.type === '__peer_status__') { render(); return; }
        if (msg.type === 'mm_start_race') {
          g.mode = 'race'; startPlay(msg.secret);
        } else if (msg.type === 'mm_start_duel') {
          g.mode = 'duel'; g.mySecretToOpp = ''; g.secret = ''; g.phase = 'pick_secret'; render();
        } else if (msg.type === 'mm_secret') {
          g.secret = cleanWord5(msg.word);
          if (g.mySecretToOpp && g.secret) startPlay(g.secret);
          else render();
        } else if (msg.type === 'mm_progress') {
          g.oppEvals.push(msg.evals);
          if (msg.done) { g.oppDone = true; g.oppWon = msg.won; }
          if (g.lost && g.oppDone) g.phase = 'end';
          if (g.phase === 'play') render();
        } else if (msg.type === 'mm_win') {
          g.winner = msg.by; g.oppDone = true; g.oppWon = true;
          if (!g.recorded) {
            g.recorded = true;
            recordMatch('motmystere', 'Mot Mystère', msg.by === 1 ? 'p1' : 'p2', `${msg.tries}/6`);
          }
          Sound.buzz(); g.phase = 'end'; render();
        } else if (msg.type === 'mm_restart') {
          g.phase = 'setup'; g.recorded = false; render();
        }
      });
    }

    function render() {
      const online = OnlineMgr.isOnline();
      const isHost = !online || OnlineMgr.isHost();
      const partner = OnlineMgr.partnerProfile();
      let body = '';

      if (g.phase === 'setup') {
        body = `
          ${online ? `<div class="online-info-banner ${OnlineMgr.isPeerConnected()?'live':'warn'}">${OnlineMgr.isPeerConnected()?`🟢 En ligne avec ${esc(partner.emoji)} ${esc(partner.name)}`:'🟡 En attente…'}</div>` : ''}
          <div class="card-surface">
            <h2 class="section-title">Mot Mystère 🔤</h2>
            <p class="section-sub">Trouve le mot de 5 lettres en 6 essais (${WORDS.length} mots intégrés !).</p>
            ${isHost ? `
              <div style="display:flex;flex-direction:column;gap:10px;">
                <button id="mm-race" class="game-card bg-lavender" style="min-height:82px;">
                  <div><span class="sticker-badge">${online?'Course':'Solo / Duo'}</span><h3>Mot mystère aléatoire</h3><p>${online ? 'Même mot secret : le plus rapide gagne !' : 'Trouvez le mot ensemble en 6 essais.'}</p></div>
                </button>
                <button id="mm-duel" class="game-card bg-peach" style="min-height:82px;">
                  <div><span class="sticker-badge">Piège</span><h3>Choisir le mot de l'autre</h3><p>${online ? 'Chaque joueur invente un mot de 5 lettres !' : 'Un joueur choisit le mot, l\'autre devine.'}</p></div>
                </button>
              </div>
            ` : `<div class="online-info-banner warn">⏳ En attente que ${esc(partner.name)} lance…</div>`}
          </div>`;
      } else if (g.phase === 'pick_secret') {
        body = `
          <div class="card-surface" style="text-align:center;">
            <h2 class="section-title">Choisis un mot de 5 lettres</h2>
            <p class="section-sub">Il restera secret pour ${online ? esc(partner.name) : 'l\'autre joueur'} !</p>
            <input id="mm-sec-in" class="pin-input" style="font-size:1.65rem;letter-spacing:0.25em;text-indent:0.25em;text-transform:uppercase;" maxlength="5" placeholder="PLAGE" autocomplete="off" />
            <div style="display:flex;gap:8px;margin-top:12px;">
              <button id="mm-sec-rand" class="btn-pill-soft" style="flex:1;">🎲 Aléatoire</button>
              <button id="mm-sec-go" class="btn-pill-pink" style="flex:1;">Valider</button>
            </div>
          </div>`;
      } else if (g.phase === 'wait_secret') {
        body = `
          <div class="card-surface" style="text-align:center;padding:30px 18px;">
            <div style="font-size:2.6rem;margin-bottom:8px;">🔒</div>
            <h2 class="section-title">Mot envoyé !</h2>
            <p class="section-sub">En attente du mot secret de ${esc(partner.name)}…</p>
          </div>`;
      } else if (g.phase === 'play') {
        const rowsHTML = Array.from({ length: 6 }, (_, r) => {
          const entry = g.guesses[r];
          return `<div class="mm-row">${Array.from({ length: 5 }, (_, c) => {
            if (entry) return `<div class="mm-tile ${entry.evals[c]}">${esc(entry.word[c])}</div>`;
            if (r === g.guesses.length) {
              const ch = g.current[c] || '';
              return `<div class="mm-tile ${ch?'filled':''}">${esc(ch)}</div>`;
            }
            return `<div class="mm-tile"></div>`;
          }).join('')}</div>`;
        }).join('');

        const oppMini = online ? `
          <div class="card-surface" style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;">
            <div style="font-size:0.78rem;font-weight:700;">${esc(partner.emoji)} ${esc(partner.name)} : ${g.oppEvals.length}/6</div>
            <div class="mm-mini-grid">
              ${Array.from({ length: 6 }, (_, r) => Array.from({ length: 5 }, (_, c) => `<span class="mm-mini-dot ${(g.oppEvals[r]&&g.oppEvals[r][c])||''}"></span>`).join('')).join('')}
            </div>
          </div>` : '';

        body = `
          ${oppMini}
          ${g.lost ? `<div class="online-info-banner warn">Dommage ! Le mot était <strong>${esc(g.secret)}</strong>. En attente de ${esc(partner.name)}…</div>` : ''}
          <div class="card-surface" style="padding:12px;">
            <div class="mm-grid">${rowsHTML}</div>
            <div class="mm-kb">
              ${KB_ROWS.map(row => `<div class="mm-kb-row">${row.map(k => `<button class="mm-key ${k.length>1?'wide':''} ${g.keyState[k]||''}" data-mmk="${k}">${k==='DEL'?'⌫':k==='ENTER'?'OK':k}</button>`).join('')}</div>`).join('')}
            </div>
          </div>`;
      } else {
        const title = g.winner ? `${(g.winner===1?state.p1:state.p2).emoji} ${(g.winner===1?state.p1:state.p2).name} a trouvé !` : (g.won ? 'Bravo ! Mot trouvé !' : 'Partie terminée');
        body = `
          <div class="card-surface" style="text-align:center;padding:28px 18px;">
            <div style="font-size:3rem;margin-bottom:6px;">${g.won||g.winner?'🔤🏆':'😅'}</div>
            <h2 class="section-title">${esc(title)}</h2>
            <p class="section-sub">Le mot était : <strong style="font-family:var(--font-mono);font-size:1.25rem;color:var(--accent-pink);">${esc(g.secret)}</strong></p>
            <div style="display:flex;gap:10px;">
              <button id="mm-rep" class="btn-pill-pink" style="flex:1;">Rejouer</button>
              <button id="mm-hom" class="btn-pill-soft" style="flex:1;">Menu</button>
            </div>
          </div>`;
      }

      main.innerHTML = topbarHTML('Mot Mystère', `${g.guesses.length}/6`, RULES) + `<div class="game-scroll">${body}</div>`;
      bindTopbar('Mot Mystère', RULES);

      if (g.phase === 'setup' && isHost) {
        document.getElementById('mm-race').onclick = () => {
          Sound.pop(); g.mode = 'race';
          const sec = DeckMgr.drawOne('motmystere', WORDS);
          if (online) OnlineMgr.send({ type: 'mm_start_race', secret: sec });
          startPlay(sec);
        };
        document.getElementById('mm-duel').onclick = () => {
          Sound.pop(); g.mode = 'duel'; g.mySecretToOpp = ''; g.secret = '';
          if (online) OnlineMgr.send({ type: 'mm_start_duel' });
          g.phase = 'pick_secret'; render();
        };
      } else if (g.phase === 'pick_secret') {
        const inp = document.getElementById('mm-sec-in');
        document.getElementById('mm-sec-rand').onclick = () => { Sound.click(); inp.value = DeckMgr.drawOne('motmystere', WORDS); };
        document.getElementById('mm-sec-go').onclick = () => {
          const w = cleanWord5(inp.value);
          if (w.length !== 5) { showToast('Entre exactement 5 lettres !'); inp.focus(); return; }
          Sound.pop();
          if (online) {
            g.mySecretToOpp = w;
            OnlineMgr.send({ type: 'mm_secret', word: w });
            if (g.secret) startPlay(g.secret);
            else { g.phase = 'wait_secret'; render(); }
          } else startPlay(w);
        };
      } else if (g.phase === 'play') {
        main.querySelectorAll('[data-mmk]').forEach(b => b.onclick = () => handleKey(b.dataset.mmk));
      } else if (g.phase === 'end') {
        document.getElementById('mm-rep').onclick = () => {
          Sound.pop();
          if (online) OnlineMgr.send({ type: 'mm_restart' });
          g.phase = 'setup'; g.recorded = false; render();
        };
        document.getElementById('mm-hom').onclick = () => { Sound.click(); switchTab('hub'); };
      }
    }

    render();
  }

  /* ==========================================================================
     JEU 18 : MEMORY DUEL (4×4 ou 4×5 — Local & En ligne)
     ========================================================================== */
  function initMemoryGame() {
    const main = document.getElementById('main-view');
    const RULES = "Retourne 2 cartes par tour. Si elles sont identiques, tu gagnes la paire et tu REJOUES aussitôt ! Celui qui a le plus de paires à la fin remporte la partie.";
    const EMOJIS = (window.DUO_EXTRA_DATA && window.DUO_EXTRA_DATA.memoryEmojis) || ['🍓','🦊','🌙','🍕','⚡','🦋','🎸','🚀'];

    const g = {
      phase: 'setup', // setup | play | end
      pairsTotal: 8,
      deck: [], // [{ e, matchedBy: 0|1|2 }]
      flipped: [],
      lock: false,
      turn: 1,
      scores: { p1: 0, p2: 0 },
      recorded: false
    };

    function flipCard(idx, fromRemote) {
      if (g.phase !== 'play' || g.lock) return;
      const online = OnlineMgr.isOnline();
      if (!fromRemote && online && OnlineMgr.myNum() !== g.turn) {
        showToast('Attends ton tour !'); return;
      }
      const card = g.deck[idx];
      if (!card || card.matchedBy || g.flipped.includes(idx)) return;

      g.flipped.push(idx);
      Sound.click();
      if (!fromRemote && online) OnlineMgr.send({ type: 'mem_flip', idx });
      render();

      if (g.flipped.length === 2) {
        const [a, b] = g.flipped;
        if (g.deck[a].e === g.deck[b].e) {
          g.deck[a].matchedBy = g.turn;
          g.deck[b].matchedBy = g.turn;
          if (g.turn === 1) g.scores.p1++; else g.scores.p2++;
          g.flipped = [];
          Sound.win();
          if (g.scores.p1 + g.scores.p2 >= g.pairsTotal) {
            g.phase = 'end';
            if (!g.recorded) {
              g.recorded = true;
              const w = g.scores.p1 > g.scores.p2 ? 'p1' : g.scores.p2 > g.scores.p1 ? 'p2' : 'draw';
              recordMatch('memory', 'Memory Duel', w, `${g.scores.p1}-${g.scores.p2}`);
              Confetti.fire(95);
            }
          }
          render();
        } else {
          g.lock = true;
          TimerMgr.setTimeout(() => {
            g.flipped = [];
            g.lock = false;
            g.turn = g.turn === 1 ? 2 : 1;
            render();
          }, 800);
        }
      }
    }

    if (OnlineMgr.isOnline()) {
      OnlineMgr.setGameHandler((msg) => {
        if (msg.type === '__peer_status__') { render(); return; }
        if (msg.type === 'mem_start') {
          g.pairsTotal = msg.pairsTotal; g.deck = msg.deck.map(e => ({ e, matchedBy: 0 }));
          g.flipped = []; g.lock = false; g.turn = 1; g.scores = { p1: 0, p2: 0 }; g.recorded = false;
          g.phase = 'play'; render();
        } else if (msg.type === 'mem_flip') {
          flipCard(msg.idx, true);
        } else if (msg.type === 'mem_restart') {
          g.phase = 'setup'; g.scores = { p1: 0, p2: 0 }; g.recorded = false; render();
        }
      });
    }

    function render() {
      const online = OnlineMgr.isOnline();
      const isHost = !online || OnlineMgr.isHost();
      const myTurn = !online || OnlineMgr.myNum() === g.turn;
      const curP = g.turn === 1 ? state.p1 : state.p2;
      const partner = OnlineMgr.partnerProfile();
      let body = '';

      if (g.phase === 'setup') {
        body = `
          ${online ? `<div class="online-info-banner ${OnlineMgr.isPeerConnected()?'live':'warn'}">${OnlineMgr.isPeerConnected()?`🟢 En ligne avec ${esc(partner.emoji)} ${esc(partner.name)}`:'🟡 En attente…'}</div>` : ''}
          <div class="card-surface">
            <h2 class="section-title">Memory Duel 🃏</h2>
            <p class="section-sub">Retrouve le maximum de paires ! Une paire trouvée = tu rejoues aussitôt.</p>
            ${isHost ? `
              <div style="margin-bottom:18px;">
                <div style="font-size:0.78rem;font-weight:700;margin-bottom:6px;">Taille de la grille</div>
                <div class="pill-group">
                  <button class="pill-opt ${g.pairsTotal===8?'active':''}" data-mp="8">4×4 (8 paires)</button>
                  <button class="pill-opt ${g.pairsTotal===10?'active':''}" data-mp="10">4×5 (10 paires)</button>
                </div>
              </div>
              <button id="mem-go" class="btn-pill-pink" style="width:100%;">Mélanger & jouer</button>
            ` : `<div class="online-info-banner warn">⏳ En attente que ${esc(partner.name)} lance…</div>`}
          </div>`;
      } else if (g.phase === 'play') {
        body = `
          <div class="mini-score-strip">
            <span style="color:var(--accent-pink);">${esc(state.p1.emoji)} ${esc(state.p1.name)} (${g.scores.p1})</span>
            <span class="vs-pill">${g.scores.p1+g.scores.p2}/${g.pairsTotal}</span>
            <span style="color:var(--accent-forest);">(${g.scores.p2}) ${esc(state.p2.name)} ${esc(state.p2.emoji)}</span>
          </div>
          <div class="card-surface" style="text-align:center;">
            <div style="font-weight:800;margin-bottom:10px;">${myTurn ? `Tour de ${esc(curP.emoji)} ${esc(curP.name)}` : `Tour de ${esc(curP.emoji)} ${esc(curP.name)}…`}</div>
            <div class="mem-grid">
              ${g.deck.map((c, i) => {
                const open = c.matchedBy || g.flipped.includes(i);
                const cls = c.matchedBy ? `mem-card matched p${c.matchedBy}` : (open ? 'mem-card flipped' : 'mem-card back');
                return `<button class="${cls}" data-mi="${i}" ${open?'disabled':''}>${open ? c.e : '?'}</button>`;
              }).join('')}
            </div>
          </div>`;
      } else {
        const wt = g.scores.p1 > g.scores.p2 ? `${state.p1.emoji} ${state.p1.name} gagne !` : g.scores.p2 > g.scores.p1 ? `${state.p2.emoji} ${state.p2.name} gagne !` : 'Égalité parfaite !';
        body = `
          <div class="card-surface" style="text-align:center;padding:28px 18px;">
            <div style="font-size:3rem;margin-bottom:6px;">🃏🏆</div>
            <h2 class="section-title">${esc(wt)}</h2>
            <p class="section-sub">${esc(state.p1.name)} : ${g.scores.p1} paires • ${esc(state.p2.name)} : ${g.scores.p2} paires</p>
            <div style="display:flex;gap:10px;">
              <button id="mem-rep" class="btn-pill-pink" style="flex:1;">Rejouer</button>
              <button id="mem-hom" class="btn-pill-soft" style="flex:1;">Menu</button>
            </div>
          </div>`;
      }

      main.innerHTML = topbarHTML('Memory Duel', `${g.scores.p1}–${g.scores.p2}`, RULES) + `<div class="game-scroll">${body}</div>`;
      bindTopbar('Memory Duel', RULES);

      if (g.phase === 'setup' && isHost) {
        main.querySelectorAll('[data-mp]').forEach(b => b.onclick = () => { Sound.click(); g.pairsTotal = +b.dataset.mp; render(); });
        document.getElementById('mem-go').onclick = () => {
          Sound.pop();
          const chosen = DeckMgr.shuffle(EMOJIS).slice(0, g.pairsTotal);
          const rawDeck = DeckMgr.shuffle([...chosen, ...chosen]);
          g.deck = rawDeck.map(e => ({ e, matchedBy: 0 }));
          g.flipped = []; g.lock = false; g.turn = 1; g.scores = { p1: 0, p2: 0 }; g.recorded = false;
          if (online) OnlineMgr.send({ type: 'mem_start', pairsTotal: g.pairsTotal, deck: rawDeck });
          g.phase = 'play'; render();
        };
      } else if (g.phase === 'play') {
        main.querySelectorAll('[data-mi]').forEach(b => b.onclick = () => flipCard(+b.dataset.mi, false));
      } else if (g.phase === 'end') {
        document.getElementById('mem-rep').onclick = () => {
          Sound.pop();
          if (online) OnlineMgr.send({ type: 'mem_restart' });
          g.phase = 'setup'; g.scores = { p1: 0, p2: 0 }; g.recorded = false; render();
        };
        document.getElementById('mem-hom').onclick = () => { Sound.click(); switchTab('hub'); };
      }
    }

    render();
  }

  window.DUO_EXTRA_GAMES = {
    puissance4: initPuissance4Game,
    dessine: initDessineGame,
    bataille: initBatailleNavaleGame,
    quizduo: initQuizDuoGame,
    motmystere: initMotMystereGame,
    memory: initMemoryGame
  };
})();
