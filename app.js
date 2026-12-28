const C = window.CONFIG, remote = !!(C.SUPABASE_URL && C.SUPABASE_KEY);
const CATS = ["Game Dev","Web Apps","Systems & UI","Hardware/Coursework"];
const FIELDS = {
  bio:["name","role","location","summary","github","email"],
  projects:["title","category","role","description","tags","link"],
  skills:["group","items"],
  timeline:["period","title","place","details"]
};
const MOODS = [
  "🍵 Whisking up code",
  "🎮 Building 2.5D worlds",
  "✨ Open for collabs",
  "🌿 Pastel matcha mode"
];
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const splitList = s => String(s ?? "").split(",").map(x => x.trim()).filter(Boolean);
let data, key = null, filter = "All", loadFailed = false, moodIdx = 0;

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove("show"), 2200);
}

async function api(path, body) {
  const r = await fetch(`${C.SUPABASE_URL}/rest/v1/${path}`, {
    method: body ? "POST" : "GET",
    headers: { apikey: C.SUPABASE_KEY, "Content-Type": "application/json" },
    body: body && JSON.stringify(body)
  });
  if (!r.ok) throw new Error(`Server returned ${r.status}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

async function load() {
  const seed = async () => (await fetch("data.json")).json();
  if (remote) {
    try {
      const rows = await api("portfolio?id=eq.1&select=data");
      return rows[0]?.data ?? seed();
    } catch { loadFailed = true; return seed(); }
  }
  try { const s = localStorage.getItem("portfolio"); if (s) return JSON.parse(s); } catch {}
  return seed();
}

async function save(next) {
  if (remote) {
    const ok = await api("rpc/save_portfolio", { p_key: key, p_data: next });
    if (ok !== true) throw new Error("Key rejected. Lock the editor and unlock again.");
  } else localStorage.setItem("portfolio", JSON.stringify(next));
  data = next;
  render();
  toast("Saved ✨");
}

const controls = (s, i) => key === null ? "" : `<div class="row">${
  [["edit","Edit"],["up","Move up"],["down","Move down"],["del","Delete"]]
  .map(([a,l]) => `<button data-act="${a}" data-s="${s}" data-i="${i}">${l}</button>`).join("")}</div>`;
const add = (s, label) => key === null ? "" : `<button class="btn-add" data-act="add" data-s="${s}">+ Add ${label}</button>`;
const link = u => /^https?:\/\//i.test(u) ? `<a class="card-link" href="${esc(u)}" target="_blank" rel="noopener">Open project →</a>` : "";

function render() {
  const b = data.bio;
  $("#app").innerHTML = `
  <section id="top" class="reveal in">
    <div>
      <button class="hero-badge" data-act="mood" type="button">${esc(MOODS[moodIdx])}</button>
      <h1>${esc(b.name)}</h1>
      <div class="hero-sub">${esc(b.role)} · ${esc(b.location)}</div>
      <p>${esc(b.summary)}</p>
      <div class="hero-cta">
        <a class="btn primary" href="#projects">Explore Projects</a>
        <button data-act="print" type="button">Print Resume</button>
        ${key === null ? "" : '<button data-act="edit" data-s="bio">Edit bio and contacts</button>'}
      </div>
    </div>
    <button class="matcha-card" data-act="mood" type="button" aria-label="Cycle status mood">
      <span class="matcha-cup" aria-hidden="true">🍵</span>
      <span class="matcha-label">Click me</span>
    </button>
  </section>

  <section id="projects" class="reveal">
    <h2>Projects</h2>
    <div class="row filters">${["All", ...CATS].map(c => `<button data-act="filter" data-c="${c}" aria-pressed="${c === filter}">${c}</button>`).join("")}</div>
    <div class="grid-cards">
      ${data.projects.map((p, i) => {
        const off = filter !== "All" && p.category !== filter;
        const tags = splitList(p.tags).map(t => `<span class="tag">${esc(t)}</span>`).join("");
        return `<article class="card ${off ? "off" : ""}">
          <span class="card-cat">${esc(p.category)}</span>
          <h3>${esc(p.title)}</h3>
          <div class="role">${esc(p.role)}</div>
          <p>${esc(p.description)}</p>
          ${tags ? `<div class="tags">${tags}</div>` : ""}
          ${link(p.link)}
          ${controls("projects", i)}
        </article>`;
      }).join("")}
    </div>
    ${data.projects.some(p => filter === "All" || p.category === filter) ? "" : "<p>No projects in this category yet. Choose All to see the rest.</p>"}
    ${add("projects", "project")}
  </section>

  <section id="skills" class="reveal">
    <h2>Skills</h2>
    <div class="skills-grid">
      ${data.skills.map((k, i) => {
        const chips = splitList(k.items).map(x => `<span class="chip">${esc(x)}</span>`).join("");
        return `<article class="skill-card">
          <h3>${esc(k.group)}</h3>
          <div class="chips">${chips}</div>
          ${controls("skills", i)}
        </article>`;
      }).join("")}
    </div>
    ${add("skills", "skill group")}
  </section>

  <section id="timeline" class="reveal">
    <h2>Education and milestones</h2>
    <div class="timeline">
      ${data.timeline.map((t, i) => `<article class="tl-item">
        <span class="tl-period">${esc(t.period)}</span>
        <h3>${esc(t.title)}</h3>
        <div class="meta">${esc(t.place)}</div>
        <p>${esc(t.details)}</p>
        ${controls("timeline", i)}
      </article>`).join("")}
    </div>
    ${add("timeline", "milestone")}
  </section>

  <section id="contact" class="reveal">
    <h2>Contact</h2>
    <div class="contact-box">
      <p>GitHub: <a href="https://github.com/${encodeURIComponent(b.github)}" target="_blank" rel="noopener">github.com/${esc(b.github)}</a><br>
      Email: <a href="mailto:${esc(b.email)}">${esc(b.email)}</a></p>
      <button data-act="copy" data-v="${esc(b.email)}" class="primary" type="button">Copy Email</button>
    </div>
  </section>`;

  $("#bar").hidden = key === null;
  $("#mode").textContent = remote ? "Editing live data" : "Editing this browser only";
  setupReveals();
}

function setupReveals() {
  const els = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) { els.forEach(e => e.classList.add("in")); return; }
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
  }, { threshold: 0.12 });
  els.forEach(e => io.observe(e));
}

document.addEventListener("pointermove", e => {
  const card = e.target.closest(".card");
  if (!card) return;
  const r = card.getBoundingClientRect();
  card.style.setProperty("--mx", `${e.clientX - r.left}px`);
  card.style.setProperty("--my", `${e.clientY - r.top}px`);
});

addEventListener("scroll", () => {
  const h = document.documentElement;
  const max = h.scrollHeight - h.clientHeight;
  $("#progress").style.width = max > 0 ? `${(h.scrollTop / max) * 100}%` : "0%";
}, { passive: true });

function ask(title, fields, values, onOk, okLabel = "Save") {
  const d = $("#dlg"), f = d.querySelector("form");
  d.querySelector("h3").textContent = title;
  d.querySelector(".primary").textContent = okLabel;
  $("#err").textContent = "";
  $("#fields").innerHTML = fields.map(n => {
    const v = esc(values[n]), a = `name="${n}"`;
    const input = ["summary","description","details"].includes(n) ? `<textarea ${a} rows="4">${v}</textarea>`
      : `<input ${a} value="${v}" ${n === "key" ? 'type="password" required' : ""} ${n === "category" ? 'list="cats" required' : ""}>`;
    return `<label>${n === "key" ? "Secret key" : n[0].toUpperCase() + n.slice(1)}${input}</label>`;
  }).join("") + `<datalist id="cats">${CATS.map(c => `<option value="${c}">`).join("")}</datalist>`;
  f.onsubmit = async e => {
    if (e.submitter?.value === "cancel") return;
    e.preventDefault();
    try { await onOk(Object.fromEntries(new FormData(f))); d.close(); }
    catch (x) { $("#err").textContent = x.message; }
  };
  d.showModal();
}

function unlock() {
  if (key !== null) return;
  if (loadFailed) return alert("Could not reach the database, so editing is off to protect your saved data. Check Supabase, then reload.");
  ask("Owner mode", ["key"], {}, async ({ key: k }) => {
    let ok;
    if (remote) ok = await api("rpc/check_key", { p_key: k }) === true;
    else {
      const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(k));
      ok = [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, "0")).join("") === C.LOCAL_KEY_HASH;
    }
    if (!ok) throw new Error("That key didn't match. Try again.");
    key = k; render();
    toast("Owner mode unlocked 🔓");
  }, "Unlock editor");
}

document.addEventListener("click", async e => {
  const t = e.target.closest("[data-act]");
  if (!t || !data) return;
  const { act, s, c, v } = t.dataset, i = Number(t.dataset.i);
  const next = structuredClone(data), list = next[s];
  try {
    if (act === "unlock") unlock();
    else if (act === "lock") { key = null; render(); toast("Editor locked 🔒"); }
    else if (act === "filter") { filter = c; render(); }
    else if (act === "print") window.print();
    else if (act === "mood") {
      moodIdx = (moodIdx + 1) % MOODS.length;
      const badge = document.querySelector(".hero-badge");
      if (badge) { badge.textContent = MOODS[moodIdx]; badge.classList.remove("pop"); void badge.offsetWidth; badge.classList.add("pop"); }
    }
    else if (act === "copy") {
      await navigator.clipboard.writeText(v);
      toast("Email copied to clipboard!");
    }
    else if (act === "export") {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      a.download = "data.json"; a.click(); URL.revokeObjectURL(a.href);
      toast("Exported data.json");
    }
    else if (key === null) return;
    else if (act === "add" || act === "edit") {
      const isNew = act === "add";
      const old = s === "bio" ? data.bio : isNew ? {} : data[s][i];
      ask(`${isNew ? "Add" : "Edit"} ${s}`, FIELDS[s], old, async vals => {
        if (s === "bio") next.bio = vals; else if (isNew) list.push(vals); else list[i] = vals;
        await save(next);
      });
    }
    else if (act === "del") {
      const name = list[i].title || list[i].group;
      if (confirm(`Delete "${name}"? This cannot be undone.`)) { list.splice(i, 1); await save(next); }
    }
    else {
      const j = i + (act === "up" ? -1 : 1);
      if (list[j]) { [list[i], list[j]] = [list[j], list[i]]; await save(next); }
    }
  } catch (x) { alert(`Not saved. ${x.message}`); }
});

addEventListener("keydown", e => {
  if (e.ctrlKey && e.shiftKey && e.code === "Digit1" && data) { e.preventDefault(); unlock(); }
});

load().then(d => { data = d; render(); if (new URLSearchParams(location.search).get("edit") === "true") unlock(); })
  .catch(() => $("#app").textContent = "Could not load data.json. Serve this folder from a web host, then reload.");
