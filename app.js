(() => {
  "use strict";

  // ---------- data ----------
  const SECTIONS = [];
  const Q = [];
  for (const line of window.CIVICS_RAW.split("\n")) {
    if (!line.trim()) continue;
    if (line.startsWith("## ")) {
      const [en, fa] = line.slice(3).split(" | ");
      SECTIONS.push({ en, fa, ids: [] });
      continue;
    }
    if (line.startsWith("- ")) {
      const [en, fa] = line.slice(2).split(" ~ ");
      Q[Q.length - 1].a.push({ en, fa });
      continue;
    }
    const [n, star, en, fa] = line.split("|");
    const q = { n: +n, star: star === "*", en, fa, a: [], sec: SECTIONS.length - 1 };
    Q.push(q);
    SECTIONS[SECTIONS.length - 1].ids.push(q.n);
  }
  const byN = (n) => Q[n - 1];
  const LOCAL = window.LOCAL;

  // ---------- storage ----------
  const KEY = "civics2025.v1";
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  let S = load();
  S.p = S.p || {};          // per-question progress: { box, seen, miss, last }
  S.opt = Object.assign({ fa: true, speak: false, only6520: false }, S.opt || {});
  S.mocks = S.mocks || [];  // { date, right, wrong, passed }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  const P = (n) => (S.p[n] = S.p[n] || { box: 0, seen: 0, miss: 0, last: 0 });

  const pool = () => S.opt.only6520 ? Q.filter(q => q.star) : Q;
  const mastered = (n) => (S.p[n] && S.p[n].box >= 3);
  const weak = (n) => { const p = S.p[n]; return !!p && p.seen > 0 && p.box === 0 && p.miss > 0; };

  function mark(n, ok) {
    const p = P(n);
    p.seen++; p.last = Date.now();
    if (ok) p.box = Math.min(4, p.box + 1);
    else { p.box = 0; p.miss++; }
    save();
  }

  // ---------- helpers ----------
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const today = () => new Date().toISOString().slice(0, 10);

  function localFor(n) {
    const list = LOCAL && LOCAL.answers[n];
    if (!list) return null;
    const d = today();
    return list.filter(x => (!x.from || d >= x.from) && (!x.until || d < x.until));
  }

  function answersHTML(q) {
    let h = "";
    const loc = localFor(q.n);
    if (loc && loc.length) {
      h += `<div class="local"><div class="lbl">Your answer · ${esc(LOCAL.place)}</div>` +
        loc.map(x => `<div class="en">${esc(x.en)}</div><div class="fa">${esc(x.da)}</div>${x.note ? `<div class="note">${esc(x.note)}</div>` : ""}`).join("") +
        `</div><div class="hint" style="margin-bottom:6px">Official USCIS answer:</div>`;
    }
    if (q.a.length > 3 && !(loc && loc.length)) h += `<div class="hint" style="margin:0 0 4px">Any one of these is correct (unless the question asks for more):</div>`;
    h += q.a.map(a => `<div class="ans"><div class="en">${esc(a.en)}</div><div class="fa">${esc(a.fa || "")}</div></div>`).join("");
    if (q.n === 117) h += `<div class="hint">Full list of tribes: bia.gov</div>`;
    return h;
  }

  function spokenAnswer(q) {
    const loc = localFor(q.n);
    if (loc && loc.length) return loc.map(x => x.en).join(", or ");
    return q.a.slice(0, 3).map(a => a.en.replace(/\[.*?\]/g, "").replace(/[()]/g, "")).join(". Or: ");
  }

  // ---------- speech ----------
  let voice = null;
  function pickVoice() {
    if (!("speechSynthesis" in window)) return;
    const vs = speechSynthesis.getVoices().filter(v => /^en[-_]US/i.test(v.lang));
    voice = vs.find(v => /Samantha|Google US English|Aria|Jenny|Allison/i.test(v.name)) || vs[0] || null;
  }
  if ("speechSynthesis" in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function speak(text) {
    if (!("speechSynthesis" in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US"; u.rate = 0.9; if (voice) u.voice = voice;
    speechSynthesis.speak(u);
  }
  function syncSpeakIcon() { $("speakToggle").textContent = S.opt.speak ? "🔊" : "🔈"; $("optSpeak").checked = S.opt.speak; }

  // ---------- navigation ----------
  const VIEWS = ["home", "picker", "study", "mock", "mockResult", "list", "settings"];
  const TITLES = { home: "Citizenship Prep", picker: "Flashcards", study: "Flashcards", mock: "Mock interview", mockResult: "Mock interview", list: "All questions", settings: "Settings" };
  let current = "home";
  function show(v, push = true) {
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    VIEWS.forEach(x => $(x).classList.toggle("hidden", x !== v));
    $("title").textContent = TITLES[v];
    $("backBtn").classList.toggle("hidden", v === "home");
    current = v;
    if (push) history.pushState({ v }, "", "#" + v);
    window.scrollTo(0, 0);
    if (v === "home") renderHome();
  }
  window.addEventListener("popstate", (e) => {
    const v = (e.state && e.state.v) || "home";
    if (current === "mock" && v !== "mock" && mock && !mock.done && !confirm("Leave the mock interview?")) { history.pushState({ v: current }, "", "#" + current); return; }
    show(v === "study" || v === "mock" ? "home" : v, false);
  });
  $("backBtn").onclick = () => history.back();

  // ---------- home ----------
  function renderHome() {
    const ids = pool().map(q => q.n);
    const m = ids.filter(mastered).length;
    const pct = Math.round(100 * m / ids.length);
    $("masteredN").textContent = m;
    $("masteredN").nextSibling.textContent = " / " + ids.length;
    $("ringFg").setAttribute("stroke-dashoffset", String(264 - 264 * m / ids.length));
    $("ringTxt").textContent = pct + "%";
    $("sSeen").textContent = ids.filter(n => S.p[n] && S.p[n].seen).length;
    const w = ids.filter(weak).length;
    $("sWeak").textContent = w;
    const best = S.mocks.filter(x => x.total === (S.opt.only6520 ? 10 : 20)).reduce((b, x) => Math.max(b, x.right), -1);
    $("sBest").textContent = best < 0 ? "–" : best + "/" + (S.opt.only6520 ? 6 : 12);
    $("goWeak").disabled = w === 0;
    $("goWeak").style.opacity = w === 0 ? .5 : 1;
    $("weakSub").textContent = w ? `${w} question${w > 1 ? "s" : ""} you missed · سوال‌هایی که اشتباه کردید` : "Nothing yet — miss one and it shows up here";
  }

  // ---------- flashcards ----------
  function smartDeck(ids, size = 15) {
    const missed = ids.filter(weak);
    const unseen = ids.filter(n => !S.p[n] || !S.p[n].seen);
    const rest = ids.filter(n => !missed.includes(n) && !unseen.includes(n))
      .sort((a, b) => (P(a).box - P(b).box) || (P(a).last - P(b).last));
    const out = [...shuffle(missed).slice(0, 6)];
    unseen.slice(0, 8).forEach(n => { if (out.length < size) out.push(n); });
    for (const n of rest) { if (out.length >= size) break; out.push(n); }
    for (const n of unseen) { if (out.length >= size) break; if (!out.includes(n)) out.push(n); }
    return shuffle(out);
  }

  function renderPicker() {
    const ids = pool().map(q => q.n);
    const decks = [
      { label: "⭐ Smart review (recommended)", sub: "New ones + ones you missed + ones due again", make: () => smartDeck(ids) },
      ...SECTIONS.map(s => {
        const sids = s.ids.filter(n => ids.includes(n));
        return { label: s.en, sub: `${sids.filter(mastered).length}/${sids.length} learned · ${s.fa}`, make: () => sids.slice(), n: sids.length };
      }).filter(d => d.n),
      { label: "🔀 All questions, shuffled", sub: `${ids.length} cards`, make: () => shuffle(ids) }
    ];
    $("deckList").innerHTML = "";
    decks.forEach(d => {
      const b = document.createElement("button");
      b.className = "btn light";
      b.innerHTML = `${esc(d.label)}<small>${esc(d.sub)}</small>`;
      b.onclick = () => startStudy(d.make());
      $("deckList").appendChild(b);
    });
  }

  let st = null;
  function startStudy(deck) {
    if (!deck.length) return;
    st = { deck, i: 0, total: deck.length, done: 0 };
    show("study");
    renderCard();
  }
  function renderCard() {
    const q = byN(st.deck[st.i]);
    $("stCount").textContent = `${st.done + 1} / ${st.total}`;
    $("stBar").style.width = (100 * st.done / st.total) + "%";
    $("stNum").innerHTML = `<span>Question ${q.n}${q.star ? ' <span class="star">★ 65/20</span>' : ""}</span><span>${esc(SECTIONS[q.sec].en.split(": ")[1] || "")}</span>`;
    $("stQ").textContent = q.en;
    $("stQfa").textContent = q.fa;
    $("stA").innerHTML = answersHTML(q);
    $("stA").classList.add("hidden");
    $("stTap").classList.remove("hidden");
    $("stBtns").classList.add("hidden");
    if (S.opt.speak) speak(q.en);
  }
  function revealCard() {
    if (!$("stA").classList.contains("hidden")) return;
    $("stA").classList.remove("hidden");
    $("stTap").classList.add("hidden");
    $("stBtns").classList.remove("hidden");
    if (S.opt.speak) speak(spokenAnswer(byN(st.deck[st.i])));
  }
  $("stCard").addEventListener("click", (e) => { if (e.target.closest(".speak")) return; revealCard(); });
  $("stSpeak").onclick = () => {
    const q = byN(st.deck[st.i]);
    speak($("stA").classList.contains("hidden") ? q.en : q.en + " ... " + spokenAnswer(q));
  };
  function nextCard(ok) {
    const n = st.deck[st.i];
    mark(n, ok);
    if (ok) { st.done++; st.i++; }
    else {
      // bring it back a few cards later in this session
      st.deck.splice(st.i, 1);
      st.deck.splice(Math.min(st.deck.length, st.i + 3), 0, n);
    }
    if (st.i >= st.deck.length) { finishStudy(); return; }
    renderCard();
  }
  $("stGot").onclick = () => nextCard(true);
  $("stAgain").onclick = () => nextCard(false);
  function finishStudy() {
    $("stBar").style.width = "100%";
    const learned = pool().filter(q => mastered(q.n)).length;
    alert(`Nice work! Deck finished.\nکار خوب! این دسته تمام شد.\n\nLearned so far: ${learned} / ${pool().length}`);
    history.back();
  }

  // ---------- mock interview ----------
  let mock = null;
  function startMock() {
    const is6520 = S.opt.only6520;
    const total = is6520 ? 10 : 20, pass = is6520 ? 6 : 12, fail = total - pass + 1;
    mock = { qs: shuffle(pool().map(q => q.n)).slice(0, total), i: 0, right: 0, wrong: 0, missed: [], total, pass, fail, done: false };
    show("mock");
    renderMock();
  }
  function renderMock() {
    const q = byN(mock.qs[mock.i]);
    $("mQ").textContent = mock.i + 1;
    $("mR").textContent = mock.right; $("mR").nextSibling.textContent = "correct / " + mock.pass;
    $("mW").textContent = mock.wrong; $("mW").nextSibling.textContent = "wrong / " + mock.fail;
    $("mNum").textContent = `Question ${mock.i + 1} of up to ${mock.total}`;
    $("mQtext").textContent = q.en;
    $("mQfa").textContent = q.fa;
    $("mA").innerHTML = answersHTML(q);
    $("mA").classList.add("hidden");
    $("mShowRow").classList.remove("hidden");
    $("mBtns").classList.add("hidden");
    if (S.opt.speak) speak(q.en);
  }
  $("mShow").onclick = () => {
    $("mA").classList.remove("hidden");
    $("mShowRow").classList.add("hidden");
    $("mBtns").classList.remove("hidden");
  };
  $("mSpeak").onclick = () => speak(byN(mock.qs[mock.i]).en);
  function answerMock(ok) {
    const n = mock.qs[mock.i];
    mark(n, ok);
    if (ok) mock.right++; else { mock.wrong++; mock.missed.push(n); }
    mock.i++;
    if (mock.right >= mock.pass || mock.wrong >= mock.fail || mock.i >= mock.qs.length) return endMock();
    renderMock();
  }
  $("mRight").onclick = () => answerMock(true);
  $("mWrong").onclick = () => answerMock(false);
  function endMock() {
    mock.done = true;
    const passed = mock.right >= mock.pass;
    S.mocks.push({ date: Date.now(), right: mock.right, wrong: mock.wrong, passed, total: mock.total });
    save();
    $("rEmoji").textContent = passed ? "🎉" : "💪";
    $("rTitle").textContent = passed ? "You passed!" : "Not yet — keep going";
    $("rTitleFa").textContent = passed ? "قبول شدید!" : "هنوز نه — ادامه بدهید";
    $("rText").textContent = `${mock.right} correct, ${mock.wrong} wrong after ${mock.i} questions. ` +
      (passed ? `At the real interview the officer would stop here.` : `The officer stops after ${mock.fail} wrong answers. Practice the ones below.`);
    $("rMissH").classList.toggle("hidden", !mock.missed.length);
    $("rMiss").innerHTML = mock.missed.map(n => itemHTML(byN(n))).join("");
    show("mockResult");
    history.replaceState({ v: "mockResult" }, "", "#mockResult");
  }
  $("rAgain").onclick = () => startMock();
  $("rHome").onclick = () => show("home");

  // ---------- list ----------
  function itemHTML(q) {
    const p = S.p[q.n];
    const cls = !p || !p.seen ? "" : p.box >= 3 ? "l3" : p.box === 2 ? "l2" : p.box === 1 ? "l1" : "miss";
    const loc = localFor(q.n);
    const ans = loc && loc.length ? loc.map(x => x.en).join(" / ") : q.a.map(a => a.en).join(" · ");
    return `<div class="item"><div class="q"><span class="dot ${cls}"></span>${q.n}. ${esc(q.en)}${q.star ? ' <span class="star">★</span>' : ""}</div>` +
      `<div class="fa">${esc(q.fa)}</div><div class="a">${esc(ans)}</div></div>`;
  }
  function renderList() {
    const term = $("search").value.trim().toLowerCase();
    const items = pool().filter(q => !term || (q.n + " " + q.en + " " + q.fa + " " + q.a.map(a => a.en + " " + a.fa).join(" ")).toLowerCase().includes(term));
    let html = "", lastSec = -1;
    for (const q of items) {
      if (q.sec !== lastSec) { html += `<h2>${esc(SECTIONS[q.sec].en)}</h2>`; lastSec = q.sec; }
      html += itemHTML(q);
    }
    $("listItems").innerHTML = html || `<p class="hint">No matches.</p>`;
  }
  $("search").addEventListener("input", renderList);

  // ---------- settings ----------
  function applyOpts() {
    document.body.classList.toggle("nofa", !S.opt.fa);
    $("optFa").checked = S.opt.fa;
    $("opt6520").checked = S.opt.only6520;
    syncSpeakIcon();
  }
  $("optFa").onchange = (e) => { S.opt.fa = e.target.checked; save(); applyOpts(); };
  $("optSpeak").onchange = (e) => { S.opt.speak = e.target.checked; save(); syncSpeakIcon(); };
  $("opt6520").onchange = (e) => { S.opt.only6520 = e.target.checked; save(); };
  $("speakToggle").onclick = () => { S.opt.speak = !S.opt.speak; save(); syncSpeakIcon(); if (S.opt.speak) speak("Read aloud is on."); };
  $("resetBtn").onclick = () => { if (confirm("Erase all progress? This cannot be undone.")) { S.p = {}; S.mocks = []; save(); show("home"); } };
  $("placeTxt").textContent = LOCAL.place;
  $("checkedTxt").textContent = new Date(LOCAL.checked + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

  // ---------- wire home ----------
  $("goStudy").onclick = () => { renderPicker(); show("picker"); };
  $("goMock").onclick = startMock;
  $("goWeak").onclick = () => { const w = pool().map(q => q.n).filter(weak); if (w.length) startStudy(shuffle(w)); };
  $("goList").onclick = () => { $("search").value = ""; renderList(); show("list"); };
  $("goSettings").onclick = () => show("settings");

  applyOpts();
  history.replaceState({ v: "home" }, "", "#home");
  show("home", false);

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
