const COLORS = [
  { name: "Terracotta", hex: "#c86b44" },
  { name: "Mustard", hex: "#d3a437" },
  { name: "Teal", hex: "#3c7f7b" },
  { name: "Avocado", hex: "#7f8f3e" },
  { name: "Coral", hex: "#dc7d6f" },
  { name: "Slate", hex: "#5f6d7a" },
  { name: "Plum", hex: "#7a557d" },
  { name: "Turquoise", hex: "#52a7a3" }
];

const DIFFICULTY_CONFIG = {
  easy: { codeSize: 4, maxRounds: 10, colorCount: 6, label: "Easy" },
  standard: { codeSize: 4, maxRounds: 10, colorCount: 8, label: "Standard" },
  hard: { codeSize: 5, maxRounds: 12, colorCount: 8, label: "Hard" },
  custom: { codeSize: 4, maxRounds: 10, colorCount: 8, label: "Custom" }
};
const STATS_STORAGE_KEY = "mastermindMidcenturyStats";

const paletteEl = document.getElementById("palette");
const currentGuessEl = document.getElementById("currentGuess");
const boardEl = document.getElementById("board");
const submitButton = document.getElementById("submitGuess");
const newGameButton = document.getElementById("newGame");
const statusTextEl = document.getElementById("statusText");
const roundTextEl = document.getElementById("roundText");
const difficultySelectEl = document.getElementById("difficultySelect");
const allowDuplicatesEl = document.getElementById("allowDuplicates");
const customOptionsEl = document.getElementById("customOptions");
const customCodeSizeEl = document.getElementById("customCodeSize");
const customRoundsEl = document.getElementById("customRounds");
const customColorsEl = document.getElementById("customColors");
const revealCodeButton = document.getElementById("revealCode");
const resetStatsButton = document.getElementById("resetStats");
const streakValueEl = document.getElementById("streakValue");
const bestStreakValueEl = document.getElementById("bestStreakValue");
const winsValueEl = document.getElementById("winsValue");
const lossesValueEl = document.getElementById("lossesValue");
const bestScoreValueEl = document.getElementById("bestScoreValue");

let secretCode = [];
let currentGuess = [];
let round = 1;
let gameOver = false;
let codeSize = 4;
let maxRounds = 10;
let colorCount = 8;
let allowDuplicates = true;
let currentDifficulty = "standard";
let stats = loadStats();

function randomColorIndex() {
  return Math.floor(Math.random() * colorCount);
}

function generateCode() {
  const code = [];
  if (allowDuplicates) {
    for (let i = 0; i < codeSize; i += 1) {
      code.push(randomColorIndex());
    }
    return code;
  }

  const pool = [];
  for (let i = 0; i < colorCount; i += 1) {
    pool.push(i);
  }

  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  return pool.slice(0, codeSize);
}

function applyDifficulty() {
  if (currentDifficulty === "custom") {
    codeSize = clampValue(Number(customCodeSizeEl.value), 3, 8);
    maxRounds = clampValue(Number(customRoundsEl.value), 6, 15);
    colorCount = clampValue(Number(customColorsEl.value), 4, 8);
  } else {
    const config = DIFFICULTY_CONFIG[currentDifficulty];
    codeSize = config.codeSize;
    maxRounds = config.maxRounds;
    colorCount = config.colorCount;
  }
}

function clampValue(value, min, max) {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.floor(value)));
}

function syncCustomInputs() {
  customCodeSizeEl.value = String(codeSize);
  customRoundsEl.value = String(maxRounds);
  customColorsEl.value = String(colorCount);
}

function updateCustomOptionsVisibility() {
  const showCustom = currentDifficulty === "custom";
  customOptionsEl.classList.toggle("visible", showCustom);
}

function resetGame(rebuildPalette = false) {
  secretCode = generateCode();
  currentGuess = [];
  round = 1;
  gameOver = false;
  boardEl.innerHTML = "";
  setStatus(`Choose ${codeSize} colors to start.`);
  updateRoundText();
  renderCurrentGuess();
  updateSubtitle();
  if (rebuildPalette) {
    buildPalette();
  }
}

