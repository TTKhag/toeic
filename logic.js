// Pure functions (no DOM access) – easy to test.

export const pad = (n) => String(n).padStart(2, "0");
export const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseDay = (s) => new Date(s + "T00:00:00");
export const addDays = (s, n) => { const d = parseDay(s); d.setDate(d.getDate() + n); return fmt(d); };

/** Day number of the roadmap (1-based). Day 1 = start date. */
export function dayIndex(startStr, now = new Date()) {
  return Math.round((parseDay(fmt(now)) - parseDay(startStr)) / 86400000) + 1;
}

export function shuffle(arr, rnd = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Rough accuracy → section score (5..495) curve. Reference only, NOT an official conversion.
const CURVE = [[0, 5], [0.3, 120], [0.5, 260], [0.7, 380], [0.85, 450], [1, 495]];
export function estimate(acc) {
  const a = Math.max(0, Math.min(1, acc));
  for (let i = 1; i < CURVE.length; i++) {
    if (a <= CURVE[i][0]) {
      const [x0, y0] = CURVE[i - 1], [x1, y1] = CURVE[i];
      return Math.round((y0 + ((a - x0) / (x1 - x0)) * (y1 - y0)) / 5) * 5;
    }
  }
  return 495;
}

// Leitner boxes: days until next review
export const BOX_DAYS = [0, 1, 2, 4, 7, 15];
export function nextVocab(card, ok, today) {
  const box = ok ? Math.min(5, (card?.box || 0) + 1) : 1;
  return { box, due: addDays(today, ok ? BOX_DAYS[box] : 0) };
}

/** Choose n units: unseen first, then previously wrong, then least recently practiced.
 *  info(u) -> { seen: boolean, err: boolean, t: number } */
export function pickUnits(units, info, n, rnd = Math.random) {
  const score = (u) => {
    const i = info(u);
    if (!i.seen) return 0;
    if (i.err) return 1;
    return 2 + (i.t || 0) / 1e14;
  };
  const sorted = shuffle(units, rnd).sort((a, b) => score(a) - score(b));
  return shuffle(sorted.slice(0, n), rnd);
}

const FOCUS = [
  "Nền tảng: từ loại + từ vựng công sở",
  "Thì, hòa hợp chủ vị, bị động + làm quen Part 3/4, Part 7",
  "Giới từ, liên từ, mệnh đề quan hệ + đọc nhanh Part 7",
  "Tổng ôn điểm yếu + luyện bấm giờ",
  "Nước rút: thi thử + ôn Sổ lỗi"
];
export const MOCK_DAYS = [1, 10, 20, 30];

/** Roadmap for a given day (1..30) */
export function planForDay(d) {
  const wk = Math.min(5, Math.ceil(d / 7));
  const mock = MOCK_DAYS.includes(d);
  const tasks = [{ key: "vocab", label: "Học / ôn thẻ từ vựng", target: wk <= 2 ? 15 : 20, min: 12 }];
  if (mock) {
    tasks.push({ key: "mock", label: d === 1 ? "Thi thử đầu vào (đo điểm xuất phát)" : d === 30 ? "Thi thử cuối kỳ" : "Thi thử mini có bấm giờ", target: 1, min: 25 });
    if (d > 1) tasks.push({ key: "review", label: "Làm lại bài trong Sổ lỗi", target: 8, min: 15 });
  } else {
    tasks.push({ key: "p2", label: "Part 2 – Hỏi đáp (câu)", target: [8, 10, 10, 10, 10][wk - 1], min: 10 });
    tasks.push({ key: "p5", label: "Part 5 – Điền từ (câu)", target: [8, 10, 10, 12, 12][wk - 1], min: 12 });
    tasks.push({ key: "p34", label: "Part 3/4 – Hội thoại, bài nói (bộ)", target: [1, 2, 2, 2, 2][wk - 1], min: 12 });
    if (wk >= 2) tasks.push({ key: "p7", label: "Part 7 – Đọc hiểu (bài)", target: wk >= 4 ? 2 : 1, min: wk >= 4 ? 20 : 10 });
    if (d >= 4) tasks.push({ key: "review", label: "Làm lại bài trong Sổ lỗi", target: 5, min: 8 });
  }
  const minutes = tasks.reduce((s, t) => s + t.min, 0) + 15; // +15: reading explanations & note-taking
  return { day: d, week: wk, focus: FOCUS[wk - 1], mock, tasks, minutes };
}

export const taskDone = (task, counters) => (counters?.[task.key] || 0) >= task.target;
export const dayDone = (plan, counters) => plan.tasks.every((t) => taskDone(t, counters));
export const dayProgress = (plan, counters) =>
  plan.tasks.reduce((s, t) => s + Math.min(1, (counters?.[t.key] || 0) / t.target), 0) / plan.tasks.length;

/** Streak = consecutive days with any activity, counting back from today (today may be empty). */
export function streak(days, today) {
  const has = (k) => days[k] && Object.values(days[k]).some((v) => v > 0);
  let d = has(today) ? today : addDays(today, -1);
  let n = 0;
  while (has(d)) { n++; d = addDays(d, -1); }
  return n;
}
