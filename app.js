import { VOCAB, P5, P2, P34, P7, TIPS } from "./data.js";
import { FAMILY, SUFFIX_HINT } from "./family.js";
import { fmt, addDays, dayIndex, shuffle, estimate, nextVocab, pickUnits, planForDay, taskDone, dayDone, dayProgress, streak } from "./logic.js";

/* ---------- state ---------- */
const KEY = "toeic30_v1";
const def = () => ({ start: fmt(new Date()), vocab: {}, q: {}, err: {}, tags: {}, days: {}, mocks: [], custom: { vocab: [], p5: [], p2: [] }, set: { rate: 0.9, vM: "", vW: "", once: false, accents: true, useFiles: true } });
let S = load();
function load() {
  try { const r = JSON.parse(localStorage.getItem(KEY)); if (r && typeof r === "object") { const d = def(); return { ...d, ...r, custom: { ...d.custom, ...(r.custom || {}) }, set: { ...d.set, ...(r.set || {}) } }; } } catch (e) { /* ignore */ }
  return def();
}
let warned = false;
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { if (!warned) { warned = true; toast("Không lưu được tiến độ (trình duyệt chặn localStorage). Hãy dùng Cài đặt → Xuất tiến độ để sao lưu."); } }
}

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const today = () => fmt(new Date());
const L4 = "ABCD";
let toastT;
function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 3200); }
const mmss = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;
const dayCounters = (k = today()) => S.days[k] || (S.days[k] = {});
function bump(key, n = 1) { const d = dayCounters(); d[key] = (d[key] || 0) + n; save(); }
let cleanup = () => {};
function stopAll() { stopSpeak(); cleanup(); cleanup = () => {}; }

/* ---------- listening audio: recorded files (optional) → neural voices → default voices ---------- */
let voices = [];
const NEURAL = /natural|neural|online/i;
const MALE = /guy|ryan|william|liam|mitchell|connor|clark|james|davis|brian|eric|roger|steffan|christopher|thomas|david|mark|george|daniel|alex|fred|\bmale\b/i;
const FEMALE = /aria|jenny|sonia|libby|natasha|clara|emily|michelle|ana\b|zira|samantha|susan|hazel|karen|moira|victoria|jane|nancy|sara|female/i;
const ACCENTS = { "en-US": "Mỹ", "en-GB": "Anh", "en-AU": "Úc", "en-CA": "Canada" };
const vlang = (v) => v.lang.replace("_", "-");
if ("speechSynthesis" in window) {
  const lv = () => { voices = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang)); };
  lv();
  speechSynthesis.addEventListener("voiceschanged", () => { lv(); if (location.hash === "#settings") route(); });
}
let ttsToken = 0, curAudio = null;
function stopSpeak() {
  ttsToken++;
  if (curAudio) { curAudio.pause(); curAudio = null; }
  if ("speechSynthesis" in window) speechSynthesis.cancel();
}
const vrank = (v) => (NEURAL.test(v.name) ? 2 : 0) + (/google/i.test(v.name) ? 1 : 0);
function voiceFor(role, accent) {
  const manual = role === "M" ? S.set.vM : S.set.vW, mv = manual && voices.find((x) => x.name === manual);
  if (mv) return mv;
  let pool = accent ? voices.filter((v) => vlang(v) === accent) : voices;
  if (!pool.length) pool = voices;
  const want = role === "M" ? MALE : FEMALE, other = role === "M" ? FEMALE : MALE;
  let c = pool.filter((v) => want.test(v.name) && !(role === "M" && /female/i.test(v.name)));
  if (!c.length) c = pool.filter((v) => !other.test(v.name));
  if (!c.length) c = pool;
  return c.slice().sort((a, b) => vrank(b) - vrank(a))[0];
}
/** TOEIC uses US, UK, Australian and Canadian accents – rotate between whatever the browser offers. */
function pickAccent() {
  const av = Object.keys(ACCENTS).filter((a) => voices.some((v) => vlang(v) === a));
  if (!av.length) return null;
  return S.set.accents ? av[Math.floor(Math.random() * av.length)] : av.includes("en-US") ? "en-US" : av[0];
}
function speak(lines, onEnd, accent) {
  if (!("speechSynthesis" in window)) { toast("Trình duyệt không hỗ trợ đọc giọng nói. Hãy dùng Chrome hoặc Edge."); return; }
  stopSpeak();
  const tk = ttsToken, vM = voiceFor("M", accent), vW = voiceFor("W", accent), same = vM === vW;
  let k = 0;
  const next = () => {
    if (tk !== ttsToken) return;
    if (k >= lines.length) { onEnd && onEnd(); return; }
    const l = lines[k++], u = new SpeechSynthesisUtterance(l.t), v = l.v === "M" ? vM : vW;
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = accent || "en-US";
    u.rate = S.set.rate;
    u.pitch = same ? (l.v === "M" ? 0.85 : 1.12) : 1; // only fake a second speaker when both roles share one voice
    u.onend = () => setTimeout(next, l.p ?? 400); u.onerror = () => setTimeout(next, 0);
    speechSynthesis.speak(u);
  };
  next();
}
/** Play a real recording ./audio/<unitId>.mp3 if it exists; otherwise call onFail (→ synthetic voices). */
function playFile(url, onEnd, onFail) {
  stopSpeak();
  const a = new Audio(url); let failed = false;
  const fail = () => { if (failed) return; failed = true; curAudio = null; onFail(); };
  a.addEventListener("error", fail); a.addEventListener("ended", () => { curAudio = null; onEnd(); });
  curAudio = a; a.play().catch(fail);
}