function setStatus(text) {
  statusTextEl.textContent = text;
}

function updateRoundText() {
  roundTextEl.textContent = `Round ${Math.min(round, maxRounds)} of ${maxRounds}`;
}

function createPeg(colorIndex) {
  const peg = document.createElement("div");
  peg.className = "peg";
  peg.style.backgroundColor = COLORS[colorIndex].hex;
  peg.title = COLORS[colorIndex].name;
  return peg;
}

function renderCurrentGuess() {
  currentGuessEl.innerHTML = "";
  for (let i = 0; i < codeSize; i += 1) {
    if (currentGuess[i] === undefined) {
      const slot = document.createElement("div");
      slot.className = "empty-slot";
      currentGuessEl.appendChild(slot);
    } else {
      currentGuessEl.appendChild(createPeg(currentGuess[i]));
    }
  }
}

function addToCurrentGuess(colorIndex) {
  if (gameOver || currentGuess.length >= codeSize) return;
  currentGuess.push(colorIndex);
  renderCurrentGuess();
}

function buildPalette() {
  paletteEl.innerHTML = "";
  COLORS.slice(0, colorCount).forEach((color, index) => {
    const swatch = document.createElement("button");
    swatch.className = "swatch";
    swatch.type = "button";
    swatch.style.backgroundColor = color.hex;
    swatch.title = color.name;
    swatch.setAttribute("aria-label", `Pick ${color.name}`);
    swatch.addEventListener("click", () => addToCurrentGuess(index));
    paletteEl.appendChild(swatch);
  });
}

function scoreGuess(guess, code) {
  let exactMatches = 0;
  let colorOnlyMatches = 0;

  const guessCounts = new Map();
  const codeCounts = new Map();

  for (let i = 0; i < codeSize; i += 1) {
    if (guess[i] === code[i]) {
      exactMatches += 1;
    } else {
      guessCounts.set(guess[i], (guessCounts.get(guess[i]) || 0) + 1);
      codeCounts.set(code[i], (codeCounts.get(code[i]) || 0) + 1);
    }
  }

  guessCounts.forEach((count, colorIndex) => {
    const inCode = codeCounts.get(colorIndex) || 0;
    colorOnlyMatches += Math.min(count, inCode);
  });

  return { exactMatches, colorOnlyMatches };
}

function renderFeedback(exactMatches, colorOnlyMatches) {
  const feedback = document.createElement("div");
  feedback.className = "row-feedback";

  const totalDots = exactMatches + colorOnlyMatches;
  for (let i = 0; i < exactMatches; i += 1) {
    const dot = document.createElement("div");
    dot.className = "feedback-dot feedback-hit";
    feedback.appendChild(dot);
  }

  for (let i = 0; i < colorOnlyMatches; i += 1) {
    const dot = document.createElement("div");
    dot.className = "feedback-dot feedback-near";
    feedback.appendChild(dot);
  }

  for (let i = totalDots; i < codeSize; i += 1) {
    const dot = document.createElement("div");
    dot.className = "feedback-dot";
    dot.style.opacity = "0.2";
    feedback.appendChild(dot);
  }

  return feedback;
}

function addBoardRow(guess, score) {
  const row = document.createElement("li");
  row.className = "row";

  const roundTag = document.createElement("div");
  roundTag.className = "row-round";
  roundTag.textContent = `#${round}`;

  const guessContainer = document.createElement("div");
  guessContainer.className = "row-guess";
  guess.forEach((colorIndex) => {
    guessContainer.appendChild(createPeg(colorIndex));
  });

  row.appendChild(roundTag);
  row.appendChild(guessContainer);
  row.appendChild(renderFeedback(score.exactMatches, score.colorOnlyMatches));

  boardEl.appendChild(row);
}

function revealCodeText() {
  const names = secretCode.map((index) => COLORS[index].name).join(", ");
  return `Code was: ${names}.`;
}

function loadStats() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STATS_STORAGE_KEY) || "{}");
    return {
      wins: Number(parsed.wins) || 0,
      losses: Number(parsed.losses) || 0,
      streak: Number(parsed.streak) || 0,
      bestStreak: Number(parsed.bestStreak) || 0,
      bestScore: Number(parsed.bestScore) || null
    };
  } catch {
    return { wins: 0, losses: 0, streak: 0, bestStreak: 0, bestScore: null };
  }
}

