const SIZE = 8;
const EMPTY = 0;
const BLACK = 1;
const WHITE = 2;

const DIRECTIONS = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1],           [0, 1],
  [1, -1],  [1, 0],  [1, 1],
];

const POS_WEIGHT = [
  [120, -20, 20, 5, 5, 20, -20, 120],
  [-20, -40, -5, -5, -5, -5, -40, -20],
  [20, -5, 15, 3, 3, 15, -5, 20],
  [5, -5, 3, 3, 3, 3, -5, 5],
  [5, -5, 3, 3, 3, 3, -5, 5],
  [20, -5, 15, 3, 3, 15, -5, 20],
  [-20, -40, -5, -5, -5, -5, -40, -20],
  [120, -20, 20, 5, 5, 20, -20, 120],
];

const boardEl = document.getElementById("board");
const statusEl = document.getElementById("status");
const blackScoreEl = document.getElementById("blackScore");
const whiteScoreEl = document.getElementById("whiteScore");
const blackCardEl = document.getElementById("blackCard");
const whiteCardEl = document.getElementById("whiteCard");
const blackRoleEl = document.getElementById("blackRole");
const whiteRoleEl = document.getElementById("whiteRole");
const resetBtn = document.getElementById("resetBtn");
const hintBtn = document.getElementById("hintBtn");
const aiLevelEl = document.getElementById("aiLevel");
const modalEl = document.getElementById("modal");
const modalMessageEl = document.getElementById("modalMessage");
const modalCloseBtn = document.getElementById("modalClose");

let board = [];
let current = BLACK;
let humanColor = BLACK;
let aiColor = WHITE;
let gameOver = false;
let hintMode = false;
let hintedCell = null;
let aiThinking = false;

function createEmptyBoard() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(EMPTY));
}

function cloneBoard(src) {
  return src.map((row) => [...row]);
}

function inBounds(row, col) {
  return row >= 0 && row < SIZE && col >= 0 && col < SIZE;
}

function opponent(player) {
  return player === BLACK ? WHITE : BLACK;
}

function getFlipsOnBoard(b, row, col, player) {
  if (b[row][col] !== EMPTY) return [];

  const flips = [];
  for (const [dr, dc] of DIRECTIONS) {
    const line = [];
    let r = row + dr;
    let c = col + dc;

    while (inBounds(r, c) && b[r][c] === opponent(player)) {
      line.push([r, c]);
      r += dr;
      c += dc;
    }

    if (line.length > 0 && inBounds(r, c) && b[r][c] === player) {
      flips.push(...line);
    }
  }
  return flips;
}

function getValidMovesOnBoard(b, player) {
  const moves = [];
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      const flips = getFlipsOnBoard(b, row, col, player);
      if (flips.length > 0) {
        moves.push({ row, col, flips });
      }
    }
  }
  return moves;
}

function applyMoveOnBoard(b, row, col, player) {
  const flips = getFlipsOnBoard(b, row, col, player);
  if (flips.length === 0) return null;

  const next = cloneBoard(b);
  next[row][col] = player;
  for (const [r, c] of flips) {
    next[r][c] = player;
  }
  return next;
}

function countDiscsOnBoard(b) {
  let black = 0;
  let white = 0;
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      if (b[row][col] === BLACK) black++;
      else if (b[row][col] === WHITE) white++;
    }
  }
  return { black, white };
}

function getFlips(row, col, player) {
  return getFlipsOnBoard(board, row, col, player);
}

function getValidMoves(player) {
  return getValidMovesOnBoard(board, player);
}

function countDiscs() {
  return countDiscsOnBoard(board);
}

function playerName(player) {
  return player === BLACK ? "黒" : "白";
}

function roleName(player) {
  return player === humanColor ? "あなた" : "AI";
}

function getAiLevel() {
  return Number(aiLevelEl.value);
}

function assignColorsRandomly() {
  humanColor = Math.random() < 0.5 ? BLACK : WHITE;
  aiColor = opponent(humanColor);
}

function initBoard() {
  board = createEmptyBoard();
  const mid = SIZE / 2;
  board[mid - 1][mid - 1] = WHITE;
  board[mid - 1][mid] = BLACK;
  board[mid][mid - 1] = BLACK;
  board[mid][mid] = WHITE;

  assignColorsRandomly();
  current = BLACK;
  gameOver = false;
  hintMode = false;
  hintedCell = null;
  aiThinking = false;
}

