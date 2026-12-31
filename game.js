(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const newScoreModalEl = document.getElementById("newScoreModal");
  const winnerScoreValueEl = document.getElementById("winnerScoreValue");
  const newScoreFormEl = document.getElementById("newScoreForm");
  const initialsInputs = [
    document.getElementById("scoreInitial1"),
    document.getElementById("scoreInitial2"),
    document.getElementById("scoreInitial3"),
  ];
  const bootstrapModal = window.bootstrap ? new window.bootstrap.Modal(newScoreModalEl) : null;

  const COLS = 8;
  const ROWS = 8;
  const CELL_SIZE = 50;
  const MOBILE_BREAKPOINT = 820;
  const DESKTOP_BREAKPOINT = 1024;
  const MOBILE_LIFT_SCALE = 1.2;
  const MOBILE_DRAG_SPEED = 1.26;
  const SCORE_API_URL = "./api/scoreboard.php";
  const TOP_SCORES = 10;
  const GAME_SAVE_KEY = "blockbuster_in_progress";
  const EASY_UNTIL_MOVES = 24;
  const MODERATE_UNTIL_MOVES = 54;
  const DIFFICULTY_LABELS = ["Easy", "Medium", "Hard"];
  const BONUS_MAP = {
    2: 0.1,
    3: 0.2,
    4: 0.3,
    5: 0.5,
  };
  const CELEBRATION_COLORS = [
    "#facc15",
    "#fb7185",
    "#22d3ee",
    "#a78bfa",
    "#4ade80",
    "#f97316",
    "#f472b6",
    "#38bdf8",
  ];
  const BOARD_CLEAR_PHRASES = [
    "AWESOME!",
    "GREAT JOB!",
    "WAY TO GO!",
    "AMAZING!",
    "SUPERB!",
    "EXCELLENT!",
    "MATOU A PAU!",
    "FANTASTIC!",
    "WELL DONE!",
  ];
  let audioCtx = null;

  const SHAPES = [
    // 1 block
    [[1]],
    // 2 in line
    [[1, 1]],
    // 2 in vertical line
    [[1], [1]],
    // 3 in line
    [[1, 1, 1]],
    // 3 in vertical line
    [[1], [1], [1]],
    // 4 in line
    [[1, 1, 1, 1]],
    // 3 blocks in 90 degrees
    [
      [1, 0],
      [1, 1],
    ],
    // 3 blocks in 180 degrees
    [
      [0, 1],
      [1, 1],
    ],
    // 4 blocks in 90 degrees
    [
      [1, 0],
      [1, 0],
      [1, 1],
    ],
    // 4 blocks in 180 degrees
    [
      [1, 1, 1],
      [1, 0, 0],
    ],
    // 4 blocks in 0 degrees
    [
      [1, 1, 1],
      [0, 0, 1],
    ],
    // 9 blocks in 3x3
    [
      [1, 1, 1],
      [1, 1, 1],
      [1, 1, 1],
    ],
    // 4 blocks in 2x2
    [
      [1, 1],
      [1, 1],
    ],
    // 4-block S shape (horizontal)
    [
      [0, 1, 1],
      [1, 1, 0],
    ],
    // 4-block S shape (vertical)
    [
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    // 4-block Z shape (horizontal)
    [
      [1, 1, 0],
      [0, 1, 1],
    ],
    // 4-block Z shape (vertical)
    [
      [0, 1],
      [1, 1],
      [1, 0],
    ],
  ];
  const SHAPE_COLORS = [
    "#ef4444",
    "#f97316",
    "#eab308",
    "#22c55e",
    "#06b6d4",
    "#3b82f6",
    "#8b5cf6",
    "#ec4899",
    "#14b8a6",
    "#84cc16",
    "#f43f5e",
    "#a855f7",
  ];

  function normalizeLeaderboard(entries) {
    if (!Array.isArray(entries)) return [];
    return entries
      .filter((entry) => entry && typeof entry.name === "string" && typeof entry.score === "number")
      .map((entry) => ({
        name: entry.name.slice(0, 3).toUpperCase(),
        score: Math.max(0, Math.floor(entry.score)),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, TOP_SCORES);
  }

  async function fetchScoreboardData() {
    const response = await fetch(SCORE_API_URL, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) throw new Error(`Scoreboard fetch failed: ${response.status}`);
    const data = await response.json();
    const leaderboard = normalizeLeaderboard(data.leaderboard);
    const bestScore = Math.max(0, Number(data.bestScore) || (leaderboard[0] ? leaderboard[0].score : 0));
    return { leaderboard, bestScore };
  }

  function qualifiesForLeaderboard(score) {
    if (score <= 0) return false;
    const rows = state.leaderboard;
    if (rows.length < TOP_SCORES) return true;
    const lowestTop = rows[TOP_SCORES - 1]?.score ?? rows[rows.length - 1]?.score ?? 0;
    return score > lowestTop;
  }

  async function saveScoreToServer(name, score) {
    const response = await fetch(SCORE_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        name: normalizeInitials(name),
        score: Math.max(0, Math.floor(score)),
      }),
    });
    if (!response.ok) throw new Error(`Score save failed: ${response.status}`);
    const data = await response.json();
    const leaderboard = normalizeLeaderboard(data.leaderboard);
    const bestScore = Math.max(0, Number(data.bestScore) || (leaderboard[0] ? leaderboard[0].score : 0));
    return { leaderboard, bestScore, accepted: Boolean(data.accepted) };
  }

  function normalizeInitials(input) {
    const lettersOnly = (input || "").toUpperCase().replace(/[^A-Z]/g, "");
    if (!lettersOnly) return "AAA";
    return (lettersOnly + "AAA").slice(0, 3);
  }

  function setModalInitials(value) {
    initialsInputs.forEach((input, i) => {
      input.value = value && value[i] ? value[i].toUpperCase().replace(/[^A-Z]/g, "").slice(0, 1) : "";
    });
  }

  function getModalInitials() {
    const value = initialsInputs.map((input) => input.value || "").join("");
    return normalizeInitials(value);
  }

  function animateModalScore(targetScore) {
    if (!winnerScoreValueEl) return;
    const duration = 800;
    const start = performance.now();
    const target = Math.max(0, Math.floor(targetScore));

    function frame(now) {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(target * eased);
      winnerScoreValueEl.textContent = String(current);
      if (progress < 1) requestAnimationFrame(frame);
    }

    winnerScoreValueEl.textContent = "0";
    requestAnimationFrame(frame);
  }

  const state = {
    board: Array.from({ length: ROWS }, () => Array(COLS).fill(0)),
    score: 0,
    moves: 0,
    iq: 100,
    difficulty: 0,
    stats: {
      linesCleared: 0,
      multiClears: 0,
      boardClears: 0,
      holesLeft: 0,
      occupancySum: 0,
    },
    gameOver: false,
    currentScreen: "game",
    leaderboard: [],
    bestScore: 0,
    runStartBestScore: 0,
    scoreSubmitted: false,
    pendingLeaderboardScore: 0,
    tray: [],
    burnFlashes: [],
    burnEmbers: [],
    celebrationParticles: [],
    celebrationLastTs: 0,
    clearBanner: null,
    clearFlash: null,
    layout: {
      width: 0,
      height: 0,
      navbarH: 0,
      mainX: 0,
      mainY: 0,
      mainW: 0,
      mainH: 0,
      sideX: 0,
      sideY: 0,
      sideW: 0,
      sideH: 0,
      isMobile: false,
      cell: 0,
      boardX: 0,
      boardY: 0,
      boardW: 0,
      boardH: 0,
      restartBtn: { x: 0, y: 0, w: 0, h: 0 },
      scoreboardBtn: { x: 0, y: 0, w: 0, h: 0 },
      headerScoreboardBtn: { x: 0, y: 0, w: 0, h: 0 },
      backBtn: { x: 0, y: 0, w: 0, h: 0 },
    },
    drag: null,
    pointer: { x: 0, y: 0 },
  };
  state.runStartBestScore = state.bestScore;

  function cloneMatrix(matrix) {
    return matrix.map((row) => row.slice());
  }

  function shuffled(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function createShape(shapeIndex, color) {
    const matrix = cloneMatrix(SHAPES[shapeIndex]);
    return { matrix, color, shapeIndex };
  }

  function cloneBoard(board = state.board) {
    return board.map((row) => row.slice());
  }

  function shapeBlockCount(matrix) {
    let count = 0;
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (matrix[r][c]) count += 1;
      }
    }
    return count;
  }

  function shapeAwkwardness(matrix) {
    const blocks = shapeBlockCount(matrix);
    const rows = matrix.length;
    const cols = matrix[0].length;
    if (blocks >= 9) return 3;
    if (blocks === 4 && ((rows === 2 && cols === 3) || (rows === 3 && cols === 2))) return 2;
    if (blocks >= 4) return 1;
    return 0;
  }

  function currentDifficulty(moves = state.moves) {
    if (moves < EASY_UNTIL_MOVES) return 0;
    if (moves < MODERATE_UNTIL_MOVES) return 1;
    return 2;
  }

  function canPlaceOnBoard(board, matrix, row, col) {
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (!matrix[r][c]) continue;
        const rr = row + r;
        const cc = col + c;
        if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS) return false;
        if (board[rr][cc]) return false;
      }
    }
    return true;
  }

  function countPlacements(board, matrix) {
    let count = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (canPlaceOnBoard(board, matrix, r, c)) count += 1;
      }
    }
    return count;
  }

  function applyMatrix(board, matrix, row, col, color = 1) {
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (matrix[r][c]) board[row + r][col + c] = color;
      }
    }
  }

  function countClearsOnBoard(board) {
    let lines = 0;
    for (let r = 0; r < ROWS; r++) {
      if (board[r].every((v) => v)) lines += 1;
    }
    for (let c = 0; c < COLS; c++) {
      let full = true;
      for (let r = 0; r < ROWS; r++) {
        if (!board[r][c]) {
          full = false;
          break;
        }
      }
      if (full) lines += 1;
    }
    return lines;
  }

  function boardOccupancy(board = state.board) {
    let filled = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (board[r][c]) filled += 1;
      }
    }
    return filled / (ROWS * COLS);
  }

  function countHoles(board = state.board) {
    let holes = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (board[r][c]) continue;
        const up = r === 0 || board[r - 1][c];
        const down = r === ROWS - 1 || board[r + 1][c];
        const left = c === 0 || board[r][c - 1];
        const right = c === COLS - 1 || board[r][c + 1];
        if (up && down && left && right) holes += 1;
      }
    }
    return holes;
  }

  function trayLineHelp(board, matrices) {
    for (const matrix of matrices) {
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (!canPlaceOnBoard(board, matrix, r, c)) continue;
          const next = cloneBoard(board);
          applyMatrix(next, matrix, r, c);
          if (countClearsOnBoard(next) > 0) return true;
        }
      }
    }
    return false;
  }

  function shapeWeight(shapeIndex, difficulty) {
    const matrix = SHAPES[shapeIndex];
    const blocks = shapeBlockCount(matrix);
    const awkward = shapeAwkwardness(matrix);
    if (difficulty === 0) {
      if (blocks <= 3) return 8;
      if (blocks === 4 && awkward === 0) return 4;
      if (awkward >= 2) return 1;
      return 2;
    }
    if (difficulty === 1) {
      if (blocks <= 2) return 3;
      if (awkward >= 2) return 4;
      return 5;
    }
    if (blocks <= 2) return 1;
    if (awkward >= 2) return 7;
    if (blocks >= 9) return 6;
    return 4;
  }

  function weightedShapeIndex(difficulty) {
    const weights = SHAPES.map((_, i) => shapeWeight(i, difficulty));
    const total = weights.reduce((sum, w) => sum + w, 0);
    let roll = Math.random() * total;
    for (let i = 0; i < weights.length; i++) {
      roll -= weights[i];
      if (roll <= 0) return i;
    }
    return weights.length - 1;
  }

  function scoreTrayCandidate(indices, difficulty) {
    const matrices = indices.map((i) => SHAPES[i]);
    const playable = matrices.filter((matrix) => countPlacements(state.board, matrix) > 0).length;
    const avgBlocks = matrices.reduce((sum, matrix) => sum + shapeBlockCount(matrix), 0) / matrices.length;
    const awkward = matrices.reduce((sum, matrix) => sum + shapeAwkwardness(matrix), 0);
    const lineHelp = trayLineHelp(state.board, matrices);
    const occupancy = boardOccupancy();

    if (playable === 0) return -1000;

    if (difficulty === 0) {
      return playable * 40 + (lineHelp ? 25 : 0) - avgBlocks * 4 - awkward * 6;
    }
    if (difficulty === 1) {
      return playable * 22 + (playable >= 2 ? 10 : 0) + (lineHelp ? 8 : 0) + avgBlocks * 2 + awkward * 3;
    }
    const tightBonus = occupancy > 0.45 ? (playable === 1 ? 18 : 0) : 0;
    return playable * 10 + avgBlocks * 6 + awkward * 8 + tightBonus - (lineHelp ? 6 : 0);
  }

  function generateTrayShapes() {
    const difficulty = currentDifficulty();
    state.difficulty = difficulty;
    let best = null;
    let bestScore = -Infinity;
    const attempts = difficulty === 0 ? 28 : 22;

    for (let i = 0; i < attempts; i++) {
      const indices = [0, 1, 2].map(() => weightedShapeIndex(difficulty));
      const score = scoreTrayCandidate(indices, difficulty);
      if (score > bestScore) {
        bestScore = score;
        best = indices;
      }
    }

    if (!best || bestScore < 0) {
      const fitting = SHAPES.map((matrix, index) => ({ matrix, index }))
        .filter((entry) => countPlacements(state.board, entry.matrix) > 0)
        .map((entry) => entry.index);
      best = [0, 1, 2].map((i) => (fitting.length ? fitting[i % fitting.length] : weightedShapeIndex(difficulty)));
    }

    const roundColors = shuffled(SHAPE_COLORS).slice(0, 3);
    return best.map((shapeIndex, i) => createShape(shapeIndex, roundColors[i]));
  }

  function iqLabel(iq) {
    if (iq >= 130) return "Genius";
    if (iq >= 120) return "Brilliant";
    if (iq >= 110) return "Sharp";
    if (iq >= 90) return "Average";
    return "Developing";
  }

  function updateIq() {
    const moves = Math.max(1, state.moves);
    const stats = state.stats;
    const clearRate = stats.linesCleared / moves;
    const comboRate = stats.multiClears / moves;
    const survival = Math.min(1, moves / 80);
    const avgOccupancy = stats.occupancySum / moves;
    const spaceControl = 1 - avgOccupancy;
    const holePenalty = Math.min(1, stats.holesLeft / Math.max(4, moves));
    const phaseBonus = currentDifficulty() * 5 + Math.min(8, stats.boardClears * 3);
    const raw =
      86 +
      clearRate * 95 +
      comboRate * 42 +
      survival * 16 +
      spaceControl * 14 -
      holePenalty * 18 +
      phaseBonus;
    state.iq = Math.round(Math.max(70, Math.min(145, raw)));
  }

  function refillTrayIfNeeded() {
    if (state.tray.length === 0) {
      state.tray = generateTrayShapes();
      computeTraySlots();
      checkGameOver();
    }
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const w = window.innerWidth;
    const h = window.innerHeight;
    const isMobile = w < MOBILE_BREAKPOINT;
    const navbarH = Math.max(56, h * 0.1);
    const contentY = navbarH;
    const contentH = h - navbarH;
    let sideX = 0;
    let sideY = contentY;
    let sideW = 0;
    let sideH = contentH;
    let mainX = 0;
    let mainY = contentY;
    let mainW = w;
    let mainH = contentH;
    let cell = CELL_SIZE;

    if (isMobile) {
      // On phones, place the shape tray at the bottom and scale blocks down
      // so board + tray + navbar fit together.
      const sidePadding = 10;
      const minCell = 28;
      const tentativeTrayH = Math.max(124, Math.min(170, contentH * 0.34));
      const availableBoardH = contentH - tentativeTrayH - 20;
      cell = Math.max(minCell, Math.min(CELL_SIZE, Math.floor((w - sidePadding * 2) / COLS), Math.floor(availableBoardH / ROWS)));

      const boardHForCell = cell * ROWS;
      const trayMinH = 112;
      sideH = Math.max(trayMinH, contentH - boardHForCell - 18);
      sideW = w;
      sideX = 0;
      sideY = h - sideH;
      mainX = 0;
      mainY = contentY;
      mainW = w;
      mainH = sideY - contentY;
    } else {
      const boardWFixed = CELL_SIZE * COLS;
      const boardSidePadding = 24;
      const minMainW = boardWFixed + boardSidePadding * 2;
      const minSideW = CELL_SIZE * 2 + 24;
      const preferredSideW = Math.round(Math.min(Math.max(w * 0.24, CELL_SIZE * 4 + 24), CELL_SIZE * 5 + 24));
      const availableForSide = Math.max(0, w - minMainW);
      sideW = Math.max(minSideW, Math.min(preferredSideW, availableForSide));
      sideX = 0;
      sideY = contentY;
      sideH = contentH;
      mainX = sideW;
      mainY = contentY;
      mainW = w - sideW;
      mainH = contentH;
      cell = CELL_SIZE;
    }

    const boardW = cell * COLS;
    const boardH = cell * ROWS;
    const boardX = Math.floor((w - boardW) / 2);
    const boardY = Math.floor(mainY + Math.max(8, (mainH - boardH) / 2));
    document.body.style.minWidth = !isMobile && w >= DESKTOP_BREAKPOINT ? `${boardW + 80}px` : "0px";
    const buttonH = Math.max(30, Math.min(42, navbarH * (isMobile ? 0.64 : 0.72)));
    let restartBtnW = Math.max(74, Math.min(120, navbarH * (isMobile ? 1.5 : 1.8)));
    let scoreboardBtnW = Math.max(94, Math.min(158, navbarH * (isMobile ? 2.0 : 2.3)));
    const buttonGap = isMobile ? 6 : 10;
    const rightPadding = 14;
    const maxButtonsW = w - 140;
    const currentButtonsW = restartBtnW + scoreboardBtnW + buttonGap;
    if (currentButtonsW > maxButtonsW) {
      const scale = Math.max(0.75, maxButtonsW / currentButtonsW);
      restartBtnW = Math.floor(restartBtnW * scale);
      scoreboardBtnW = Math.floor(scoreboardBtnW * scale);
    }
    const restartBtn = {
      w: restartBtnW,
      h: buttonH,
      x: w - restartBtnW - rightPadding,
      y: Math.floor((navbarH - buttonH) / 2),
    };
    const scoreboardBtn = {
      w: scoreboardBtnW,
      h: buttonH,
      x: restartBtn.x - scoreboardBtnW - buttonGap,
      y: Math.floor((navbarH - buttonH) / 2),
    };
    const backBtnW = Math.max(84, Math.min(132, navbarH * 1.8));
    const backBtn = {
      w: backBtnW,
      h: buttonH,
      x: w - backBtnW - rightPadding,
      y: Math.floor((navbarH - buttonH) / 2),
    };
    const headerScoreboardBtnW = isMobile
      ? Math.max(86, Math.min(118, navbarH * 1.85))
      : Math.max(104, Math.min(140, navbarH * 2.05));
    const headerScoreboardBtn = {
      w: headerScoreboardBtnW,
      h: buttonH,
      x: w - headerScoreboardBtnW - rightPadding,
      y: Math.floor((navbarH - buttonH) / 2),
    };

    state.layout = {
      width: w,
      height: h,
      navbarH,
      mainX,
      mainY,
      mainW,
      mainH,
      sideX,
      sideY,
      sideW,
      sideH,
      isMobile,
      cell,
      boardX,
      boardY,
      boardW,
      boardH,
      restartBtn,
      scoreboardBtn,
      headerScoreboardBtn,
      backBtn,
    };

    computeTraySlots();
  }

  function computeTraySlots() {
    const { sideX, sideY, sideW, sideH, isMobile } = state.layout;
    if (!sideW || !sideH) return;
    const slotGap = Math.max(8, Math.min(16, sideW * 0.08));
    let slotW = Math.max(1, sideW - slotGap * 2);
    let slotH = Math.max(1, (sideH - slotGap * 4) / 3);
    let startY = sideY + slotGap;
    let startX = sideX + slotGap;

    if (isMobile) {
      const gap = Math.max(8, Math.min(14, sideW * 0.03));
      slotW = Math.max(1, (sideW - gap * 4) / 3);
      slotH = Math.max(1, sideH - gap * 2);
      startX = sideX + gap;
      startY = sideY + gap;
      state.tray.forEach((shape, i) => {
        shape.slot = {
          x: startX + i * (slotW + gap),
          y: startY,
          w: slotW,
          h: slotH,
        };
      });
      return;
    }

    state.tray.forEach((shape, i) => {
      shape.slot = {
        x: startX,
        y: startY + i * (slotH + slotGap),
        w: slotW,
        h: slotH,
      };
    });
  }

  function drawRoundedRect(x, y, w, h, r, fill, stroke) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function drawBlock(x, y, size, color, alpha = 1) {
    ctx.globalAlpha = alpha;
    drawRoundedRect(x + 1, y + 1, size - 2, size - 2, Math.max(2, size * 0.12), color, "#0b1022");
    ctx.globalAlpha = 1;
  }

  function addBurnEffect(cells) {
    const now = performance.now();
    cells.forEach(({ r, c }) => {
      state.burnFlashes.push({
        r,
        c,
        start: now,
        duration: 280,
      });
      const emberCount = 4;
      for (let i = 0; i < emberCount; i++) {
        const angle = (Math.PI * 2 * i) / emberCount + Math.random() * 0.8;
        const speed = 0.08 + Math.random() * 0.08;
        state.burnEmbers.push({
          r,
          c,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.03,
          life: 260 + Math.random() * 160,
          born: now,
          size: 3 + Math.random() * 3,
          color: Math.random() > 0.5 ? "#fb923c" : "#facc15",
        });
      }
    });
  }

  function drawBurnEffects(now) {
    const { boardX, boardY, cell } = state.layout;

    state.burnFlashes = state.burnFlashes.filter((flash) => now - flash.start < flash.duration);
    state.burnFlashes.forEach((flash) => {
      const t = (now - flash.start) / flash.duration;
      const alpha = Math.max(0, 0.6 * (1 - t));
      const x = boardX + flash.c * cell;
      const y = boardY + flash.r * cell;
      drawBlock(x, y, cell, "#fb923c", alpha);
      drawBlock(x + 2, y + 2, cell - 4, "#fde68a", alpha * 0.55);
    });

    state.burnEmbers = state.burnEmbers.filter((ember) => now - ember.born < ember.life);
    state.burnEmbers.forEach((ember) => {
      const age = now - ember.born;
      const lifeT = age / ember.life;
      const alpha = Math.max(0, 0.8 * (1 - lifeT));
      const baseX = boardX + ember.c * cell + cell / 2;
      const baseY = boardY + ember.r * cell + cell / 2;
      const px = baseX + ember.vx * age;
      const py = baseY + ember.vy * age + 0.00022 * age * age;
      const radius = Math.max(1, ember.size * (1 - lifeT));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = ember.color;
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    });
  }

  function isBoardEmpty() {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (state.board[r][c]) return false;
      }
    }
    return true;
  }

  function ensureAudio() {
    if (audioCtx) return audioCtx;
    const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextCtor) return null;
    audioCtx = new AudioContextCtor();
    return audioCtx;
  }

  function scheduleTadaNotes(ctxAudio) {
    const now = ctxAudio.currentTime;
    const notes = [
      { freq: 523.25, start: 0, dur: 0.14 },
      { freq: 659.25, start: 0.1, dur: 0.14 },
      { freq: 783.99, start: 0.2, dur: 0.16 },
      { freq: 1046.5, start: 0.32, dur: 0.5 },
    ];

    notes.forEach(({ freq, start, dur }) => {
      const osc = ctxAudio.createOscillator();
      const gain = ctxAudio.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.28, now + start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
      osc.connect(gain);
      gain.connect(ctxAudio.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.05);
    });
  }

  function playTadaSound() {
    try {
      const ctxAudio = ensureAudio();
      if (!ctxAudio) return;
      if (ctxAudio.state === "suspended") {
        ctxAudio.resume().then(() => scheduleTadaNotes(ctxAudio)).catch(() => {});
        return;
      }
      scheduleTadaNotes(ctxAudio);
    } catch (error) {
      console.warn("Failed to play board-clear sound:", error);
    }
  }

  function spawnBoardClearCelebration() {
    try {
      const now = performance.now();
      const { width, height, boardX, boardY, boardW, boardH } = state.layout;
      const originX = boardX + boardW / 2;
      const originY = boardY + boardH / 2;
      const particles = [];

      for (let i = 0; i < 120; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 180 + Math.random() * 320;
        particles.push({
          kind: "confetti",
          x: originX + (Math.random() - 0.5) * boardW * 0.5,
          y: originY + (Math.random() - 0.5) * boardH * 0.35,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (220 + Math.random() * 280),
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 10,
          w: 8 + Math.random() * 10,
          h: 4 + Math.random() * 5,
          color: CELEBRATION_COLORS[i % CELEBRATION_COLORS.length],
          age: 0,
          life: 1.8 + Math.random() * 1.0,
        });
      }

      for (let i = 0; i < 90; i++) {
        particles.push({
          kind: "sprinkle",
          x: Math.random() * Math.max(width, 1),
          y: -20 - Math.random() * Math.max(height * 0.35, 40),
          vx: (Math.random() - 0.5) * 120,
          vy: 260 + Math.random() * 340,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 12,
          w: 4 + Math.random() * 5,
          h: 10 + Math.random() * 10,
          color: CELEBRATION_COLORS[(i + 3) % CELEBRATION_COLORS.length],
          age: 0,
          life: 2.0 + Math.random() * 1.1,
        });
      }

      state.celebrationParticles = particles;
      state.celebrationLastTs = now;
      state.clearBanner = {
        start: now,
        duration: 1800,
        text: BOARD_CLEAR_PHRASES[Math.floor(Math.random() * BOARD_CLEAR_PHRASES.length)],
      };
      state.clearFlash = {
        start: now,
        duration: 700,
      };
    } catch (error) {
      console.warn("Failed to spawn board-clear celebration:", error);
    }
  }

  function drawCelebrationEffects(now) {
    if (!state.celebrationParticles) state.celebrationParticles = [];

    const lastTs = state.celebrationLastTs || now;
    const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
    state.celebrationLastTs = now;

    const alive = [];
    for (let i = 0; i < state.celebrationParticles.length; i++) {
      const p = state.celebrationParticles[i];
      p.age += dt;
      if (p.age >= p.life) continue;

      p.vy += 520 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.rotSpeed * dt;

      const lifeT = p.age / p.life;
      const alpha = Math.max(0, 1 - lifeT * lifeT);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
      alive.push(p);
    }
    state.celebrationParticles = alive;

    if (state.clearFlash) {
      const age = now - state.clearFlash.start;
      if (age >= state.clearFlash.duration) {
        state.clearFlash = null;
      } else {
        const t = age / state.clearFlash.duration;
        const alpha = Math.max(0, 0.45 * (1 - t));
        const { boardX, boardY, boardW, boardH } = state.layout;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = "#fde68a";
        ctx.fillRect(boardX - 8, boardY - 8, boardW + 16, boardH + 16);
        ctx.restore();
      }
    }

    if (state.clearBanner) {
      const age = now - state.clearBanner.start;
      if (age >= state.clearBanner.duration) {
        state.clearBanner = null;
      } else {
        const t = age / state.clearBanner.duration;
        const fadeIn = Math.min(1, age / 120);
        const fadeOut = Math.min(1, (state.clearBanner.duration - age) / 280);
        const alpha = Math.min(fadeIn, fadeOut);
        const pulse = 1 + 0.1 * Math.sin(Math.min(1, t * 4) * Math.PI);
        const { width, height, navbarH, isMobile } = state.layout;
        const fontSize = Math.floor((isMobile ? 30 : 40) * pulse);
        const y = navbarH + (height - navbarH) * 0.26;
        const label = state.clearBanner.text;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `bold ${fontSize}px Arial`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const textW = ctx.measureText(label).width;
        const padX = 22;
        const padY = 14;
        drawRoundedRect(
          width / 2 - textW / 2 - padX,
          y - fontSize / 2 - padY,
          textW + padX * 2,
          fontSize + padY * 2,
          14,
          "rgba(15, 23, 42, 0.88)",
          "#facc15"
        );
        ctx.fillStyle = "#facc15";
        ctx.fillText(label, width / 2, y);
        ctx.restore();
      }
    }
  }

  function drawGrid() {
    const { boardX, boardY, boardW, boardH, cell } = state.layout;
    drawRoundedRect(boardX - 4, boardY - 4, boardW + 8, boardH + 8, 10, "#1e293b", "#334155");
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x = boardX + c * cell;
        const y = boardY + r * cell;
        drawBlock(x, y, cell, "#0f1a34", 0.9);
        if (state.board[r][c]) drawBlock(x, y, cell, state.board[r][c], 1);
      }
    }
  }

  function getGameOverButtons() {
    const { restartBtn, scoreboardBtn, isMobile, width, height } = state.layout;
    if (!isMobile) return { restartBtn, scoreboardBtn };

    const buttonGap = 10;
    const bottomPadding = 14;
    const totalW = restartBtn.w + scoreboardBtn.w + buttonGap;
    const startX = Math.floor((width - totalW) / 2);
    const y = height - restartBtn.h - bottomPadding;
    return {
      restartBtn: { ...restartBtn, x: startX, y },
      scoreboardBtn: { ...scoreboardBtn, x: startX + restartBtn.w + buttonGap, y },
    };
  }

  function drawGameOverButtons() {
    const { isMobile } = state.layout;
    if (!state.gameOver || state.currentScreen === "scoreboard") return;
    const { restartBtn, scoreboardBtn } = getGameOverButtons();

    drawRoundedRect(restartBtn.x, restartBtn.y, restartBtn.w, restartBtn.h, 10, "#1d4ed8", "#60a5fa");
    drawRoundedRect(scoreboardBtn.x, scoreboardBtn.y, scoreboardBtn.w, scoreboardBtn.h, 10, "#0f766e", "#2dd4bf");
    ctx.fillStyle = "#eff6ff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `bold ${Math.floor(restartBtn.h * (isMobile ? 0.36 : 0.42))}px Arial`;
    ctx.fillText("Restart", restartBtn.x + restartBtn.w / 2, restartBtn.y + restartBtn.h / 2 + 1);
    ctx.font = `bold ${Math.floor(scoreboardBtn.h * (isMobile ? 0.33 : 0.4))}px Arial`;
    ctx.fillText("Scoreboard", scoreboardBtn.x + scoreboardBtn.w / 2, scoreboardBtn.y + scoreboardBtn.h / 2 + 1);
  }

  function drawNavbar() {
    const { width, navbarH, backBtn, isMobile } = state.layout;
    drawRoundedRect(0, 0, width, navbarH, 0, "#0b1228", "#1f2a44");
    ctx.fillStyle = "#e2e8f0";
    ctx.font = `bold ${Math.floor(navbarH * (isMobile ? 0.34 : 0.38))}px Arial`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const leftLabel = state.currentScreen === "scoreboard" ? "Scoreboard" : `Score: ${state.score}`;
    ctx.fillText(leftLabel, 14, navbarH / 2);

    if (state.currentScreen !== "scoreboard") {
      ctx.fillStyle = "#fde68a";
      ctx.textAlign = "center";
      ctx.font = `bold ${Math.floor(navbarH * (isMobile ? 0.28 : 0.32))}px Arial`;
      ctx.fillText(`IQ ${state.iq}`, width / 2, navbarH / 2);
      ctx.fillStyle = "#e2e8f0";
      ctx.textAlign = "left";
    }

    if (state.currentScreen === "scoreboard") {
      drawRoundedRect(backBtn.x, backBtn.y, backBtn.w, backBtn.h, 10, "#1d4ed8", "#60a5fa");
      ctx.fillStyle = "#eff6ff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `bold ${Math.floor(backBtn.h * (isMobile ? 0.38 : 0.42))}px Arial`;
      ctx.fillText("Back", backBtn.x + backBtn.w / 2, backBtn.y + backBtn.h / 2 + 1);
      return;
    }

    if (state.gameOver && !isMobile) {
      drawGameOverButtons();
      return;
    }

    if (!state.gameOver) {
      const btn = state.layout.headerScoreboardBtn;
      drawRoundedRect(btn.x, btn.y, btn.w, btn.h, 10, "#0f766e", "#2dd4bf");
      ctx.fillStyle = "#ecfeff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `bold ${Math.floor(btn.h * (isMobile ? 0.32 : 0.38))}px Arial`;
      ctx.fillText("Scoreboard", btn.x + btn.w / 2, btn.y + btn.h / 2 + 1);
    }
  }

  function drawShapeMatrix(shape, x, y, cell, alpha = 1) {
    for (let r = 0; r < shape.matrix.length; r++) {
      for (let c = 0; c < shape.matrix[r].length; c++) {
        if (shape.matrix[r][c]) drawBlock(x + c * cell, y + r * cell, cell, shape.color, alpha);
      }
    }
  }

  function drawTrayShape(shape, alpha = 1) {
    const slot = shape.slot;
    drawRoundedRect(slot.x, slot.y, slot.w, slot.h, 12, "#0f172a", "#0f172a");
    const rows = shape.matrix.length;
    const cols = shape.matrix[0].length;
    const innerPadding = 10;
    const size = Math.min(state.layout.cell, (slot.w - innerPadding * 2) / cols, (slot.h - innerPadding * 2) / rows);
    const x = slot.x + (slot.w - cols * size) / 2;
    const y = slot.y + (slot.h - rows * size) / 2;
    drawShapeMatrix(shape, x, y, size, alpha);
    shape.preview = { x, y, size };
  }

  function drawScoreboardScreen() {
    const { width, height, navbarH, isMobile } = state.layout;
    const contentH = height - navbarH;
    const panelW = Math.min(width - 20, 520);
    const panelH = Math.min(contentH - 20, isMobile ? 520 : 560);
    const panelX = Math.floor((width - panelW) / 2);
    const panelY = Math.floor(navbarH + (contentH - panelH) / 2);
    drawRoundedRect(panelX, panelY, panelW, panelH, 14, "#111d3b", "#26395f");

    const left = panelX + 18;
    const right = panelX + panelW - 18;
    let y = panelY + 28;

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#bfdbfe";
    ctx.font = isMobile ? "bold 17px Arial" : "bold 20px Arial";
    ctx.fillText("SCOREBOARD", left, y);

    ctx.textAlign = "right";
    ctx.fillStyle = "#fde68a";
    ctx.font = "bold 18px Arial";

    y += 30;
    ctx.strokeStyle = "#233253";
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();

    const rows = state.leaderboard.slice(0, TOP_SCORES);
    const rowGap = isMobile ? 26 : 32;
    y += 24;
    ctx.font = isMobile ? "bold 17px Arial" : "bold 20px Arial";
    rows.forEach((entry, i) => {
      const rank = `${i + 1}.`;
      ctx.textAlign = "left";
      ctx.fillStyle = i === 0 ? "#fcd34d" : "#dbeafe";
      ctx.fillText(rank, left, y + i * rowGap);
      ctx.fillStyle = i === 0 ? "#facc15" : "#e2e8f0";
      ctx.fillText(entry.name, left + 40, y + i * rowGap);
      ctx.textAlign = "right";
      ctx.fillStyle = i === 0 ? "#facc15" : "#93c5fd";
      ctx.fillText(String(entry.score), right, y + i * rowGap);
    });

    if (!rows.length) {
      ctx.textAlign = "left";
      ctx.fillStyle = "#94a3b8";
      ctx.font = "16px Arial";
      ctx.fillText("No scores yet - clear lines to set one.", left, y + 4);
    }
  }

  function drawSidebar() {
    const { sideX, sideY, sideW, sideH } = state.layout;
    drawRoundedRect(sideX, sideY, sideW, sideH, 0, "#0b1228", "#1f2a44");
    state.tray.forEach((shape) => {
      if (!state.drag || state.drag.shape !== shape) drawTrayShape(shape, 1);
    });
  }

  function boardPosFromPointer(shape, px, py) {
    const { boardX, boardY, cell } = state.layout;
    const offsetCellX = state.drag?.offsetCellX ?? shape.matrix[0].length / 2;
    const offsetCellY = state.drag?.offsetCellY ?? shape.matrix.length / 2;
    const left = px - offsetCellX * cell;
    const top = py - offsetCellY * cell;
    const col = Math.round((left - boardX) / cell);
    const row = Math.round((top - boardY) / cell);
    return { row, col };
  }

  function isOverBoard(px, py) {
    const { boardX, boardY, boardW, boardH } = state.layout;
    return px >= boardX && px <= boardX + boardW && py >= boardY && py <= boardY + boardH;
  }

  function dragLiftOffset(shape) {
    if (!state.layout.isMobile) return 0;
    return shape.matrix.length * state.layout.cell * MOBILE_LIFT_SCALE;
  }

  function dragVisualPoint(drag = state.drag) {
    if (!drag) return { x: 0, y: 0 };
    if (!drag.liftY) {
      return { x: drag.x, y: drag.y };
    }
    const deltaX = drag.x - drag.originFingerX;
    const deltaY = drag.y - drag.originFingerY;
    return {
      x: drag.originVisualX + deltaX * MOBILE_DRAG_SPEED,
      y: drag.originVisualY + deltaY * MOBILE_DRAG_SPEED,
    };
  }

  function resolveDragOffset(shape, px, py) {
    const rows = shape.matrix.length;
    const cols = shape.matrix[0].length;
    if (!shape.preview) {
      return { offsetCellX: cols / 2, offsetCellY: rows / 2 };
    }

    const { x, y, size } = shape.preview;
    const localX = px - x;
    const localY = py - y;
    const offsetCellX = Math.max(0, Math.min(cols, localX / size));
    const offsetCellY = Math.max(0, Math.min(rows, localY / size));
    return { offsetCellX, offsetCellY };
  }

  function canPlace(shape, row, col) {
    for (let r = 0; r < shape.matrix.length; r++) {
      for (let c = 0; c < shape.matrix[r].length; c++) {
        if (!shape.matrix[r][c]) continue;
        const rr = row + r;
        const cc = col + c;
        if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS) return false;
        if (state.board[rr][cc]) return false;
      }
    }
    return true;
  }

  function place(shape, row, col) {
    for (let r = 0; r < shape.matrix.length; r++) {
      for (let c = 0; c < shape.matrix[r].length; c++) {
        if (shape.matrix[r][c]) state.board[row + r][col + c] = shape.color;
      }
    }
    clearLinesAndScore();
  }

  function clearLinesAndScore() {
    const fullRows = [];
    const fullCols = [];
    for (let r = 0; r < ROWS; r++) {
      if (state.board[r].every((v) => v)) fullRows.push(r);
    }
    for (let c = 0; c < COLS; c++) {
      let full = true;
      for (let r = 0; r < ROWS; r++) {
        if (!state.board[r][c]) {
          full = false;
          break;
        }
      }
      if (full) fullCols.push(c);
    }

    const cellsToClear = new Set();
    fullRows.forEach((r) => {
      for (let c = 0; c < COLS; c++) cellsToClear.add(`${r},${c}`);
    });
    fullCols.forEach((c) => {
      for (let r = 0; r < ROWS; r++) cellsToClear.add(`${r},${c}`);
    });

    const cleared = cellsToClear.size;
    if (!cleared) return;

    const clearedCells = [];
    cellsToClear.forEach((key) => {
      const [r, c] = key.split(",").map(Number);
      clearedCells.push({ r, c });
      state.board[r][c] = 0;
    });
    addBurnEffect(clearedCells);

    const lineCount = fullRows.length + fullCols.length;
    const base = cleared;
    const bonusRate = BONUS_MAP[lineCount] || 0;
    const bonus = Math.round(base * bonusRate);
    state.score += base + bonus;
    state.stats.linesCleared += lineCount;
    if (lineCount >= 2) state.stats.multiClears += 1;

    if (isBoardEmpty()) {
      spawnBoardClearCelebration();
      playTadaSound();
      state.score *= 2;
      state.stats.boardClears += 1;
    }

    if (state.score > state.bestScore) state.bestScore = state.score;
  }

  async function addToLeaderboard(name, score) {
    try {
      const data = await saveScoreToServer(name, score);
      state.leaderboard = data.leaderboard;
      state.bestScore = data.bestScore;
      return data.accepted;
    } catch (error) {
      console.error("Failed to save score to server:", error);
      return null;
    }
  }

  function submitScoreIfNeeded() {
    if (state.scoreSubmitted || !qualifiesForLeaderboard(state.score)) return;
    state.pendingLeaderboardScore = state.score;
    animateModalScore(state.pendingLeaderboardScore);
    setModalInitials("");
    if (bootstrapModal) {
      bootstrapModal.show();
      initialsInputs[0].focus();
      initialsInputs[0].select();
    } else {
      addToLeaderboard("AAA", state.pendingLeaderboardScore)
        .then((accepted) => {
          if (accepted !== null) {
            state.scoreSubmitted = true;
            persistGame();
          }
        });
    }
  }

  function checkGameOver() {
    if (!state.tray.length) return;
    for (const shape of state.tray) {
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (canPlace(shape, r, c)) {
            state.gameOver = false;
            return;
          }
        }
      }
    }
    if (!state.gameOver) {
      state.gameOver = true;
      persistGame();
      submitScoreIfNeeded();
    }
  }

  function pointerFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    if (e.touches && e.touches.length) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top,
      };
    }
    if (e.changedTouches && e.changedTouches.length) {
      return {
        x: e.changedTouches[0].clientX - rect.left,
        y: e.changedTouches[0].clientY - rect.top,
      };
    }
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  function pickShapeAt(x, y) {
    for (const shape of state.tray) {
      const s = shape.slot;
      if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) return shape;
    }
    return null;
  }

  function pointInRect(x, y, rect) {
    return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
  }

  function persistGame() {
    try {
      const payload = {
        board: state.board.map((row) => row.slice()),
        score: state.score,
        moves: state.moves,
        iq: state.iq,
        difficulty: state.difficulty,
        stats: { ...state.stats },
        gameOver: state.gameOver,
        runStartBestScore: state.runStartBestScore,
        scoreSubmitted: state.scoreSubmitted,
        pendingLeaderboardScore: state.pendingLeaderboardScore,
        tray: state.tray.map((shape) => ({
          matrix: cloneMatrix(shape.matrix),
          color: shape.color,
        })),
      };
      localStorage.setItem(GAME_SAVE_KEY, JSON.stringify(payload));
    } catch (error) {
      console.warn("Failed to persist game:", error);
    }
  }

  function restoreGame() {
    try {
      const raw = localStorage.getItem(GAME_SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!data || !Array.isArray(data.board) || data.board.length !== ROWS) return false;
      const tray = Array.isArray(data.tray) ? data.tray : [];
      if (
        data.board.some((row) => !Array.isArray(row) || row.length !== COLS) ||
        tray.some((shape) => !shape || !Array.isArray(shape.matrix) || typeof shape.color !== "string")
      ) {
        return false;
      }

      state.board = data.board.map((row) => row.slice());
      state.score = Math.max(0, Math.floor(Number(data.score) || 0));
      state.moves = Math.max(0, Math.floor(Number(data.moves) || 0));
      state.iq = Math.max(70, Math.min(145, Math.floor(Number(data.iq) || 100)));
      state.difficulty = currentDifficulty(state.moves);
      state.stats = {
        linesCleared: Math.max(0, Math.floor(Number(data.stats?.linesCleared) || 0)),
        multiClears: Math.max(0, Math.floor(Number(data.stats?.multiClears) || 0)),
        boardClears: Math.max(0, Math.floor(Number(data.stats?.boardClears) || 0)),
        holesLeft: Math.max(0, Math.floor(Number(data.stats?.holesLeft) || 0)),
        occupancySum: Math.max(0, Number(data.stats?.occupancySum) || 0),
      };
      state.gameOver = Boolean(data.gameOver);
      state.runStartBestScore = Math.max(0, Math.floor(Number(data.runStartBestScore) || 0));
      state.scoreSubmitted = Boolean(data.scoreSubmitted);
      state.pendingLeaderboardScore = Math.max(0, Math.floor(Number(data.pendingLeaderboardScore) || 0));
      state.tray = tray.map((shape) => ({
        matrix: cloneMatrix(shape.matrix),
        color: shape.color,
      }));
      state.drag = null;
      state.currentScreen = "game";
      computeTraySlots();
      if (!state.tray.length) refillTrayIfNeeded();
      return true;
    } catch (error) {
      console.warn("Failed to restore game:", error);
      return false;
    }
  }

  function openScoreboard() {
    persistGame();
    state.drag = null;
    state.currentScreen = "scoreboard";
    fetchScoreboardData()
      .then((data) => {
        state.leaderboard = data.leaderboard;
        state.bestScore = data.bestScore;
      })
      .catch((error) => {
        console.error("Failed to load scoreboard from server:", error);
      });
  }

  function resetGame() {
    state.board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    state.score = 0;
    state.moves = 0;
    state.iq = 100;
    state.difficulty = 0;
    state.stats = {
      linesCleared: 0,
      multiClears: 0,
      boardClears: 0,
      holesLeft: 0,
      occupancySum: 0,
    };
    state.gameOver = false;
    state.runStartBestScore = state.bestScore;
    state.scoreSubmitted = false;
    state.pendingLeaderboardScore = 0;
    state.tray = [];
    state.drag = null;
    state.burnFlashes = [];
    state.burnEmbers = [];
    state.celebrationParticles = [];
    state.celebrationLastTs = 0;
    state.clearBanner = null;
    state.clearFlash = null;
    refillTrayIfNeeded();
    persistGame();
  }

  function onPointerDown(e) {
    ensureAudio();
    const p = pointerFromEvent(e);
    state.pointer = p;
    if (state.currentScreen === "scoreboard") {
      if (pointInRect(p.x, p.y, state.layout.backBtn)) {
        state.currentScreen = "game";
      }
      return;
    }
    if (!state.gameOver && pointInRect(p.x, p.y, state.layout.headerScoreboardBtn)) {
      openScoreboard();
      return;
    }
    if (state.gameOver) {
      const gameOverButtons = getGameOverButtons();
      if (pointInRect(p.x, p.y, gameOverButtons.restartBtn)) {
        resetGame();
        return;
      }
      if (pointInRect(p.x, p.y, gameOverButtons.scoreboardBtn)) {
        openScoreboard();
        return;
      }
      return;
    }
    const shape = pickShapeAt(p.x, p.y);
    if (!shape) return;
    const offset = resolveDragOffset(shape, p.x, p.y);
    const liftY = dragLiftOffset(shape);
    state.drag = {
      shape,
      x: p.x,
      y: p.y,
      liftY,
      originFingerX: p.x,
      originFingerY: p.y,
      originVisualX: p.x,
      originVisualY: p.y - liftY,
      offsetCellX: offset.offsetCellX,
      offsetCellY: offset.offsetCellY,
    };
  }

  function onPointerMove(e) {
    if (!state.drag) return;
    const p = pointerFromEvent(e);
    state.pointer = p;
    state.drag.x = p.x;
    state.drag.y = p.y;
  }

  function onPointerUp(e) {
    if (!state.drag) return;
    const { shape } = state.drag;
    const visual = dragVisualPoint();
    const pos = boardPosFromPointer(shape, visual.x, visual.y);
    if (canPlace(shape, pos.row, pos.col)) {
      place(shape, pos.row, pos.col);
      state.moves += 1;
      state.stats.holesLeft = countHoles();
      state.stats.occupancySum += boardOccupancy();
      updateIq();
      state.tray = state.tray.filter((s) => s !== shape);
      refillTrayIfNeeded();
      if (!state.tray.length) refillTrayIfNeeded();
      checkGameOver();
      persistGame();
    }
    state.drag = null;
  }

  function drawDragOverlay() {
    if (!state.drag) return;
    const { shape } = state.drag;
    const visual = dragVisualPoint();
    const { cell, boardX, boardY, isMobile } = state.layout;
    const pos = boardPosFromPointer(shape, visual.x, visual.y);
    const valid = canPlace(shape, pos.row, pos.col);
    const showGridHint = !isMobile || isOverBoard(visual.x, visual.y);

    if (showGridHint) {
      for (let r = 0; r < shape.matrix.length; r++) {
        for (let c = 0; c < shape.matrix[r].length; c++) {
          if (!shape.matrix[r][c]) continue;
          const bx = boardX + (pos.col + c) * cell;
          const by = boardY + (pos.row + r) * cell;
          const inside = pos.row + r >= 0 && pos.row + r < ROWS && pos.col + c >= 0 && pos.col + c < COLS;
          if (inside) drawBlock(bx, by, cell, valid ? shape.color : "#ef4444", 0.55);
        }
      }
    }

    const dragCell = cell;
    const offsetCellX = state.drag.offsetCellX ?? shape.matrix[0].length / 2;
    const offsetCellY = state.drag.offsetCellY ?? shape.matrix.length / 2;
    const dx = visual.x - offsetCellX * dragCell;
    const dy = visual.y - offsetCellY * dragCell;
    drawShapeMatrix(shape, dx, dy, dragCell, isMobile ? 1 : 0.9);
  }

  function draw() {
    const now = performance.now();
    ctx.clearRect(0, 0, state.layout.width, state.layout.height);
    drawNavbar();
    if (state.currentScreen === "scoreboard") {
      drawScoreboardScreen();
      return;
    }
    drawGrid();
    drawBurnEffects(now);
    drawSidebar();
    drawDragOverlay();

    if (state.gameOver) {
      const { width, height, navbarH } = state.layout;
      ctx.fillStyle = "rgba(2, 6, 23, 0.6)";
      ctx.fillRect(0, navbarH, width, height - navbarH);
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "bold 34px Arial";
      ctx.fillText("No moves left", width / 2, height / 2 - 48);
      ctx.fillStyle = "#fde68a";
      ctx.font = `bold ${state.layout.isMobile ? 22 : 26}px Arial`;
      ctx.fillText(`IQ ${state.iq} · ${iqLabel(state.iq)}`, width / 2, height / 2 - 8);
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "bold 16px Arial";
      ctx.fillText(`${state.moves} moves · ${DIFFICULTY_LABELS[state.difficulty]}`, width / 2, height / 2 + 22);
      drawGameOverButtons();
    }

    // Draw celebration last so confetti/banner stay visible above everything.
    drawCelebrationEffects(now);
  }

  function loop() {
    draw();
    requestAnimationFrame(loop);
  }

  function init() {
    resize();
    if (!restoreGame()) {
      refillTrayIfNeeded();
      persistGame();
    }

    window.addEventListener("resize", resize);
    window.addEventListener("pagehide", persistGame);
    window.addEventListener("beforeunload", persistGame);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") persistGame();
    });

    const lockGesture = (e) => {
      if (e.cancelable) e.preventDefault();
    };
    document.addEventListener("gesturestart", lockGesture, { passive: false });
    document.addEventListener(
      "touchmove",
      (e) => {
        if (state.drag) lockGesture(e);
      },
      { passive: false }
    );

    canvas.addEventListener("mousedown", onPointerDown);
    canvas.addEventListener("mousemove", onPointerMove);
    canvas.addEventListener("mouseup", onPointerUp);
    canvas.addEventListener("mouseleave", onPointerUp);

    canvas.addEventListener("touchstart", (e) => {
      lockGesture(e);
      onPointerDown(e);
    }, { passive: false });
    canvas.addEventListener("touchmove", (e) => {
      lockGesture(e);
      onPointerMove(e);
    }, { passive: false });
    canvas.addEventListener("touchend", (e) => {
      lockGesture(e);
      onPointerUp(e);
    }, { passive: false });
    canvas.addEventListener("touchcancel", (e) => {
      lockGesture(e);
      onPointerUp(e);
    }, { passive: false });

    initialsInputs.forEach((input, index) => {
      input.addEventListener("input", () => {
        input.value = (input.value || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 1);
        input.classList.toggle("focus-caret", !input.value && document.activeElement === input);
        if (input.value && index < initialsInputs.length - 1) {
          initialsInputs[index + 1].focus();
          initialsInputs[index + 1].select();
        }
      });
      input.addEventListener("keydown", (e) => {
        if (e.key === "Backspace" && !input.value && index > 0) {
          initialsInputs[index - 1].focus();
          initialsInputs[index - 1].select();
        }
      });
      input.addEventListener("focus", () => {
        input.classList.toggle("focus-caret", !input.value);
      });
      input.addEventListener("blur", () => {
        input.classList.remove("focus-caret");
      });
    });

    if (newScoreFormEl) {
      newScoreFormEl.addEventListener("submit", async (e) => {
        e.preventDefault();
        const initials = getModalInitials();
        const score = state.pendingLeaderboardScore || state.score;
        const accepted = await addToLeaderboard(initials, score);
        if (accepted === null) return;
        state.scoreSubmitted = true;
        persistGame();
        if (bootstrapModal) bootstrapModal.hide();
      });
    }

    fetchScoreboardData()
      .then((data) => {
        state.leaderboard = data.leaderboard;
        state.bestScore = Math.max(state.bestScore, data.bestScore);
        const boardEmpty = !state.board.some((row) => row.some(Boolean));
        if (state.score === 0 && boardEmpty && !state.gameOver) {
          state.runStartBestScore = state.bestScore;
        }
        if (state.gameOver) submitScoreIfNeeded();
      })
      .catch((error) => {
        console.error("Failed to load scoreboard from server:", error);
      })
      .finally(() => {
        loop();
      });
  }

  init();
})();