/* ---------- content → "units" (1 unit = what is answered together) ---------- */
const mkQ = (id, r, tag) => ({ id, stem: r[0], opts: r.slice(1, 5), ans: r[5], exp: r[6], tag: tag || r[7] || "Khác" });
const unitsP5 = () => [...P5.map((r, i) => ["p5-" + i, r]), ...S.custom.p5.map((r, i) => ["c5-" + i, r])].map(([id, r]) => ({ id, kind: "p5", qs: [mkQ(id, r)] }));
const unitsP2 = () => [...P2.map((r, i) => ["p2-" + i, r]), ...S.custom.p2.map((r, i) => ["c2-" + i, r])].map(([id, r]) => ({
  id, kind: "p2", hide: true, transcript: r[0],
  audio: (ord) => [{ t: r[0], v: "W", p: 900 }, ...ord.map((o, k) => ({ t: `${L4[k]}. ${r.slice(1, 4)[o]}`, v: "M", p: 500 }))],
  qs: [{ id, stem: "Nghe câu hỏi và chọn câu trả lời phù hợp nhất.", opts: r.slice(1, 4), ans: r[4], exp: r[5], tag: "Part 2" }]
}));
const unitsP34 = () => P34.map((s, i) => ({
  id: "p34-" + i, kind: "p34", audio: s.s.map(([sp, t]) => ({ t, v: sp, p: 500 })),
  transcript: s.s.map(([sp, t]) => (sp === "N" ? "" : sp + ": ") + t).join("\n"),
  qs: s.q.map((r, j) => mkQ(`p34-${i}-${j}`, r, s.k === "conv" ? "Part 3" : "Part 4"))
}));
const unitsP7 = () => P7.map((p, i) => ({ id: "p7-" + i, kind: "p7", passage: p, qs: p.q.map((r, j) => mkQ(`p7-${i}-${j}`, r, "Part 7")) }));
const allUnits = () => [...unitsP2(), ...unitsP34(), ...unitsP5(), ...unitsP7()];
const POSVI = { n: "Danh từ", v: "Động từ", adj: "Tính từ", adv: "Trạng từ" };
const parseFam = (str) => (str || "").split(";").map((p) => { const m = p.match(/^(n|v|adj|adv):([^=]+)=(.+)$/); return m ? { pos: m[1], f: m[2].trim(), vi: m[3].trim() } : null; }).filter(Boolean);
const vocabAll = () => [...VOCAB, ...S.custom.vocab].map((l) => { const [w, pos, vi, ex, fam] = l.split("|"); return { w, pos, vi, ex, fam: parseFam(fam || FAMILY[w]) }; }).filter((c) => c.w && c.vi);
const famHtml = (c, withSay) => c.fam.length ? `<div class="fam"><b>Họ từ</b>${c.fam.map((x) => `<div class="frow"><span class="chip ${x.pos}">${POSVI[x.pos]}</span><b ${x.f.toLowerCase() === c.w.toLowerCase() ? 'class="hw"' : ""}>${esc(x.f)}</b> <span class="mut">${esc(x.vi)}</span>${withSay ? ` <button class="sec sm" data-say="${esc(x.f)}" aria-label="Nghe ${esc(x.f)}">🔊</button>` : ""}</div>`).join("")}<div class="mut hint">${esc(SUFFIX_HINT)}</div></div>` : "";

const unitInfo = (u) => {
  const st = u.qs.map((q) => S.q[q.id]).filter(Boolean);
  return { seen: st.length > 0, err: u.qs.some((q) => S.err[q.id]), t: Math.max(0, ...st.map((s) => s.t || 0)) };
};
function record(q, ok) {
  const s = S.q[q.id] || (S.q[q.id] = { c: 0, w: 0, t: 0 });
  ok ? s.c++ : s.w++; s.t = Date.now();
  if (ok) delete S.err[q.id]; else S.err[q.id] = 1;
  const t = S.tags[q.tag] || (S.tags[q.tag] = { c: 0, w: 0 }); ok ? t.c++ : t.w++;
}
const kindOf = (id) => ({ p2: "p2", c2: "p2", p5: "p5", c5: "p5", p34: "p34", p7: "p7" }[id.split("-")[0]]);
function acc(kinds) {
  let c = 0, w = 0;
  for (const [id, s] of Object.entries(S.q)) if (kinds.includes(kindOf(id))) { c += s.c; w += s.w; }
  return { c, n: c + w, a: c + w ? c / (c + w) : 0 };
}