function updatePlayerRoles() {
  blackRoleEl.textContent = roleName(BLACK);
  whiteRoleEl.textContent = roleName(WHITE);
  blackRoleEl.className = "player-role " + (humanColor === BLACK ? "you" : "ai");
  whiteRoleEl.className = "player-role " + (humanColor === WHITE ? "you" : "ai");
}

function updateScoreboard() {
  const { black, white } = countDiscs();
  blackScoreEl.textContent = black;
  whiteScoreEl.textContent = white;
  blackCardEl.classList.toggle("active", current === BLACK && !gameOver);
  whiteCardEl.classList.toggle("active", current === WHITE && !gameOver);
  updatePlayerRoles();
}

function showGameOver() {
  const { black, white } = countDiscs();
  const humanScore = humanColor === BLACK ? black : white;
  const aiScore = humanColor === BLACK ? white : black;

  let message;
  if (humanScore > aiScore) {
    message = `あなたの勝ち！ (${humanScore} — ${aiScore})`;
  } else if (humanScore < aiScore) {
    message = `AIの勝ち… (${humanScore} — ${aiScore})`;
  } else {
    message = `引き分け！ (${humanScore} — ${aiScore})`;
  }

  modalMessageEl.textContent = message;
  modalEl.classList.remove("hidden");
  statusEl.textContent = "ゲーム終了";
}

function evaluateBoard(b, forPlayer) {
  let score = 0;
  const { black, white } = countDiscsOnBoard(b);
  const myMoves = getValidMovesOnBoard(b, forPlayer).length;
  const theirMoves = getValidMovesOnBoard(b, opponent(forPlayer)).length;

  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      const cell = b[row][col];
      if (cell === EMPTY) continue;
      const weight = POS_WEIGHT[row][col];
      if (cell === forPlayer) score += weight;
      else score -= weight;
    }
  }

  score += (myMoves - theirMoves) * 8;

  const total = black + white;
  if (total > 50) {
    score += (forPlayer === BLACK ? black - white : white - black) * 2;
  }

  return score;
}

function negamax(b, depth, player, aiPlayer, alpha, beta) {
  const moves = getValidMovesOnBoard(b, player);

  if (moves.length === 0) {
    const rivalMoves = getValidMovesOnBoard(b, opponent(player));
    if (rivalMoves.length === 0) {
      return evaluateBoard(b, aiPlayer);
    }
    return -negamax(b, depth - 1, opponent(player), aiPlayer, -beta, -alpha);
  }

  if (depth === 0) {
    return evaluateBoard(b, aiPlayer);
  }

  let best = -Infinity;
  for (const move of moves) {
    const next = applyMoveOnBoard(b, move.row, move.col, player);
    const score = -negamax(next, depth - 1, opponent(player), aiPlayer, -beta, -alpha);
    best = Math.max(best, score);
    alpha = Math.max(alpha, score);
    if (alpha >= beta) break;
  }
  return best;
}

function scoreHeuristicMove(move) {
  let score = move.flips.length * 3;
  score += POS_WEIGHT[move.row][move.col];
  score += Math.random() * 2;
  return score;
}

function chooseAIMove(b, player, level) {
  const moves = getValidMovesOnBoard(b, player);
  if (moves.length === 0) return null;

  if (level === 1) {
    return moves[Math.floor(Math.random() * moves.length)];
  }

  if (level === 2) {
    const maxFlips = Math.max(...moves.map((m) => m.flips.length));
    const best = moves.filter((m) => m.flips.length === maxFlips);
    return best[Math.floor(Math.random() * best.length)];
  }

  if (level === 3) {
    let bestMove = moves[0];
    let bestScore = -Infinity;
    for (const move of moves) {
      const s = scoreHeuristicMove(move);
      if (s > bestScore) {
        bestScore = s;
        bestMove = move;
      }
    }
    return bestMove;
  }

  const depth = level === 4 ? 2 : 4;
  let bestMove = moves[0];
  let bestScore = -Infinity;

  for (const move of moves) {
    const next = applyMoveOnBoard(b, move.row, move.col, player);
    const score = negamax(next, depth - 1, opponent(player), player, -Infinity, Infinity);
    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }
  return bestMove;
}

