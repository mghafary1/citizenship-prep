(() => {
  "use strict";

  // ================= data =================
  const SECTIONS = [], Q = [];
  for (const line of window.CIVICS_RAW.split("\n")) {
    if (!line.trim()) continue;
    if (line.startsWith("## ")) { const [en, fa] = line.slice(3).split(" | "); SECTIONS.push({ en, fa, ids: [] }); continue; }
    if (line.startsWith("- ")) { const [en, fa] = line.slice(2).split(" ~ "); Q[Q.length - 1].a.push({ en, fa }); continue; }
    const [n, star, en, fa] = line.split("|");
    const q = { n: +n, star: star === "*", en, fa, a: [], sec: SECTIONS.length - 1 };
    Q.push(q); SECTIONS[SECTIONS.length - 1].ids.push(q.n);
  }
  const byN = n => Q[n - 1];
  const LOCAL = window.LOCAL;
  const ICONS = ["🏛️", "⚖️", "🗽", "🪶", "⚔️", "🌎", "🇺🇸", "🎆"];

  // ================= storage =================
  const KEY = "civics2025.v1";
  let S; try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { S = {}; }
  S.p = S.p || {};
  S.opt = Object.assign({ fa: true, speak: false, only6520: false, sound: true, haptic: true }, S.opt || {});
  S.mocks = S.mocks || [];
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  const P = n => (S.p[n] = S.p[n] || { box: 0, seen: 0, miss: 0, last: 0 });
  const pool = () => S.opt.only6520 ? Q.filter(q => q.star) : Q;
  const mastered = n => !!S.p[n] && S.p[n].box >= 3;
  const weak = n => { const p = S.p[n]; return !!p && p.seen > 0 && p.box === 0 && p.miss > 0; };
  function mark(n, ok) {
    const p = P(n); p.seen++; p.last = Date.now();
    if (ok) p.box = Math.min(4, p.box + 1); else { p.box = 0; p.miss++; }
    save();
  }

  // ================= helpers =================
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const today = () => new Date().toISOString().slice(0, 10);
  function localFor(n) {
    const list = LOCAL && LOCAL.answers[n]; if (!list) return null;
    const d = today(); return list.filter(x => (!x.from || d >= x.from) && (!x.until || d < x.until));
  }

  // ================= sound + haptics =================
  let actx = null;
  function ac() {
    if (!actx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; actx = new C(); }
    if (actx.state === "suspended") actx.resume();
    return actx;
  }
  function tone(freq, start, dur, type = "sine", vol = .18, slideTo) {
    const c = ac(); if (!c) return;
    const t = c.currentTime + start, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + .05);
  }
  const SFX = {
    flip() { tone(520, 0, .09, "triangle", .06, 780); },
    good() { tone(880, 0, .14, "sine", .16); tone(1318.5, .08, .22, "sine", .14); },
    bad() { tone(196, 0, .22, "triangle", .16, 130); tone(185, .02, .2, "sawtooth", .03, 120); },
    tap() { tone(1200, 0, .04, "sine", .05); },
    win() { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, i * .09, .35, "sine", .14)); tone(1567.98, .5, .6, "triangle", .08); },
    lose() { [392, 349.23, 293.66].forEach((f, i) => tone(f, i * .14, .3, "triangle", .12)); }
  };
  const sfx = k => { if (S.opt.sound) try { SFX[k](); } catch (e) {} };
  const buzz = p => { if (S.opt.haptic && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} };

  // ================= confetti =================
  const cv = $("confetti"), cx = cv.getContext("2d");
  let parts = [], raf = 0;
  function sizeCv() { cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio; }
  addEventListener("resize", sizeCv); sizeCv();
  function confetti(n = 140, y = .35) {
    const cols = ["#e8c37a", "#fff3d6", "#c99a45", "#6aa8ff", "#ff5d73", "#ffffff", "#3ddc97"];
    const W = cv.width, H = cv.height, d = devicePixelRatio;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = (4 + Math.random() * 9) * d;
      parts.push({ x: W / 2, y: H * y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 6 * d, r: (3 + Math.random() * 5) * d,
        c: cols[i % cols.length], rot: Math.random() * 6, vr: (Math.random() - .5) * .3, life: 1, shape: Math.random() < .5 });
    }
    if (!raf) loop();
  }
  function loop() {
    cx.clearRect(0, 0, cv.width, cv.height);
    const d = devicePixelRatio;
    parts = parts.filter(p => p.life > 0 && p.y < cv.height + 40);
    for (const p of parts) {
      p.vy += .25 * d; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= .006;
      cx.save(); cx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.5)); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.fillStyle = p.c;
      if (p.shape) cx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); else { cx.beginPath(); cx.arc(0, 0, p.r * .7, 0, 7); cx.fill(); }
      cx.restore();
    }
    raf = parts.length ? requestAnimationFrame(loop) : 0;
    if (!raf) cx.clearRect(0, 0, cv.width, cv.height);
  }
  const ROASTS = ["وات د فک داداش 😂", "خیلی اینبر اونبر میری 🙄"];
  let lastRoast = -1;
  function roast() {
    let i; do { i = Math.floor(Math.random() * ROASTS.length); } while (ROASTS.length > 1 && i === lastRoast);
    lastRoast = i;
    document.querySelectorAll(".roast").forEach(e => e.remove());
    const el = document.createElement("div"); el.className = "roast"; el.textContent = ROASTS[i];
    document.body.appendChild(el); setTimeout(() => el.remove(), 1700);
  }
  function floatText(t, color) {
    const el = document.createElement("div"); el.className = "float"; el.textContent = t; el.style.color = color;
    el.style.textShadow = `0 0 18px ${color}`; document.body.appendChild(el); setTimeout(() => el.remove(), 1000);
  }

  // ================= speech =================
  let voice = null;
  function pickVoice() {
    if (!("speechSynthesis" in window)) return;
    const vs = speechSynthesis.getVoices().filter(v => /^en[-_]US/i.test(v.lang));
    voice = vs.find(v => /Samantha|Google US English|Aria|Jenny|Allison|Ava/i.test(v.name)) || vs[0] || null;
  }
  if ("speechSynthesis" in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function speak(text) {
    if (!("speechSynthesis" in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.lang = "en-US"; u.rate = .9; if (voice) u.voice = voice;
    speechSynthesis.speak(u);
  }
  function spokenAnswer(q) {
    const loc = localFor(q.n);
    if (loc && loc.length) return loc.map(x => x.en).join(", or ");
    return q.a.slice(0, 3).map(a => a.en.replace(/\[.*?\]/g, "").replace(/[()]/g, "")).join(". Or: ");
  }

  // ================= card builder =================
  function answersHTML(q) {
    let h = "", i = 0;
    const loc = localFor(q.n);
    if (loc && loc.length) {
      h += `<div class="local ans" style="animation-delay:0s"><div class="lbl">★ Your answer · ${esc(LOCAL.place)}</div>` +
        loc.map(x => `<div class="en">${esc(x.en)}</div><div class="fa">${esc(x.da)}</div>${x.note ? `<div class="note">${esc(x.note)}</div>` : ""}`).join("") +
        `</div><div class="mini">Official USCIS wording:</div>`;
      i = 1;
    } else if (q.a.length > 3) h += `<div class="mini">Any one of these is correct (unless it asks for more):</div>`;
    h += q.a.map(a => `<div class="ans" style="animation-delay:${(.12 + .05 * i++).toFixed(2)}s"><div class="en">${esc(a.en)}</div><div class="fa">${esc(a.fa || "")}</div></div>`).join("");
    if (q.n === 117) h += `<div class="mini">Full list of tribes: bia.gov</div>`;
    return h;
  }

  // Creates a draggable, flippable card in `stage`. Returns controller.
  function makeCard(stage, q, label, onDecide) {
    stage.innerHTML = "";
    const holder = document.createElement("div");
    holder.style.cssText = "position:absolute;inset:0;transition:transform .35s cubic-bezier(.2,.8,.2,1)";
    const secName = (SECTIONS[q.sec].en.split(": ")[1] || SECTIONS[q.sec].en);
    holder.innerHTML = `
      <div class="stamp ok">GOT IT</div><div class="stamp no">AGAIN</div>
      <div class="flip">
        <div class="face front">
          <div style="display:flex;gap:8px;flex-wrap:wrap;position:relative;z-index:1;padding-right:48px">
            <span class="badge">${esc(label)}</span>${q.star ? '<span class="badge gold">★ 65/20</span>' : ""}
          </div>
          <button class="icon-btn speak" data-speak="q">🔊</button>
          <div class="qwrap">
            <div style="font-size:13px;color:var(--gold);letter-spacing:1.2px;text-transform:uppercase;margin-bottom:10px">${ICONS[q.sec] || "★"} ${esc(secName)}</div>
            <div class="qtext">${esc(q.en)}</div>
            <div class="fa qfa">${esc(q.fa)}</div>
          </div>
          <div class="taphint">Tap to flip ↻</div>
        </div>
        <div class="face back">
          <div style="display:flex;gap:8px;padding-right:48px"><span class="badge gold">Answer · جواب</span></div>
          <button class="icon-btn speak" data-speak="a">🔊</button>
          <div class="qsmall">${q.n}. ${esc(q.en)}</div>
          <div class="alist"></div>
        </div>
      </div>`;
    stage.appendChild(holder);
    const flip = holder.querySelector(".flip"), alist = holder.querySelector(".alist");
    const okS = holder.querySelector(".stamp.ok"), noS = holder.querySelector(".stamp.no");
    let flipped = false, decided = false;

    function doFlip(force) {
      if (decided) return;
      if (flipped && !force) return;
      flipped = true; flip.classList.add("flipped"); sfx("flip"); buzz(8);
      alist.innerHTML = answersHTML(q);
      if (S.opt.speak) setTimeout(() => speak(spokenAnswer(q)), 350);
      ctl.onFlip && ctl.onFlip();
    }
    function decide(ok) {
      if (decided) return;
      if (!flipped) { doFlip(); return; }
      decided = true;
      const dir = ok ? 1 : -1;
      (ok ? okS : noS).style.opacity = 1;
      holder.style.transition = "transform .45s cubic-bezier(.4,.1,.6,1), opacity .45s";
      holder.style.transform = `translateX(${dir * 140}%) rotate(${dir * 22}deg)`;
      holder.style.opacity = 0;
      setTimeout(() => onDecide(ok), 260);
    }

    holder.querySelectorAll("[data-speak]").forEach(b => b.addEventListener("click", e => {
      e.stopPropagation(); sfx("tap");
      speak(b.dataset.speak === "q" ? q.en : spokenAnswer(q));
    }));

    // pointer: tap to flip, drag to decide
    let sx = 0, sy = 0, dx = 0, dragging = false, moved = false, id = null;
    holder.addEventListener("pointerdown", e => {
      if (decided || e.target.closest("button")) return;
      sx = e.clientX; sy = e.clientY; dx = 0; dragging = true; moved = false; id = e.pointerId;
      holder.style.transition = "none";
    });
    holder.addEventListener("pointermove", e => {
      if (!dragging || e.pointerId !== id) return;
      dx = e.clientX - sx; const dy = e.clientY - sy;
      if (!moved && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) { moved = true; try { holder.setPointerCapture(id); } catch (er) {} }
      if (!moved) return;
      if (!flipped) dx *= .35; // resist before flipping
      holder.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
      const k = Math.min(1, Math.abs(dx) / 110);
      okS.style.opacity = dx > 0 && flipped ? k : 0; noS.style.opacity = dx < 0 && flipped ? k : 0;
    });
    const end = e => {
      if (!dragging || (e && e.pointerId !== id)) return;
      dragging = false;
      holder.style.transition = "transform .35s cubic-bezier(.2,.8,.2,1)";
      if (!moved) { doFlip(); return; }
      if (flipped && Math.abs(dx) > 100) { decide(dx > 0); return; }
      holder.style.transform = ""; okS.style.opacity = 0; noS.style.opacity = 0;
    };
    holder.addEventListener("pointerup", end);
    holder.addEventListener("pointercancel", end);

    // entrance
    holder.animate([{ transform: "translateY(30px) scale(.94)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 420, easing: "cubic-bezier(.2,.9,.25,1.1)" });
    if (S.opt.speak) setTimeout(() => speak(q.en), 250);

    const ctl = { flip: () => doFlip(), decide, get flipped() { return flipped; } };
    return ctl;
  }

  // ================= navigation =================
  const VIEWS = ["home", "picker", "study", "mock", "mockResult", "list", "settings"];
  const TITLES = { picker: "Flashcards", study: "Flashcards", mock: "Mock interview", mockResult: "Results", list: "All questions", settings: "Settings" };
  let current = "home";
  function show(v, push = true) {
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    VIEWS.forEach(x => $(x).classList.toggle("hidden", x !== v));
    $("title").innerHTML = v === "home" ? '<span class="g">Citizenship</span> Prep' : `<span class="g">${TITLES[v]}</span>`;
    $("backBtn").classList.toggle("hidden", v === "home");
    current = v;
    if (push) history.pushState({ v }, "", "#" + v);
    scrollTo(0, 0);
    if (v === "home") renderHome();
  }
  addEventListener("popstate", e => {
    const v = (e.state && e.state.v) || "home";
    if (current === "mock" && mock && !mock.done && !confirm("Leave the mock interview?")) { history.pushState({ v: current }, "", "#" + current); return; }
    show(v === "study" || v === "mock" ? "home" : v, false);
  });
  $("backBtn").onclick = () => { sfx("tap"); history.back(); };

  // ================= home =================
  function countUp(el, to, suffix = "") {
    const from = +el.dataset.v || 0; el.dataset.v = to;
    const t0 = performance.now(), dur = 900;
    const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(from + (to - from) * e) + suffix; if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function renderHome() {
    const ids = pool().map(q => q.n), m = ids.filter(mastered).length;
    countUp($("masteredN"), m);
    $("ofN").textContent = " / " + ids.length;
    requestAnimationFrame(() => $("ringFg").setAttribute("stroke-dashoffset", String(314.16 * (1 - m / ids.length))));
    countUp($("ringTxt"), Math.round(100 * m / ids.length), "%");
    countUp($("sSeen"), ids.filter(n => S.p[n] && S.p[n].seen).length);
    const w = ids.filter(weak).length; countUp($("sWeak"), w);
    const tot = S.opt.only6520 ? 10 : 20, need = S.opt.only6520 ? 6 : 12;
    const best = S.mocks.filter(x => x.total === tot).reduce((b, x) => Math.max(b, x.right), -1);
    $("sBest").textContent = best < 0 ? "–" : best + "/" + need;
    $("goWeak").disabled = !w;
    $("weakSub").textContent = w ? `${w} to review · سوال‌هایی که اشتباه کردید` : "Nothing yet — misses show up here";
    $("mockSub").textContent = `${tot} questions · pass with ${need} · مصاحبهٔ آزمایشی`;
    const h = new Date().getHours();
    $("hello").textContent = (h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening") + " · your journey to citizenship";
  }

  // ================= flashcards =================
  function smartDeck(ids, size = 15) {
    const missed = ids.filter(weak), unseen = ids.filter(n => !S.p[n] || !S.p[n].seen);
    const rest = ids.filter(n => !missed.includes(n) && !unseen.includes(n)).sort((a, b) => (P(a).box - P(b).box) || (P(a).last - P(b).last));
    const out = shuffle(missed).slice(0, 6);
    unseen.slice(0, 8).forEach(n => { if (out.length < size) out.push(n); });
    for (const n of rest) { if (out.length >= size) break; out.push(n); }
    for (const n of unseen) { if (out.length >= size) break; if (!out.includes(n)) out.push(n); }
    return shuffle(out);
  }
  function renderPicker() {
    const ids = pool().map(q => q.n);
    const decks = [
      { ic: "✨", cls: "hero-tile shine", label: "Smart review", sub: "New + missed + due again · پیشنهادی", make: () => smartDeck(ids) },
      ...SECTIONS.map((s, i) => {
        const sids = s.ids.filter(n => ids.includes(n));
        return { ic: ICONS[i], label: s.en.split(": ")[1] || s.en, sub: s.fa.split(": ")[1] || s.fa, make: () => sids.slice(), n: sids.length, done: sids.filter(mastered).length };
      }).filter(d => d.n),
      { ic: "🔀", label: "Everything, shuffled", sub: `${ids.length} cards`, make: () => shuffle(ids) }
    ];
    $("deckList").innerHTML = "";
    decks.forEach((d, i) => {
      const b = document.createElement("button");
      b.className = "tile deck " + (d.cls || "");
      b.style.animation = `in .45s ${i * .04}s both cubic-bezier(.2,.8,.2,1)`;
      const meter = d.n ? `<div class="meter"><i style="width:${100 * d.done / d.n}%"></i></div>` : "";
      b.innerHTML = `<span class="ic ${d.cls ? "" : "plain"}">${d.ic}</span><span style="flex:1">${esc(d.label)}${d.n ? ` <span style="color:var(--muted);font-weight:500;font-size:14px">${d.done}/${d.n}</span>` : ""}<small>${esc(d.sub)}</small>${meter}</span><span class="chev">›</span>`;
      b.onclick = () => { sfx("tap"); startStudy(d.make()); };
      $("deckList").appendChild(b);
    });
  }

  let st = null, card = null;
  function startStudy(deck) {
    if (!deck.length) return;
    st = { deck, i: 0, total: deck.length, done: 0, streak: 0, best: 0, right: 0 };
    show("study"); renderCard();
  }
  function renderCard() {
    const q = byN(st.deck[st.i]);
    $("stCount").textContent = `${st.done + 1} / ${st.total}`;
    $("stBar").style.width = (100 * st.done / st.total) + "%";
    $("stStreak").textContent = "🔥 " + st.streak;
    $("stFlip").textContent = "Flip · ببینید";
    card = makeCard($("stStage"), q, "Question " + q.n, ok => nextCard(ok));
    card.onFlip = () => { $("stFlip").textContent = "Flip back"; };
  }
  $("stFlip").onclick = () => {
    if (!card) return;
    if (!card.flipped) card.flip();
    else { const f = $("stStage").querySelector(".flip"); f.classList.toggle("flipped"); sfx("flip"); }
  };
  $("stGot").onclick = () => card && card.decide(true);
  $("stAgain").onclick = () => card && card.decide(false);
  function nextCard(ok) {
    const n = st.deck[st.i];
    mark(n, ok);
    if (ok) {
      st.done++; st.i++; st.streak++; st.right++; st.best = Math.max(st.best, st.streak);
      sfx("good"); buzz(15); floatText(st.streak >= 3 ? `🔥 ${st.streak}` : "+1", "#3ddc97");
      if (st.streak > 0 && st.streak % 5 === 0) confetti(70, .3);
    } else {
      st.streak = 0; sfx("bad"); buzz([30, 40, 30]); roast();
      st.deck.splice(st.i, 1); st.deck.splice(Math.min(st.deck.length, st.i + 3), 0, n);
    }
    if (st.i >= st.deck.length) return finishStudy();
    renderCard();
  }
  function finishStudy() {
    $("stBar").style.width = "100%";
    sfx("win"); buzz([20, 40, 20, 40, 60]); confetti(180);
    const learned = pool().filter(q => mastered(q.n)).length;
    $("stStage").innerHTML = `<div class="face" style="position:absolute;inset:0;align-items:center;justify-content:center;text-align:center">
      <div class="medal" style="width:110px;height:110px;font-size:52px">🏆</div>
      <div style="margin-top:14px;font-size:26px">😎 <span class="finish-msg" style="margin:0">اخلاقته جور کو اول</span></div><h3 style="font-size:22px;margin:4px 0 4px">Deck complete!</h3>
      <p style="color:var(--muted)">Best streak 🔥 ${st.best}<br>Learned overall: <b style="color:var(--gold)">${learned} / ${pool().length}</b></p>
      <button class="btn goldbtn" id="doneBtn" style="max-width:260px">Continue</button></div>`;
    card = null;
    $("doneBtn").onclick = () => { sfx("tap"); history.back(); };
  }

  // ================= mock =================
  let mock = null, mcard = null;
  function startMock() {
    const six = S.opt.only6520, total = six ? 10 : 20, pass = six ? 6 : 12, fail = total - pass + 1;
    mock = { qs: shuffle(pool().map(q => q.n)).slice(0, total), i: 0, right: 0, wrong: 0, missed: [], res: [], total, pass, fail, done: false };
    show("mock"); renderMock();
  }
  function renderMock() {
    const q = byN(mock.qs[mock.i]);
    $("mQ").textContent = mock.i + 1;
    $("mR").textContent = mock.right; $("mRl").textContent = "correct / " + mock.pass;
    $("mW").textContent = mock.wrong; $("mWl").textContent = "wrong / " + mock.fail;
    $("mDots").innerHTML = mock.qs.map((_, i) => `<i class="${i < mock.res.length ? (mock.res[i] ? "g" : "r") : i === mock.i ? "cur" : ""}"></i>`).join("");
    $("mFlip").textContent = "Show answer";
    mcard = makeCard($("mStage"), q, `Officer asks · ${mock.i + 1} of ${mock.total}`, ok => answerMock(ok));
    mcard.onFlip = () => { $("mFlip").textContent = "Flip back"; };
  }
  $("mFlip").onclick = () => {
    if (!mcard) return;
    if (!mcard.flipped) mcard.flip(); else { $("mStage").querySelector(".flip").classList.toggle("flipped"); sfx("flip"); }
  };
  $("mRight").onclick = () => mcard && mcard.decide(true);
  $("mWrong").onclick = () => mcard && mcard.decide(false);
  function pop(el) { el.classList.add("pop"); setTimeout(() => el.classList.remove("pop"), 250); }
  function answerMock(ok) {
    const n = mock.qs[mock.i]; mark(n, ok); mock.res.push(ok);
    if (ok) { mock.right++; sfx("good"); buzz(15); pop($("mR")); }
    else { mock.wrong++; mock.missed.push(n); sfx("bad"); buzz([30, 40, 30]); roast(); pop($("mW")); }
    $("mR").textContent = mock.right; $("mW").textContent = mock.wrong;
    mock.i++;
    if (mock.right >= mock.pass || mock.wrong >= mock.fail || mock.i >= mock.qs.length) return setTimeout(endMock, 250);
    renderMock();
  }
  function endMock() {
    mock.done = true; mcard = null;
    const passed = mock.right >= mock.pass;
    S.mocks.push({ date: Date.now(), right: mock.right, wrong: mock.wrong, passed, total: mock.total }); save();
    $("rMedal").className = "medal" + (passed ? "" : " fail");
    $("rMedal").textContent = passed ? "🇺🇸" : "💪";
    $("rTitle").textContent = passed ? "You passed!" : "Almost there";
    $("rTitleFa").textContent = passed ? "قبول شدید! مبارک باشد" : "نزدیک هستید — ادامه بدهید";
    $("rText").innerHTML = `<b style="color:var(--good)">${mock.right} correct</b> · <b style="color:var(--bad)">${mock.wrong} wrong</b> · ${mock.i} questions<br>` +
      (passed ? "The officer would stop here. 🎉" : `The officer stops after ${mock.fail} wrong. Review the ones below.`);
    $("rMissH").classList.toggle("hidden", !mock.missed.length);
    $("rMiss").innerHTML = mock.missed.map(n => itemHTML(byN(n))).join("");
    show("mockResult"); history.replaceState({ v: "mockResult" }, "", "#mockResult");
    if (passed) { sfx("win"); buzz([20, 40, 20, 40, 80]); confetti(220, .3); setTimeout(() => confetti(120, .2), 500); }
    else { sfx("lose"); buzz([60, 60, 60]); }
  }
  $("rAgain").onclick = () => { sfx("tap"); startMock(); };
  $("rHome").onclick = () => { sfx("tap"); show("home"); };

  // ================= list =================
  function itemHTML(q) {
    const p = S.p[q.n];
    const cls = !p || !p.seen ? "" : p.box >= 3 ? "l3" : p.box === 2 ? "l2" : p.box === 1 ? "l1" : "miss";
    const loc = localFor(q.n);
    const ans = loc && loc.length ? "★ " + loc.map(x => x.en).join(" / ") : q.a.map(a => a.en).join(" · ");
    return `<div class="item glass"><div class="q"><span class="dot ${cls}"></span><span class="num">${q.n}</span>${esc(q.en)}${q.star ? ' <span style="color:var(--gold)">★</span>' : ""}</div>` +
      `<div class="fa">${esc(q.fa)}</div><div class="a">${esc(ans)}</div></div>`;
  }
  function renderList() {
    const term = $("search").value.trim().toLowerCase();
    const items = pool().filter(q => !term || (q.n + " " + q.en + " " + q.fa + " " + q.a.map(a => a.en + " " + a.fa).join(" ")).toLowerCase().includes(term));
    let html = "", last = -1;
    for (const q of items) { if (q.sec !== last) { html += `<h2>${ICONS[q.sec]} ${esc(SECTIONS[q.sec].en)}</h2>`; last = q.sec; } html += itemHTML(q); }
    $("listItems").innerHTML = html || `<p style="color:var(--muted)">No matches.</p>`;
  }
  $("search").addEventListener("input", renderList);

  // ================= settings =================
  function applyOpts() {
    document.body.classList.toggle("nofa", !S.opt.fa);
    $("optFa").checked = S.opt.fa; $("opt6520").checked = S.opt.only6520;
    $("optSound").checked = S.opt.sound; $("optHaptic").checked = S.opt.haptic; $("optSpeak").checked = S.opt.speak;
    $("speakToggle").textContent = S.opt.speak ? "🔊" : "🔈";
    $("soundToggle").textContent = S.opt.sound ? "🔔" : "🔕";
  }
  const bind = (id, key, after) => $(id).onchange = e => { S.opt[key] = e.target.checked; save(); applyOpts(); after && after(); };
  bind("optFa", "fa"); bind("opt6520", "only6520"); bind("optHaptic", "haptic", () => buzz(20));
  bind("optSound", "sound", () => sfx("good")); bind("optSpeak", "speak");
  $("speakToggle").onclick = () => { S.opt.speak = !S.opt.speak; save(); applyOpts(); if (S.opt.speak) speak("Read aloud is on."); };
  $("soundToggle").onclick = () => { S.opt.sound = !S.opt.sound; save(); applyOpts(); sfx("good"); };
  $("resetBtn").onclick = () => { if (confirm("Erase all progress? This cannot be undone.")) { S.p = {}; S.mocks = []; save(); show("home"); } };
  $("placeTxt").textContent = LOCAL.place;
  $("checkedTxt").textContent = new Date(LOCAL.checked + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

  // ================= wire =================
  $("goStudy").onclick = () => { sfx("tap"); renderPicker(); show("picker"); };
  $("goMock").onclick = () => { sfx("tap"); startMock(); };
  $("goWeak").onclick = () => { const w = pool().map(q => q.n).filter(weak); if (w.length) { sfx("tap"); startStudy(shuffle(w)); } };
  $("goList").onclick = () => { sfx("tap"); $("search").value = ""; renderList(); show("list"); };
  $("goSettings").onclick = () => { sfx("tap"); show("settings"); };

  applyOpts();
  history.replaceState({ v: "home" }, "", "#home");
  show("home", false);

  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
})();