/* ---------- practice session engine ---------- */
function runSession(cfg) {
  stopAll();
  const { units, exam } = cfg, app = $("#app"), log = [];
  let i = 0, graded = false, plays = 0, committed = false, left = (cfg.minutes || 0) * 60, tm = null;
  const doneU = new Set();
  if (exam) {
    tm = setInterval(() => { left--; const t = $("#timer"); if (t) t.textContent = mmss(left); if (left <= 0) { commit(); finish(); } }, 1000);
  }
  cleanup = () => { clearInterval(tm); };

  function draw() {
    const u = units[i]; graded = false; committed = false; plays = 0;
    const accent = pickAccent(), narr = Math.random() < 0.5 ? "M" : "W";
    u.qs.forEach((q) => { if (!q.ord) q.ord = shuffle(q.opts.map((_, k) => k)); });
    const hasAudio = !!u.audio;
    app.innerHTML = `<div class="card"><div class="row sp"><h2>${esc(cfg.title)} · ${i + 1}/${units.length}</h2>${exam ? `<span class="timer" id="timer">${mmss(left)}</span>` : ""}</div>
      <div class="bar"><i style="width:${(i / units.length) * 100}%"></i></div>
      ${hasAudio ? `<div class="row" style="margin-top:10px"><button id="play">▶ Nghe</button><span class="mut" id="pinfo">${exam || S.set.once ? "Chỉ nghe 1 lần như thi thật" : "Có thể nghe lại"}${accent ? ` · giọng ${ACCENTS[accent]}` : ""}</span></div>` : ""}
      ${u.passage ? `<div class="passage"><b>${esc(u.passage.title)}</b>\n\n${esc(u.passage.body)}</div>` : ""}
      <div id="qs">${u.qs.map((q, qi) => `<div class="q" data-qi="${qi}">${hasAudio && u.hide ? "" : `<div class="stem">${esc(q.stem)}</div>`}
        ${q.ord.map((o, k) => `<label class="opt"><input type="radio" name="q${qi}" value="${k}"><span class="ltr">${L4[k]}</span><span class="otxt ${u.hide ? "hid" : ""}">${esc(q.opts[o])}</span></label>`).join("")}
        <div class="fb"></div></div>`).join("")}</div>
      <div class="row" style="margin-top:10px"><button id="go">${exam ? (i === units.length - 1 ? "Nộp bài" : "Câu tiếp →") : "Chấm điểm"}</button>${exam ? "" : `<button class="sec" id="quit">Dừng</button>`}</div></div>`;
    $$(".opt input", app).forEach((inp) => inp.addEventListener("change", () => { if (graded) return; $$(`input[name="${inp.name}"]`, app).forEach((x) => x.closest(".opt").classList.toggle("sel", x.checked)); }));
    if (hasAudio) {
      const btn = $("#play", app);
      btn.addEventListener("click", () => {
        if ((exam || S.set.once) && plays >= 1) { toast("Chế độ 1 lần nghe: không thể nghe lại."); return; }
        plays++; btn.textContent = "🔊 Đang phát…"; btn.disabled = true;
        const lines = (typeof u.audio === "function" ? u.audio(u.qs[0].ord) : u.audio).map((l) => ({ ...l, v: l.v === "N" ? narr : l.v }));
        const done = () => { btn.disabled = false; btn.textContent = "↻ Nghe lại"; if (exam || S.set.once) btn.disabled = true; };
        if (u.kind === "p34" && S.set.useFiles) playFile(`./audio/${u.id}.mp3`, done, () => speak(lines, done, accent)); else speak(lines, done, accent);
      });
    }
    $("#go", app).addEventListener("click", () => { if (exam) { commit(); next(); } else if (!graded) grade(); else next(); });
    const quit = $("#quit", app); if (quit) quit.addEventListener("click", () => { if (log.length === 0 || confirm("Dừng phiên luyện tập? Kết quả đã chấm vẫn được lưu.")) finish(); });
  }
  function picks(u) { return u.qs.map((q, qi) => { const c = $(`input[name="q${qi}"]:checked`, app); const k = c ? +c.value : -1; return { q, pick: k >= 0 ? q.ord[k] : -1, k }; }); }
  function commit() {
    if (committed || !units[i]) return; committed = true; doneU.add(units[i].id);
    picks(units[i]).forEach(({ q, pick }) => log.push({ u: units[i], q, pick, ok: pick === q.ans }));
  }
  function grade() {
    const u = units[i], ps = picks(u);
    if (ps.some((p) => p.k < 0)) { toast("Hãy chọn đáp án cho tất cả các câu."); return; }
    graded = true; committed = true; doneU.add(u.id); stopSpeak();
    ps.forEach(({ q, pick, k }, qi) => {
      const ok = pick === q.ans; log.push({ u, q, pick, ok }); record(q, ok);
      const box = $(`.q[data-qi="${qi}"]`, app), opts = $$(".opt", box);
      opts.forEach((lab, kk) => { lab.querySelector("input").disabled = true; lab.querySelector(".otxt").classList.remove("hid"); if (q.ord[kk] === q.ans) lab.classList.add("ok"); else if (kk === k) lab.classList.add("bad"); });
      $(".fb", box).innerHTML = `<div class="exp">${ok ? "✅ Đúng." : "❌ Sai."} ${esc(q.exp)}</div>`;
    });
    if (u.transcript) { const d = document.createElement("div"); d.className = "tr"; d.textContent = "Transcript:\n" + u.transcript; $("#qs", app).appendChild(d); }
    bump(cfg.counter || u.kind, 1); save();
    $("#go", app).textContent = i === units.length - 1 ? "Xem kết quả" : "Tiếp →";
  }
  function next() { if (i < units.length - 1) { i++; draw(); } else finish(); }
  function finish() {
    clearInterval(tm); stopSpeak();
    if (exam) units.filter((u) => !doneU.has(u.id)).forEach((u) => u.qs.forEach((q) => log.push({ u, q, pick: -1, ok: false })));
    cfg.onFinish(log); save();
  }
  draw();
}

