// لعبة XO بسيطة ضد البوت - حالة اللعبة بتتخزن في الميموري لكل جروب
const boards = {}; // groupId -> { board: [9], turn: 'x' }

function emptyBoard() {
  return Array(9).fill(null);
}

function renderBoard(board) {
  const sym = (v) => (v === "x" ? "❌" : v === "o" ? "⭕" : "➖");
  let out = "";
  for (let i = 0; i < 9; i += 3) {
    out += `${sym(board[i])}${sym(board[i + 1])}${sym(board[i + 2])}\n`;
  }
  return out;
}

function checkWinner(board) {
  const lines = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6],
  ];
  for (const [a, b, c] of lines) {
    if (board[a] && board[a] === board[b] && board[b] === board[c]) return board[a];
  }
  if (board.every((v) => v)) return "draw";
  return null;
}

function botMove(board) {
  const empty = board.map((v, i) => (v ? null : i)).filter((v) => v !== null);
  if (empty.length === 0) return;
  const choice = empty[Math.floor(Math.random() * empty.length)];
  board[choice] = "o";
}

function startGame(groupId) {
  boards[groupId] = { board: emptyBoard() };
  return "بدأنا XO! إنت ❌، ابعت رقم من 1 لـ 9 عشان تلعب (الترقيم من شمال لفوق لحد يمين تحت)";
}

function playMove(groupId, position) {
  if (!boards[groupId]) return null;
  const { board } = boards[groupId];
  const idx = position - 1;
  if (idx < 0 || idx > 8 || board[idx]) return "الخانة دي متلعوبة أو مش موجودة، جرب رقم تاني";

  board[idx] = "x";
  let winner = checkWinner(board);
  if (winner) {
    delete boards[groupId];
    return `${renderBoard(board)}\n${winner === "x" ? "🎉 كسبت!" : "تعادل!"}`;
  }

  botMove(board);
  winner = checkWinner(board);
  if (winner) {
    delete boards[groupId];
    return `${renderBoard(board)}\n${winner === "o" ? "😈 خسرت، البوت كسب!" : "تعادل!"}`;
  }

  return renderBoard(board);
}

function hasActiveGame(groupId) {
  return !!boards[groupId];
}

module.exports = { startGame, playMove, hasActiveGame };
