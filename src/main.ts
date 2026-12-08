type LevelKey = "easy" | "medium" | "hard";

interface LevelConfig {
  cols: number;
  rows: number;
}

interface BestRecord {
  attempts: number;
  time: number; // segundos
}

const LEVELS: { [K in LevelKey]: LevelConfig } = {
  easy: { cols: 4, rows: 3 },
  medium: { cols: 4, rows: 4 },
  hard: { cols: 6, rows: 4 },
};

const EMOJIS: string[] = [
  "🎮", "👾", "🕹️", "🚀", "⚡", "🔥",
  "💎", "🎧", "🤖", "👑", "🎯", "🧩",
];

const STORAGE_KEY = "memorama-neon-records-v1";

// ---------- Elementos del DOM ----------
const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Falta el elemento #${id}`);
  return el as T;
};

const boardEl = $<HTMLElement>("board");
const attemptsEl = $<HTMLElement>("attempts");
const timeEl = $<HTMLElement>("time");
const bestAttemptsEl = $<HTMLElement>("best-attempts");
const bestTimeEl = $<HTMLElement>("best-time");
const overlayEl = $<HTMLElement>("overlay");
const resultEl = $<HTMLElement>("result");
const newRecordEl = $<HTMLElement>("new-record");
const restartBtn = $<HTMLButtonElement>("restart");
const playAgainBtn = $<HTMLButtonElement>("play-again");
const levelBtns = document.querySelectorAll<HTMLButtonElement>(".level-btn");

// ---------- Estado ----------
let currentLevel: LevelKey = "easy";
let attempts = 0;
let matchedPairs = 0;
let totalPairs = 0;
let firstCard: HTMLButtonElement | null = null;
let lockBoard = false;
let seconds = 0;
let timerId: number | null = null;

// ---------- Utilidades ----------
function formatTime(s: number): string {
  const m = Math.floor(s / 60).toString().padStart(2, "0");
  const r = (s % 60).toString().padStart(2, "0");
  return `${m}:${r}`;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- Récords (localStorage) ----------
type RecordMap = { [K in LevelKey]?: BestRecord };

function loadRecords(): RecordMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as RecordMap) : {};
  } catch {
    return {};
  }
}

function saveRecords(records: RecordMap): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    /* sin almacenamiento disponible: se ignora */
  }
}

function showRecords(): void {
  const rec = loadRecords()[currentLevel];
  bestAttemptsEl.textContent = rec ? String(rec.attempts) : "--";
  bestTimeEl.textContent = rec ? formatTime(rec.time) : "--:--";
}

/** Guarda por separado el mejor número de intentos y el mejor tiempo. */
function updateRecords(): boolean {
  const records = loadRecords();
  const prev = records[currentLevel];
  let improved = false;

  const next: BestRecord = {
    attempts: prev ? prev.attempts : attempts,
    time: prev ? prev.time : seconds,
  };
  if (!prev || attempts < prev.attempts) {
    next.attempts = attempts;
    improved = true;
  }
  if (!prev || seconds < prev.time) {
    next.time = seconds;
    improved = true;
  }

  records[currentLevel] = next;
  saveRecords(records);
  return improved;
}

// ---------- Temporizador ----------
function startTimer(): void {
  if (timerId !== null) return;
  timerId = window.setInterval(() => {
    seconds++;
    timeEl.textContent = formatTime(seconds);
  }, 1000);
}

function stopTimer(): void {
  if (timerId !== null) {
    window.clearInterval(timerId);
    timerId = null;
  }
}

// ---------- Juego ----------
function createCard(emoji: string): HTMLButtonElement {
  const card = document.createElement("button");
  card.className = "card";
  card.type = "button";
  card.dataset.emoji = emoji;
  card.setAttribute("aria-label", "Carta oculta");
  card.innerHTML =
    `<span class="face front"></span><span class="face back">${emoji}</span>`;
  card.addEventListener("click", () => onCardClick(card));
  return card;
}

function newGame(): void {
  stopTimer();
  attempts = 0;
  matchedPairs = 0;
  seconds = 0;
  firstCard = null;
  lockBoard = false;

  attemptsEl.textContent = "0";
  timeEl.textContent = "00:00";
  overlayEl.classList.add("hidden");
  newRecordEl.classList.add("hidden");

  const { cols, rows } = LEVELS[currentLevel];
  totalPairs = (cols * rows) / 2;
  const chosen = shuffle(EMOJIS).slice(0, totalPairs);
  const deck = shuffle([...chosen, ...chosen]);

  boardEl.style.setProperty("--cols", String(cols));
  boardEl.innerHTML = "";
  deck.forEach((emoji) => boardEl.appendChild(createCard(emoji)));

  showRecords();
}

function onCardClick(card: HTMLButtonElement): void {
  if (
    lockBoard ||
    card === firstCard ||
    card.classList.contains("flipped") ||
    card.classList.contains("matched")
  ) {
    return;
  }

  startTimer();
  card.classList.add("flipped");

  if (!firstCard) {
    firstCard = card;
    return;
  }

  const secondCard = card;
  attempts++;
  attemptsEl.textContent = String(attempts);

  if (firstCard.dataset.emoji === secondCard.dataset.emoji) {
    firstCard.classList.add("matched");
    secondCard.classList.add("matched");
    firstCard = null;
    matchedPairs++;
    if (matchedPairs === totalPairs) finishGame();
  } else {
    lockBoard = true;
    const a = firstCard;
    const b = secondCard;
    firstCard = null;
    a.classList.add("wrong");
    b.classList.add("wrong");
    window.setTimeout(() => {
      a.classList.remove("flipped", "wrong");
      b.classList.remove("flipped", "wrong");
      lockBoard = false;
    }, 900);
  }
}

function finishGame(): void {
  stopTimer();
  const isRecord = updateRecords();
  showRecords();

  resultEl.textContent = `Lo lograste en ${attempts} intentos y ${formatTime(seconds)}.`;
  newRecordEl.classList.toggle("hidden", !isRecord);

  window.setTimeout(() => overlayEl.classList.remove("hidden"), 600);
}

// ---------- Eventos ----------
levelBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const level = btn.dataset.level as LevelKey | undefined;
    if (!level || !(level in LEVELS)) return;
    currentLevel = level;
    levelBtns.forEach((b) => b.classList.toggle("active", b === btn));
    newGame();
  });
});

restartBtn.addEventListener("click", newGame);
playAgainBtn.addEventListener("click", newGame);

newGame();