function summaryView(log, title, extra = "") {
  const n = log.length, c = log.filter((x) => x.ok).length, bad = log.filter((x) => !x.ok);
  $("#app").innerHTML = `<div class="card"><h1>${esc(title)} – kết quả</h1>${extra}
    <div class="big">${c}/${n} <span class="mut">(${n ? Math.round((c / n) * 100) : 0}%)</span></div>
    ${bad.length ? `<h3 style="margin-top:14px">Câu sai (đã lưu vào Sổ lỗi)</h3>${bad.map((x) => `<div class="exp"><b>${esc(x.u.transcript && x.u.kind === "p2" ? x.u.transcript : x.q.stem)}</b><br>Đáp án đúng: <b>${esc(x.q.opts[x.q.ans])}</b><br>${esc(x.q.exp)}</div>`).join("")}` : "<p>Không sai câu nào 🎉</p>"}
    <div class="row" style="margin-top:14px"><a class="btn" href="#home">Về tổng quan</a><a class="btn sec" href="#practice">Luyện tiếp</a></div></div>`;
}

function startPractice(kind, n) {
  const def = { p2: 8, p5: 8, p34: 1, p7: 1, review: 5 };
  n = n || def[kind];
  if (kind === "review") {
    const ids = Object.keys(S.err); const us = allUnits().filter((u) => u.qs.some((q) => ids.includes(q.id)));
    if (!us.length) { toast("Sổ lỗi đang trống – tốt lắm!"); return; }
    const pick = shuffle(us).slice(0, n);
    runSession({ title: "Làm lại câu sai", units: pick, counter: "review", onFinish: (log) => summaryView(log, "Làm lại câu sai") });
    return;
  }
  const pool = { p2: unitsP2, p5: unitsP5, p34: unitsP34, p7: unitsP7 }[kind]();
  const units = pickUnits(pool, unitInfo, n);
  const names = { p2: "Part 2", p5: "Part 5", p34: "Part 3/4", p7: "Part 7" };
  runSession({ title: names[kind], units, onFinish: (log) => summaryView(log, names[kind]) });
}

function startMock() {
  const units = [...pickUnits(unitsP2(), unitInfo, 10), ...pickUnits(unitsP34(), unitInfo, 2), ...pickUnits(unitsP5(), unitInfo, 10), ...pickUnits(unitsP7(), unitInfo, 2)];
  if (!confirm("Thi thử mini: 10 câu Part 2, 2 bộ Part 3/4, 10 câu Part 5, 2 bài Part 7 (khoảng 32 câu) – 22 phút, mỗi đoạn nghe chỉ 1 lần. Bắt đầu?")) return;
  runSession({ title: "Thi thử mini", units, exam: true, minutes: 22, onFinish: (log) => {
    log.forEach((x) => record(x.q, x.ok));
    const part = (ks) => { const l = log.filter((x) => ks.includes(x.u.kind)); const c = l.filter((x) => x.ok).length; return { c, n: l.length, est: estimate(l.length ? c / l.length : 0) }; };
    const Lr = part(["p2", "p34"]), Rr = part(["p5", "p7"]);
    S.mocks.push({ date: today(), L: Lr, R: Rr, total: Lr.est + Rr.est }); bump("mock", 1); save();
    summaryView(log, "Thi thử mini", `<p class="mut">Ước lượng thô (không phải điểm chính thức): Listening ≈ <b>${Lr.est}</b> (${Lr.c}/${Lr.n}) · Reading ≈ <b>${Rr.est}</b> (${Rr.c}/${Rr.n}) · Tổng ≈ <b>${Lr.est + Rr.est}</b></p>`);
  } });
}

/* ---------- vocabulary (Leitner spaced repetition) ---------- */
function startVocab() {
  stopAll();
  const t = today(), day = dayCounters(t), all = vocabAll();
  const due = all.filter((c) => S.vocab[c.w] && S.vocab[c.w].due <= t);
  const fresh = all.filter((c) => !S.vocab[c.w]).slice(0, Math.max(0, 10 - (day.vocabNew || 0)));
  const queue = [...shuffle(due).slice(0, 25), ...fresh];
  const app = $("#app"), counted = new Set(), retried = new Set(); let known = 0;
  if (!queue.length) { app.innerHTML = `<div class="card"><h1>Từ vựng</h1><p>Hôm nay không còn thẻ cần học/ôn. Quay lại vào ngày mai hoặc làm thêm bài luyện tập.</p><a class="btn" href="#home">Về tổng quan</a></div>`; return; }
  const total = queue.length;
  function show() {
    if (!queue.length) { app.innerHTML = `<div class="card"><h1>Hoàn thành!</h1><p>Đã xử lý ${counted.size} thẻ, nhớ được ${known}.</p><div class="row"><a class="btn" href="#home">Về tổng quan</a><a class="btn sec" href="#vocab">Trang từ vựng</a></div></div>`; return; }
    const c = queue[0];
    app.innerHTML = `<div class="card flash"><div class="mut">Còn ${queue.length} thẻ (tổng ${total})</div><div class="w">${esc(c.w)}</div><div class="mut">${esc(c.pos)}</div>
      <p><button class="sec" id="s1">🔊 Nghe từ</button></p><div id="back" style="display:none"><h2>${esc(c.vi)}</h2><p><i>${esc(c.ex)}</i> <button class="sec" id="s2">🔊</button></p>${famHtml(c, true)}
      <div class="row" style="justify-content:center"><button class="dng" id="no">Chưa nhớ</button><button id="yes">Nhớ rồi</button></div></div>
      <p><button id="flip">Xem nghĩa</button></p></div>`;
    $("#s1").onclick = () => speak([{ t: c.w, v: "W" }], undefined, "en-US"); const s2 = $("#s2"); if (s2) s2.onclick = () => speak([{ t: c.ex, v: "W" }], undefined, "en-US");
    $("#flip").onclick = (e) => { $("#back").style.display = "block"; e.target.remove(); const b2 = $("#s2"); if (b2) b2.onclick = () => speak([{ t: c.ex, v: "W" }], undefined, "en-US"); $$("[data-say]").forEach((b) => (b.onclick = () => speak([{ t: b.dataset.say, v: "W" }], undefined, "en-US"))); };
    const ans = (ok) => {
      const isNew = !S.vocab[c.w]; S.vocab[c.w] = nextVocab(S.vocab[c.w], ok, today());
      if (isNew) day.vocabNew = (day.vocabNew || 0) + 1;
      if (!counted.has(c.w)) { counted.add(c.w); bump("vocab", 1); }
      if (ok) known++; queue.shift();
      if (!ok && !retried.has(c.w)) { retried.add(c.w); queue.push(c); }
      save(); show();
    };
    $("#yes").onclick = () => ans(true); $("#no").onclick = () => ans(false);
  }
  show();
}

