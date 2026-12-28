const C = window.CONFIG, remote = !!(C.SUPABASE_URL && C.SUPABASE_KEY);
const CATS = ["Game Dev","Web Apps","Systems & UI","Hardware/Coursework"];
const FIELDS = {
  bio:["name","role","location","summary","github","email"],
  projects:["title","category","role","description","tags","link"],
  skills:["group","items"],
  timeline:["period","title","place","details"]
};
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
let data, key = null, filter = "All", loadFailed = false, io = null;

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
}

const controls = (s, i) => key === null ? "" : `<div class="row controls">${
  [["edit","Edit"],["up","Move up"],["down","Move down"],["del","Delete"]]
  .map(([a, l]) => `<button data-act="${a}" data-s="${s}" data-i="${i}">${l}</button>`).join("")}</div>`;
const add = (s, label) => key === null ? "" : `<button class="add" data-act="add" data-s="${s}">+ Add ${label}</button>`;
const link = u => /^https?:\/\//i.test(u) ? `<a class="btn" href="${esc(u)}" target="_blank" rel="noopener">Open project</a>` : "";
const chips = v => String(v ?? "").split(/,\s*/).filter(Boolean).map(x => `<span class="chip">${esc(x)}</span>`).join("");

function reveals() {
  if (io) io.disconnect();
  const els = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) { els.forEach(e => e.classList.add("in")); return; }
  io = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      const sibs = [...(el.parentElement?.children ?? [])].filter(n => n.classList.contains("reveal"));
      el.style.transitionDelay = `${Math.min(Math.max(sibs.indexOf(el), 0), 6) * 70}ms`;
      el.classList.add("in");
      obs.unobserve(el);
      setTimeout(() => { el.style.transitionDelay = ""; }, 1000);
    });
  }, { rootMargin: "0px 0px -6% 0px", threshold: 0.08 });
  els.forEach(e => io.observe(e));
}

function render() {
  const b = data.bio;

  const cards = data.projects.map((p, i) => `<article class="card reveal${filter !== "All" && p.category !== filter ? " off" : ""}">
      <div class="card-head"><span class="kicker">${esc(p.category)}</span><span class="meta">${esc(p.role)}</span></div>
      <h3>${esc(p.title)}</h3>
      <p>${esc(p.description)}</p>
      <div class="chips">${chips(p.tags)}</div>
      <div class="card-foot">${link(p.link)}${controls("projects", i)}</div>
    </article>`).join("");

  const skillCards = data.skills.map((k, i) => `<article class="skill reveal">
      <h3>${esc(k.group)}</h3>
      <div class="chips">${chips(k.items)}</div>
      ${controls("skills", i)}
    </article>`).join("");

  const milestones = data.timeline.map((t, i) => `<article class="milestone reveal">
      <div class="period">${esc(t.period)}</div>
      <div class="milestone-body">
        <h3>${esc(t.title)}</h3>
        <div class="meta">${esc(t.place)}</div>
        <p>${esc(t.details)}</p>
        ${controls("timeline", i)}
      </div>
    </article>`).join("");

  $("#app").innerHTML = `
  <section id="top" class="hero">
    <h1>${esc(b.name)}</h1>
    <h3>${esc(b.role)}, ${esc(b.location)}</h3>
    <p>${esc(b.summary)}</p>
    <div class="row">${key === null ? "" : '<button class="btn primary" data-act="edit" data-s="bio">Edit bio and contacts</button>'}</div>
  </section>
  <section id="projects">
    <h2>Projects</h2>
    <div class="row filters">${["All", ...CATS].map(c => `<button data-act="filter" data-c="${c}" aria-pressed="${c === filter}">${c}</button>`).join("")}</div>
    <div class="grid">${cards}</div>
    ${data.projects.some(p => filter === "All" || p.category === filter) ? "" : '<p class="empty">No projects in this category yet. Choose All to see the rest.</p>'}
    ${add("projects", "project")}
  </section>
  <section id="skills">
    <h2>Skills</h2>
    <div class="grid skills">${skillCards}</div>
    ${add("skills", "skill group")}
  </section>
  <section id="timeline">
    <h2>Education and milestones</h2>
    <div class="timeline">${milestones}</div>
    ${add("timeline", "milestone")}
  </section>
  <section id="contact">
    <h2>Contact</h2>
    <div class="contact">
      <a class="contact-link reveal" href="https://github.com/${encodeURIComponent(b.github)}" target="_blank" rel="noopener"><span>GitHub</span><b>github.com/${esc(b.github)}</b></a>
      <a class="contact-link reveal" href="mailto:${esc(b.email)}"><span>Email</span><b>${esc(b.email)}</b></a>
    </div>
  </section>`;

  $("#bar").hidden = key === null;
  $("#mode").textContent = remote ? "Editing live data" : "Editing this browser only";
  reveals();
}

function ask(title, fields, values, onOk, okLabel = "Save") {
  const d = $("#dlg"), f = d.querySelector("form");
  d.querySelector("h3").textContent = title;
  d.querySelector(".primary").textContent = okLabel;
  $("#err").textContent = "";
  $("#fields").innerHTML = fields.map(n => {
    const v = esc(values[n]), a = `name="${n}"`;
    const input = ["summary","description","details"].includes(n)
      ? `<textarea ${a} rows="4">${v}</textarea>`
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
  }, "Unlock editor");
}

document.addEventListener("click", async e => {
  const t = e.target.closest("[data-act]");
  if (!t || !data) return;
  const { act, s, c } = t.dataset, i = Number(t.dataset.i);
  const next = structuredClone(data), list = next[s];
  try {
    if (act === "unlock") unlock();
    else if (act === "lock") { key = null; render(); }
    else if (act === "filter") { filter = c; render(); }
    else if (act === "export") {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      a.download = "data.json"; a.click(); URL.revokeObjectURL(a.href);
    }
    else if (key === null) return;
    else if (act === "add" || act === "edit") {
      const isNew = act === "add";
      const old = s === "bio" ? data.bio : isNew ? {} : data[s][i];
      ask(`${isNew ? "Add" : "Edit"} ${s}`, FIELDS[s], old, async v => {
        if (s === "bio") next.bio = v; else if (isNew) list.push(v); else list[i] = v;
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
