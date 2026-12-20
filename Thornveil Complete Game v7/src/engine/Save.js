// Progress and best times live in the browser's localStorage. Every call is wrapped
// so a blocked or full storage never breaks the game.

const SAVE_KEY = 'thornveil.save.v1';
const BEST_KEY = 'thornveil.best.v1';

const store = () => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } };

export function loadSave() {
  try {
    const raw = store()?.getItem(SAVE_KEY);
    const s = raw ? JSON.parse(raw) : null;
    return s && typeof s.level === 'number' ? s : null;
  } catch (e) { return null; }
}

export function writeSave(data) {
  try { store()?.setItem(SAVE_KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
}

export function clearSave() {
  try { store()?.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
}

export function loadBest() {
  try {
    const raw = store()?.getItem(BEST_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) { return {}; }
}

/* returns true when `seconds` is a new record for that realm (key 1, 2, 3 or 'score') */
export function recordBest(key, value, lowerIsBetter = true) {
  const best = loadBest();
  const old = best[key];
  const better = old == null || (lowerIsBetter ? value < old : value > old);
  if (better) {
    best[key] = value;
    try { store()?.setItem(BEST_KEY, JSON.stringify(best)); } catch (e) { /* ignore */ }
  }
  return better && old != null;
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// which of the three endings this browser has seen
const END_KEY = 'thornveil.endings.v1';
export function loadEndings() {
  try { const raw = store()?.getItem(END_KEY); const a = raw ? JSON.parse(raw) : []; return Array.isArray(a) ? a : []; } catch (e) { return []; }
}
export function recordEnding(key) {
  const a = loadEndings();
  if (!a.includes(key)) a.push(key);
  try { store()?.setItem(END_KEY, JSON.stringify(a)); } catch (e) { /* ignore */ }
  return a;
}