/* ---------- views ---------- */
const views = {
  home() {
    const t = today(), d = dayIndex(S.start), inRange = d >= 1 && d <= 30, plan = planForDay(Math.min(30, Math.max(1, d))), cnt = S.days[t] || {};
    const lastMock = S.mocks[S.mocks.length - 1];
    const aL = acc(["p2", "p34"]), aR = acc(["p5", "p7"]);
    const estL = aL.n >= 10 ? estimate(aL.a) : null, estR = aR.n >= 10 ? estimate(aR.a) : null;
    const known = Object.values(S.vocab).filter((v) => v.box >= 3).length;
    const weak = Object.entries(S.tags).filter(([, v]) => v.c + v.w >= 3).map(([k, v]) => [k, v.c / (v.c + v.w), v.c + v.w]).sort((a, b) => a[1] - b[1]).slice(0, 3);
    const status = d < 1 ? `Bắt đầu sau ${1 - d} ngày` : d > 30 ? "Đã hết lộ trình 30 ngày – tiếp tục ôn Sổ lỗi" : `Ngày ${d}/30 · còn ${30 - d} ngày`;
    return `<h1>Tổng quan</h1>
    <div class="grid" style="margin-bottom:14px">
      <div class="card"><div class="mut">Tiến độ lộ trình</div><div class="big">${status}</div><div class="bar" style="margin-top:8px"><i style="width:${Math.min(100, Math.max(0, d) / 30 * 100)}%"></i></div></div>
      <div class="card"><div class="mut">Điểm ước lượng (tham khảo)</div><div class="big">${lastMock ? lastMock.total : estL !== null && estR !== null ? estL + estR : "—"}</div><div class="mut">Xuất phát 350 · Mục tiêu 450–500${lastMock ? ` · thi thử ${esc(lastMock.date)}` : estL !== null ? " · tạm tính từ bài luyện" : " · làm thi thử để có số liệu"}</div></div>
      <div class="card"><div class="mut">Chuỗi ngày học liên tiếp</div><div class="big">${streak(S.days, t)} ngày</div><div class="mut">Từ vựng đã thuộc: ${known}/${vocabAll().length}</div></div>
    </div>
    <div class="card"><div class="row sp"><h2>Hôm nay${inRange ? ` – Ngày ${d}` : ""}: ${esc(plan.focus)}</h2><span class="chip">≈ ${plan.minutes} phút</span></div>
      ${plan.tasks.map((tk) => taskRow(tk, cnt)).join("")}</div>
    <div class="grid">
      <div class="card"><h2>Xu hướng điểm thi thử</h2>${trendSvg()}</div>
      <div class="card"><h2>Chủ đề cần cải thiện</h2>${weak.length ? `<ul class="t">${weak.map(([k, a, n]) => `<li>${esc(k)}: <b>${Math.round(a * 100)}%</b> đúng (${n} câu)</li>`).join("")}</ul>` : `<p class="mut">Làm thêm ít nhất vài câu mỗi chủ đề để thấy điểm yếu.</p>`}
        <p class="mut">Sổ lỗi đang có <b>${Object.keys(S.err).length}</b> câu.</p></div>
    </div>`;
  },
  plan() {
    const d = dayIndex(S.start); let h = `<h1>Lộ trình 30 ngày</h1><p class="mut">Bắt đầu: ${esc(S.start)} (đổi ở Cài đặt). Mỗi nhiệm vụ tự tính hoàn thành khi bạn làm đủ số lượng.</p>`;
    for (let n = 1; n <= 30; n++) {
      const p = planForDay(n), k = addDays(S.start, n - 1), c = S.days[k] || {}, full = dayDone(p, c), past = n < d;
      h += `<div class="card day ${n === d ? "today" : full ? "full" : past ? "miss" : ""}" id="d${n}"><div class="row sp"><b>Ngày ${n} · ${esc(k)}${p.mock ? " · 📝 Thi thử" : ""}</b><span class="chip ${full ? "ok" : ""}">${full ? "Hoàn thành" : Math.round(dayProgress(p, c) * 100) + "%"} · ≈${p.minutes}p</span></div>
        <div class="mut">Tuần ${p.week}: ${esc(p.focus)}</div>${p.tasks.map((t) => `<span class="chip ${taskDone(t, c) ? "ok" : ""}">${esc(t.label)}: ${Math.min(c[t.key] || 0, t.target)}/${t.target}</span>`).join("")}</div>`;
    }
    return h;
  },
  practice() {
    const cards = [["p2", "Part 2 – Hỏi đáp (nghe)", "Nghe câu hỏi, chọn câu trả lời. Đáp án ẩn cho đến khi chấm.", unitsP2().length, 8], ["p34", "Part 3/4 – Hội thoại, bài nói (nghe)", "Nghe rồi trả lời 3 câu hỏi.", unitsP34().length, 1], ["p5", "Part 5 – Điền từ (đọc)", "Từ loại, thì, giới từ, từ vựng.", unitsP5().length, 8], ["p7", "Part 7 – Đọc hiểu (đọc)", "Email, thông báo, quảng cáo, bài báo ngắn.", unitsP7().length, 1]];
    const a = (k) => acc([k]);
    return `<h1>Luyện tập</h1><div class="grid">${cards.map(([k, t, ds, n, dn]) => `<div class="card"><h2>${t}</h2><p class="mut">${ds}</p><p class="mut">Kho: ${n} ${k === "p34" || k === "p7" ? "bộ" : "câu"} · Đã làm ${a(k).n} câu · Đúng ${a(k).n ? Math.round(a(k).a * 100) : 0}%</p><button data-act="start" data-arg="${k}" data-n="${dn}">Luyện ${dn} ${k === "p34" ? "bộ" : k === "p7" ? "bài" : "câu"}</button></div>`).join("")}</div>
    <div class="card" style="margin-top:14px"><p class="mut">Hệ thống ưu tiên câu chưa làm, rồi câu từng sai. Cần thêm câu hỏi? Vào Cài đặt → Nhập thêm nội dung.</p></div>`;
  },
  vocab() {
    const all = vocabAll(), t = today(), dueN = all.filter((c) => S.vocab[c.w] && S.vocab[c.w].due <= t).length, newN = all.filter((c) => !S.vocab[c.w]).length, known = Object.values(S.vocab).filter((v) => v.box >= 3).length;
    return `<h1>Từ vựng công sở</h1><div class="card"><div class="grid"><div><div class="big">${dueN}</div><div class="mut">thẻ đến hạn ôn</div></div><div><div class="big">${newN}</div><div class="mut">từ chưa học</div></div><div><div class="big">${known}</div><div class="mut">từ đã thuộc (hộp ≥3)</div></div></div>
    <p class="mut">Mỗi ngày học tối đa 10 từ mới + ôn các thẻ đến hạn theo lịch lặp lại ngắt quãng (1–2–4–7–15 ngày).</p><button data-act="vocab">Bắt đầu học thẻ</button></div>
    <div class="card"><h2>Danh sách từ</h2><table><tr><th>Từ</th><th>Nghĩa</th><th>Họ từ</th><th>Hộp</th></tr>${all.map((c) => `<tr><td>${esc(c.w)} <span class="mut">${esc(c.pos)}</span></td><td>${esc(c.vi)}</td><td>${c.fam.map((x) => `<span class="chip ${x.pos}">${x.pos}</span>${esc(x.f)} `).join("")}</td><td>${S.vocab[c.w] ? S.vocab[c.w].box : "–"}</td></tr>`).join("")}</table></div>`;
  },
  errors() {
    const ids = Object.keys(S.err), units = allUnits(), byQ = {}; units.forEach((u) => u.qs.forEach((q) => (byQ[q.id] = { u, q })));
    const rows = ids.map((id) => byQ[id]).filter(Boolean);
    return `<h1>Sổ lỗi</h1><div class="card"><p>Có <b>${rows.length}</b> câu cần ôn lại. Làm lại đúng một lần là câu được gỡ khỏi sổ.</p><button data-act="start" data-arg="review" data-n="5" ${rows.length ? "" : "disabled"}>Làm lại 5 bài</button></div>
    ${rows.map(({ u, q }) => `<div class="card"><span class="chip">${esc(q.tag)}</span><div><b>${esc(u.kind === "p2" ? u.transcript : q.stem)}</b></div><div>Đáp án đúng: <b>${esc(q.opts[q.ans])}</b></div><div class="exp">${esc(q.exp)}</div></div>`).join("")}`;
  },
  mock() {
    return `<h1>Thi thử mini</h1><div class="card"><p>32 câu (10 Part 2 + 2 bộ Part 3/4 + 10 Part 5 + 2 bài Part 7), 22 phút, mỗi đoạn nghe chỉ 1 lần. Nên làm vào ngày 1, 10, 20, 30 để đo tiến độ.</p><button data-act="mock">Bắt đầu thi thử</button></div>
    <div class="card"><h2>Lịch sử</h2>${S.mocks.length ? `<table><tr><th>Ngày</th><th>Listening ≈</th><th>Reading ≈</th><th>Tổng ≈</th></tr>${S.mocks.map((m) => `<tr><td>${esc(m.date)}</td><td>${m.L.est} (${m.L.c}/${m.L.n})</td><td>${m.R.est} (${m.R.c}/${m.R.n})</td><td><b>${m.total}</b></td></tr>`).join("")}</table>` : `<p class="mut">Chưa có.</p>`}
    <p class="mut">Điểm quy đổi chỉ mang tính tham khảo. Để đo chính xác hãy làm đề thi thử chính thức (ETS) vào các ngày mốc.</p></div>`;
  },
  tips() { return `<h1>Mẹo theo Part</h1><div class="card"><h2>Nhận dạng từ loại nhanh (Part 5)</h2><p>${esc(SUFFIX_HINT)}</p></div>${TIPS.map((x) => `<div class="card"><h2>${esc(x.t)}</h2><ul class="t">${x.i.map((i) => `<li>${esc(i)}</li>`).join("")}</ul></div>`).join("")}`; },
  settings() {
    const opt = (sel) => `<option value="">Tự động</option>${voices.map((v) => `<option ${v.name === sel ? "selected" : ""} value="${esc(v.name)}">${esc(v.name)} (${esc(v.lang)})</option>`).join("")}`;
    return `<h1>Cài đặt</h1>
    <div class="card"><h2>Lộ trình</h2><label>Ngày bắt đầu: <input type="date" id="st" value="${esc(S.start)}"></label> <button class="sec" data-act="setstart">Lưu</button></div>
    <div class="card"><h2>Giọng đọc (Listening)</h2><p class="mut">${voices.filter((v) => NEURAL.test(v.name)).length ? `Đã phát hiện ${voices.filter((v) => NEURAL.test(v.name)).length} giọng neural (tự nhiên) – tool tự ưu tiên các giọng này.` : "Chưa thấy giọng neural. Dùng <b>Microsoft Edge</b> để có các giọng “Microsoft … Online (Natural)” (Aria, Jenny, Guy, Ryan, Sonia…) nghe gần như người thật, miễn phí."}</p>
      <p><label><input type="checkbox" id="accents" ${S.set.accents ? "checked" : ""}> Xoay vòng giọng Mỹ / Anh / Úc / Canada như đề TOEIC thật</label></p>
      <p><label><input type="checkbox" id="usefiles" ${S.set.useFiles ? "checked" : ""}> Ưu tiên file ghi âm thật trong thư mục <code>audio/</code> (Part 3/4) nếu có</label></p>
      <p><label>Tốc độ: <input type="range" id="rate" min="0.6" max="1.3" step="0.05" value="${S.set.rate}"> <span id="rv">${S.set.rate}</span></label></p>
      <p><label>Giọng nam: <select id="vm">${opt(S.set.vM)}</select></label></p><p><label>Giọng nữ: <select id="vw">${opt(S.set.vW)}</select></label></p>
      <p><label><input type="checkbox" id="once" ${S.set.once ? "checked" : ""}> Chỉ nghe 1 lần cả khi luyện tập (giống thi thật)</label></p>
      <button class="sec" data-act="testvoice">Nghe thử</button> <span class="mut">${voices.length ? voices.length + " giọng tiếng Anh" : "Chưa phát hiện giọng tiếng Anh"}</span></div>
    <div class="card"><h2>Sao lưu tiến độ</h2><p class="mut">Tiến độ lưu trong trình duyệt này. Xuất file để sao lưu hoặc chuyển máy.</p>
      <button data-act="export">Xuất tiến độ (.json)</button> <label class="btn sec">Nhập tiến độ<input type="file" id="imp" accept="application/json" hidden></label></div>
    <div class="card"><h2>Nhập thêm nội dung</h2><p class="mut">Dán JSON dạng: {"vocab":["word|loại|nghĩa|ví dụ"],"p5":[["câu có ___","đáp án A","B","C","D",0,"giải thích","chủ đề"]],"p2":[["câu hỏi","A","B","C",0,"giải thích"]]} (số cuối là vị trí đáp án đúng, bắt đầu từ 0).</p>
      <textarea id="cj" placeholder='{"vocab":[],"p5":[],"p2":[]}'></textarea><p><button data-act="addcustom">Thêm</button> <span class="mut">Đã thêm: ${S.custom.vocab.length} từ, ${S.custom.p5.length} câu Part 5, ${S.custom.p2.length} câu Part 2</span></p></div>
    <div class="card"><h2>Xóa dữ liệu</h2><button class="dng" data-act="reset">Xóa toàn bộ tiến độ</button></div>`;
  }
};
function taskRow(tk, cnt) {
  const n = cnt[tk.key] || 0, done = taskDone(tk, cnt), act = tk.key === "vocab" ? `data-act="vocab"` : tk.key === "mock" ? `data-act="mock"` : `data-act="start" data-arg="${tk.key}" data-n="${Math.max(1, tk.target - n)}"`;
  return `<div class="task"><div>${esc(tk.label)} <span class="mut">${Math.min(n, tk.target)}/${tk.target}</span></div><div class="bar ${done ? "ok" : ""}"><i style="width:${Math.min(100, (n / tk.target) * 100)}%"></i></div>${done ? `<span class="done">✓ Xong</span>` : `<button ${act}>Làm ngay</button>`}</div>`;
}
function trendSvg() {
  const m = S.mocks; if (!m.length) return `<p class="mut">Chưa có bài thi thử. Làm bài thi thử đầu vào ở ngày 1.</p>`;
  const W = 300, H = 130, lo = 250, hi = 550, y = (v) => H - 15 - ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * (H - 30), x = (i) => 20 + (m.length === 1 ? 130 : (i / (m.length - 1)) * 260);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Điểm thi thử"><rect x="20" y="${y(500)}" width="270" height="${y(450) - y(500)}" fill="#e3f6ee"/><line x1="20" x2="290" y1="${y(350)}" y2="${y(350)}" stroke="#c4301c" stroke-dasharray="4 3"/><text x="22" y="${y(350) - 3}" font-size="9" fill="#c4301c">350</text><text x="22" y="${y(500) + 10}" font-size="9" fill="#12805c">450–500</text>
  <polyline fill="none" stroke="#2457d6" stroke-width="2" points="${m.map((p, i) => `${x(i)},${y(p.total)}`).join(" ")}"/>${m.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.total)}" r="3.5" fill="#2457d6"/><text x="${x(i)}" y="${y(p.total) - 7}" font-size="10" text-anchor="middle">${p.total}</text>`).join("")}</svg>`;
}