function statusForCurrentTurn() {
  if (gameOver) return "ゲーム終了";
  if (aiThinking) return "AIが考えています…";

  const turnName = current === humanColor ? "あなた" : "AI";
  const colorName = playerName(current);
  return `${turnName}（${colorName}）の番です`;
}

function endTurn() {
  const moves = getValidMoves(current);
  if (moves.length > 0) {
    statusEl.textContent = statusForCurrentTurn();
    updateScoreboard();
    renderBoard();
    scheduleAiTurn();
    return;
  }

  const rivalMoves = getValidMoves(opponent(current));
  if (rivalMoves.length > 0) {
    const passer = current === humanColor ? "あなた" : "AI";
    const next = opponent(current);
    const nextName = next === humanColor ? "あなた" : "AI";
    statusEl.textContent = `${passer}は置けません。${nextName}（${playerName(next)}）の番です`;
    current = next;
    updateScoreboard();
    renderBoard();
    scheduleAiTurn();
    return;
  }

  gameOver = true;
  aiThinking = false;
  updateScoreboard();
  renderBoard();
  showGameOver();
}

function applyMove(row, col) {
  const flips = getFlips(row, col, current);
  if (flips.length === 0) return false;

  board[row][col] = current;
  for (const [r, c] of flips) {
    board[r][c] = current;
  }

  hintMode = false;
  hintedCell = null;
  current = opponent(current);
  updateScoreboard();
  renderBoard();
  endTurn();
  return true;
}

function placeDisc(row, col) {
  if (gameOver || aiThinking || current !== humanColor) return;
  applyMove(row, col);
}

function scheduleAiTurn() {
  if (gameOver || current !== aiColor || aiThinking) return;

  aiThinking = true;
  statusEl.textContent = "AIが考えています…";
  renderBoard();

  const level = getAiLevel();
  window.setTimeout(() => {
    if (gameOver || current !== aiColor) {
      aiThinking = false;
      return;
    }

    const move = chooseAIMove(board, aiColor, level);
    aiThinking = false;

    if (move) {
      applyMove(move.row, move.col);
    } else {
      endTurn();
    }
  }, 450);
}

function renderBoard() {
  boardEl.innerHTML = "";
  boardEl.parentElement.classList.toggle("thinking", aiThinking);
  const isHumanTurn = current === humanColor && !gameOver && !aiThinking;
  const validMoves = isHumanTurn ? getValidMoves(current) : [];
  const validSet = new Set(validMoves.map((m) => `${m.row},${m.col}`));

  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "cell";
      cell.dataset.row = row;
      cell.dataset.col = col;
      cell.setAttribute("aria-label", `マス ${row + 1}行 ${col + 1}列`);

      const key = `${row},${col}`;
      const value = board[row][col];

      if (value !== EMPTY) {
        cell.classList.add("occupied");
        const disc = document.createElement("span");
        disc.className = `disc disc-${value === BLACK ? "black" : "white"}`;
        cell.appendChild(disc);
      } else if (validSet.has(key)) {
        cell.classList.add("valid");
        cell.addEventListener("click", () => placeDisc(row, col));
      }

      if (hintMode && hintedCell && hintedCell.row === row && hintedCell.col === col) {
        cell.classList.add("hint");
      }

      boardEl.appendChild(cell);
    }
  }
}

function showHint() {
  if (gameOver || aiThinking || current !== humanColor) return;

  const moves = getValidMoves(current);
  if (moves.length === 0) {
    statusEl.textContent = "置ける場所がありません";
    return;
  }

  hintMode = true;
  hintedCell = moves[Math.floor(Math.random() * moves.length)];
  statusEl.textContent = "ヒント: 光っているマスに置けます";
  renderBoard();
}

function startNewGame() {
  modalEl.classList.add("hidden");
  initBoard();
  updateScoreboard();

  const humanSide = humanColor === BLACK ? "黒（先手）" : "白（後手）";
  statusEl.textContent = `あなたは${humanSide}。${statusForCurrentTurn()}`;
  renderBoard();
  scheduleAiTurn();
}

resetBtn.addEventListener("click", startNewGame);
hintBtn.addEventListener("click", showHint);
modalCloseBtn.addEventListener("click", startNewGame);

startNewGame();