function saveStats() {
  localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
}

function renderStats() {
  streakValueEl.textContent = String(stats.streak);
  bestStreakValueEl.textContent = String(stats.bestStreak);
  winsValueEl.textContent = String(stats.wins);
  lossesValueEl.textContent = String(stats.losses);
  bestScoreValueEl.textContent = stats.bestScore === null ? "-" : `${stats.bestScore} rounds`;
}

function recordWin() {
  stats.wins += 1;
  stats.streak += 1;
  stats.bestStreak = Math.max(stats.bestStreak, stats.streak);
  if (stats.bestScore === null || round < stats.bestScore) {
    stats.bestScore = round;
  }
  saveStats();
  renderStats();
}

function recordLoss() {
  stats.losses += 1;
  stats.streak = 0;
  saveStats();
  renderStats();
}

function resetStats() {
  stats = { wins: 0, losses: 0, streak: 0, bestStreak: 0, bestScore: null };
  saveStats();
  renderStats();
}

function updateSubtitle() {
  const subtitleEl = document.querySelector(".subtitle");
  const duplicateText = allowDuplicates ? "duplicates allowed" : "no duplicates";
  subtitleEl.textContent = `${DIFFICULTY_CONFIG[currentDifficulty].label}: crack the ${codeSize}-color code in ${maxRounds} rounds (${colorCount} colors, ${duplicateText}).`;
}

function changeSettings() {
  currentDifficulty = difficultySelectEl.value;
  allowDuplicates = allowDuplicatesEl.checked;
  applyDifficulty();
  syncCustomInputs();
  updateCustomOptionsVisibility();
  if (!allowDuplicates && codeSize > colorCount) {
    codeSize = colorCount;
    customCodeSizeEl.value = String(codeSize);
    setStatus("Pegs reduced to match available colors when duplicates are off.");
  }
  resetGame(true);
}

function revealCode() {
  if (gameOver) {
    setStatus(`Round ended. ${revealCodeText()}`);
    return;
  }
  setStatus(`Debug reveal: ${revealCodeText()}`);
}

function submitGuess() {
  if (gameOver) return;

  if (currentGuess.length < codeSize) {
    setStatus(`Finish your guess: choose ${codeSize} colors.`);
    return;
  }

  const score = scoreGuess(currentGuess, secretCode);
  addBoardRow(currentGuess, score);

  if (score.exactMatches === codeSize) {
    gameOver = true;
    recordWin();
    setStatus(`You solved it in ${round} rounds. Start a new game?`);
    return;
  }

  if (round >= maxRounds) {
    gameOver = true;
    recordLoss();
    setStatus(`Out of rounds. ${revealCodeText()}`);
    return;
  }

  round += 1;
  currentGuess = [];
  renderCurrentGuess();
  updateRoundText();
  setStatus("Not quite. Try another combination.");
}

function removeLastColor() {
  if (gameOver || currentGuess.length === 0) return;
  currentGuess.pop();
  renderCurrentGuess();
}

submitButton.addEventListener("click", submitGuess);
newGameButton.addEventListener("click", resetGame);
revealCodeButton.addEventListener("click", revealCode);

document.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    submitGuess();
  } else if (event.key === "Backspace") {
    event.preventDefault();
    removeLastColor();
  } else if (event.key >= "1" && event.key <= String(colorCount)) {
    const index = Number(event.key) - 1;
    if (index < colorCount) {
      addToCurrentGuess(index);
    }
  }
});

difficultySelectEl.addEventListener("change", changeSettings);
allowDuplicatesEl.addEventListener("change", changeSettings);
customCodeSizeEl.addEventListener("change", changeSettings);
customRoundsEl.addEventListener("change", changeSettings);
customColorsEl.addEventListener("change", changeSettings);
resetStatsButton.addEventListener("click", resetStats);

applyDifficulty();
buildPalette();
renderStats();
syncCustomInputs();
updateCustomOptionsVisibility();
resetGame();