/* ---------- actions & router ---------- */
function download(name, text) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "application/json" })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
const actions = {
  start: (el) => startPractice(el.dataset.arg, +el.dataset.n || undefined),
  vocab: () => startVocab(),
  mock: () => startMock(),
  setstart: () => { const v = $("#st").value; if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) { toast("Ngày không hợp lệ."); return; } S.start = v; save(); toast("Đã lưu ngày bắt đầu."); },
  testvoice: () => { S.set.vM = $("#vm").value; S.set.vW = $("#vw").value; const ac = pickAccent(); speak([{ t: "Good morning. The meeting has been moved to Thursday.", v: "W" }, { t: "Thank you. I will update the schedule.", v: "M" }], undefined, ac); if (ac) toast("Giọng " + ACCENTS[ac]); },
  export: () => download(`toeic30-tien-do-${today()}.json`, JSON.stringify(S, null, 1)),
  reset: () => { if (confirm("Xóa toàn bộ tiến độ và dữ liệu đã nhập? Không thể hoàn tác.")) { S = def(); save(); toast("Đã xóa."); route(); } },
  addcustom: () => {
    let j; try { j = JSON.parse($("#cj").value); } catch (e) { toast("JSON không hợp lệ: " + e.message); return; }
    const v = (j.vocab || []).filter((s) => typeof s === "string" && s.split("|").length >= 3), p5 = (j.p5 || []).filter((r) => Array.isArray(r) && r.length >= 7 && r.slice(0, 5).every((x) => typeof x === "string") && Number.isInteger(r[5]) && r[5] >= 0 && r[5] <= 3), p2 = (j.p2 || []).filter((r) => Array.isArray(r) && r.length >= 6 && r.slice(0, 4).every((x) => typeof x === "string") && Number.isInteger(r[4]) && r[4] >= 0 && r[4] <= 2);
    S.custom.vocab.push(...v); S.custom.p5.push(...p5); S.custom.p2.push(...p2); save();
    toast(`Đã thêm ${v.length} từ, ${p5.length} câu Part 5, ${p2.length} câu Part 2.`); route();
  }
};
// Clicking a link to the page we are already on (e.g. leaving a session) must re-render it.
document.addEventListener("click", (e) => { const a = e.target.closest('a[href^="#"]'); if (a && (location.hash || "#home") === a.getAttribute("href")) { e.preventDefault(); route(); } });
document.addEventListener("click", (e) => { const el = e.target.closest("[data-act]"); if (el && actions[el.dataset.act]) { e.preventDefault(); actions[el.dataset.act](el); } });
document.addEventListener("change", (e) => {
  if (e.target.id === "rate") { S.set.rate = +e.target.value; $("#rv").textContent = S.set.rate; save(); }
  if (e.target.id === "vm") { S.set.vM = e.target.value; save(); }
  if (e.target.id === "vw") { S.set.vW = e.target.value; save(); }
  if (e.target.id === "once") { S.set.once = e.target.checked; save(); }
  if (e.target.id === "accents") { S.set.accents = e.target.checked; save(); }
  if (e.target.id === "usefiles") { S.set.useFiles = e.target.checked; save(); }
  if (e.target.id === "imp") {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => { try { const j = JSON.parse(r.result); if (!j || typeof j !== "object" || !("q" in j) || !("vocab" in j)) throw new Error("Sai định dạng file."); if (!confirm("Ghi đè tiến độ hiện tại bằng file này?")) return; S = { ...def(), ...j }; save(); toast("Đã nhập tiến độ."); route(); } catch (err) { toast("Không nhập được: " + err.message); } };
    r.onerror = () => toast("Không đọc được file."); r.readAsText(f);
  }
});
function route() {
  stopAll();
  const r = (location.hash || "#home").slice(1), name = views[r] ? r : "home";
  $$("#nav a").forEach((a) => a.classList.toggle("on", a.dataset.r === name));
  $("#app").innerHTML = views[name]();
  if (name === "plan") { const d = dayIndex(S.start); const el = $("#d" + Math.min(30, Math.max(1, d))); if (el) el.scrollIntoView({ block: "center" }); }
}
window.addEventListener("hashchange", route);
route();
