const $ = id => document.getElementById(id);
const PRI = { high: "Yüksek", medium: "Orta", low: "Düşük" };
let editing = null;

function el(tag, props = {}, ...kids) { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; }
const btn = (text, label, fn) => el("button", { type: "button", textContent: text, title: label, ariaLabel: label, onclick: fn });
function toast(msg) { $("toast").textContent = msg; $("toast").className = "show"; clearTimeout(toast.t); toast.t = setTimeout(() => $("toast").className = "", 3500); }
function go(id) {
  document.querySelectorAll("section").forEach(s => s.classList.toggle("on", s.id === id));
  document.querySelectorAll("nav button").forEach(b => b.classList.toggle("on", b.dataset.go === id));
}
const find = (list, q) => { const f = Commands.fold(q); return list.filter(x => Commands.fold(x.title + " " + (x.body || "")).includes(f)); };

function editNote(n) {
  editing = n.id; $("noteTitle").value = n.title; $("noteBody").value = n.body || ""; go("memory"); $("noteBody").focus();
}
function clearForm() { editing = null; $("noteForm").reset(); }

function render() {
  const d = Memory.data, q = $("noteSearch").value;
  const notes = (q ? find(d.notes, q) : d.notes).slice().reverse();
  $("noteList").replaceChildren(...notes.map(n => el("li", { className: "item" },
    el("div", {}, n.title, el("small", { textContent: n.body || "" })),
    btn("✎", "Düzenle", () => editNote(n)),
    btn("✕", "Sil", () => confirm(`"${n.title}" silinsin mi?`) && Memory.deleteMemory("notes", n.id)))));
  if (!notes.length) $("noteList").append(el("li", { textContent: q ? "Eşleşen not yok." : "Henüz not yok. “Jarvis, not al …” de." }));
  $("researchList").replaceChildren(...d.research.map(r => el("li", { className: "item" }, el("div", { textContent: r.title }),
    btn("✕", "Sil", () => Memory.deleteMemory("research", r.id)))));
  const order = { high: 0, medium: 1, low: 2 };
  const tasks = d.tasks.slice().sort((a, b) => a.done - b.done || order[a.priority] - order[b.priority]);
  $("taskList").replaceChildren(...tasks.map(t => {
    const sel = el("select", { ariaLabel: "Öncelik", onchange: e => Memory.editMemory("tasks", t.id, { priority: e.target.value }) },
      ...Object.entries(PRI).map(([value, textContent]) => el("option", { value, textContent })));
    sel.value = t.priority; sel.style.width = "auto";
    return el("li", { className: `item ${t.priority} ${t.done ? "done" : ""}` },
      btn(t.done ? "✔" : "○", "Tamamla", () => Memory.editMemory("tasks", t.id, { done: !t.done })),
      el("div", { textContent: t.title }), sel, btn("✕", "Sil", () => Memory.deleteMemory("tasks", t.id)));
  }));
  if (!tasks.length) $("taskList").append(el("li", { textContent: "Görev yok." }));
  $("history").replaceChildren(...d.conversations.slice(-30).reverse().map(c => el("li", { className: "item" },
    el("div", {}, c.command, el("small", { textContent: `${new Date(c.created).toLocaleString("tr-TR")} · ${c.reply}` })))));
  const open = d.tasks.filter(t => !t.done);
  $("nNotes").textContent = d.notes.length; $("nTasks").textContent = open.length;
  $("nHigh").textContent = open.filter(t => t.priority === "high").length;
  const s = d.settings;
  Object.assign(Voice.opt, { lang: s.lang || "tr-TR", rate: +s.rate || 1, voice: s.voice || "" });
  $("sLang").value = Voice.opt.lang; $("sRate").value = Voice.opt.rate;
  if (document.activeElement !== $("sName")) $("sName").value = s.name || "";
  $("hello").textContent = s.name ? `Hazırım, ${s.name}.` : "Sistem hazır.";
  voices();
}

function voices() {
  const list = window.speechSynthesis?.getVoices().filter(v => v.lang.startsWith(Voice.opt.lang.slice(0, 2))) || [];
  $("sVoice").replaceChildren(el("option", { value: "", textContent: "Varsayılan" }), ...list.map(v => el("option", { value: v.name, textContent: v.name })));
  $("sVoice").value = list.some(v => v.name === Voice.opt.voice) ? Voice.opt.voice : "";
}

/* Komutu çalıştır, söylenecek yanıtı döndür */
function run(text) {
  const c = Commands.parse(text), d = Memory.data;
  const one = (list, q, fn) => {
    const m = find(list, q);
    if (!m.length) return `"${q}" bulunamadı.`;
    const exact = m.filter(x => Commands.fold(x.title) === Commands.fold(q));
    const hit = exact.length === 1 ? exact : m;
    return hit.length > 1 ? `${hit.length} eşleşme var, daha net söyle.` : fn(hit[0]);
  };
  const read = items => items.slice(-5).reverse().map(x => x.title).join(". ");
  switch (c.intent) {
    case "addNote": Memory.addMemory("notes", { title: c.arg, body: "" }); return "Notunu kaydettim.";
    case "listNotes": $("noteSearch").value = ""; render(); go("memory"); return d.notes.length ? `${d.notes.length} notun var. ${read(d.notes)}` : "Henüz notun yok.";
    case "searchNotes": $("noteSearch").value = c.arg; render(); go("memory"); return `${find(d.notes, c.arg).length} not buldum.`;
    case "editNote": return one(d.notes, c.arg, n => { editNote(n); return "Notu düzenlemeye açtım."; });
    case "deleteNote": return one(d.notes, c.arg, n => { Memory.deleteMemory("notes", n.id); return `${n.title} notunu sildim.`; });
    case "addTask": Memory.addMemory("tasks", { title: c.arg, priority: c.priority, done: false }); return `Görevi ${PRI[c.priority].toLocaleLowerCase("tr")} öncelikle ekledim.`;
    case "listTasks": { go("tasks"); const o = d.tasks.filter(t => !t.done); return o.length ? `${o.length} açık görevin var. ${read(o)}` : "Açık görevin yok."; }
    case "completeTask": return one(d.tasks.filter(t => !t.done), c.arg, t => { Memory.editMemory("tasks", t.id, { done: true }); return `${t.title} tamamlandı.`; });
    case "deleteTask": return one(d.tasks, c.arg, t => { Memory.deleteMemory("tasks", t.id); return `${t.title} görevini sildim.`; });
    case "priority": return one(d.tasks, c.arg, t => { Memory.editMemory("tasks", t.id, { priority: c.priority }); return `Öncelik ${PRI[c.priority].toLocaleLowerCase("tr")} yapıldı.`; });
    case "addResearch": Memory.addMemory("research", { title: c.arg }); return "Araştırma konusunu kaydettim.";
    case "time": return "Saat " + new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
    case "date": return "Bugün " + new Date().toLocaleDateString("tr-TR", { dateStyle: "full" });
    case "stop": window.speechSynthesis?.cancel(); return "";
    case "help": go("settings"); return "Komut listesini açtım.";
    default: return "Bu komutu henüz bilmiyorum.";
  }
}
function execute(text) {
  const reply = run(text);
  Memory.addMemory("conversations", { command: text, reply });
  if (reply) { toast(reply); Voice.speak(reply); }
}

Memory.onChange = render;
Memory.onStatus = s => $("sync").textContent = "Drive: " + s;
Voice.hooks.command = execute;
Voice.hooks.heard = t => $("heard").textContent = t;
Voice.hooks.error = m => toast(m);
Voice.hooks.state = s => {
  document.body.classList.toggle("listening", s.listening);
  document.body.classList.toggle("awake", s.awake);
  document.body.classList.toggle("speaking", s.speaking);
  $("state").textContent = s.speaking ? "KONUŞUYOR" : s.awake ? "DİNLİYORUM" : s.listening ? "“JARVIS” BEKLİYOR" : "BEKLEMEDE";
  $("listen").textContent = s.continuous ? "Dinlemeyi durdur" : "Dinlemeyi başlat";
};

document.querySelectorAll("nav button").forEach(b => b.onclick = () => go(b.dataset.go));
$("listen").onclick = () => Voice.toggle();
// J: basılı tut ve konuş
const core = $("core");
core.title = "Basılı tut ve konuş";
Object.assign(core.style, { userSelect: "none", webkitUserSelect: "none", webkitTouchCallout: "none", touchAction: "none" });
core.oncontextmenu = e => e.preventDefault();
core.onpointerdown = e => { core.setPointerCapture(e.pointerId); Voice.pttDown(); };
core.onpointerup = core.onpointercancel = () => Voice.pttUp();
$("mute").onclick = () => { const m = Voice.mute(); $("mute").textContent = m ? "Sesi aç" : "Sesi kapat"; $("mute").classList.toggle("on", m); };
$("ptt").onpointerdown = e => { e.target.setPointerCapture(e.pointerId); Voice.pttDown(); };
$("ptt").onpointerup = $("ptt").onpointercancel = () => Voice.pttUp();
const typing = e => /INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName);
addEventListener("keydown", e => { if (e.code === "Space" && !e.repeat && !typing(e)) { e.preventDefault(); Voice.pttDown(); } });
addEventListener("keyup", e => { if (e.code === "Space") Voice.pttUp(); });
$("cmdForm").onsubmit = e => { e.preventDefault(); const v = $("cmd").value.trim(); if (v) execute(Commands.wake(v) || v); $("cmd").value = ""; };
$("noteForm").onsubmit = e => {
  e.preventDefault();
  const note = { title: $("noteTitle").value.trim(), body: $("noteBody").value };
  if (!note.title) return;
  if (!editing || !Memory.editMemory("notes", editing, note)) Memory.addMemory("notes", note);
  clearForm();
};
$("noteCancel").onclick = clearForm;
$("noteSearch").oninput = render;
$("taskForm").onsubmit = e => {
  e.preventDefault();
  const title = $("taskTitle").value.trim();
  if (title) Memory.addMemory("tasks", { title, priority: $("taskPri").value, done: false });
  $("taskTitle").value = "";
};
for (const [id, key] of [["sName", "name"], ["sLang", "lang"], ["sVoice", "voice"], ["sRate", "rate"]])
  $(id).onchange = e => Memory.setSetting(key, e.target.value);
if (window.speechSynthesis) speechSynthesis.onvoiceschanged = voices;

$("login").onclick = async () => {
  try {
    const me = await Memory.connect();
    $("login").textContent = "✓ " + (me.given_name || me.email);
    toast("Drive hafızası bağlandı.");
  } catch (e) { toast(e.message); $("sync").textContent = "Drive: bağlanamadı"; }
};
$("reload").onclick = async () => {
  if (!Memory.connected) return toast("Önce bağlan.");
  try { await Memory.saveMemory(); await Memory.loadMemory(); toast("Yenilendi."); } catch (e) { toast(e.message); }
};
$("logout").onclick = async () => { if (!Memory.connected) return; await Memory.disconnect(); $("login").textContent = "Google ile bağlan"; };
addEventListener("beforeunload", e => { if (Memory.pending || (!Memory.connected && (Memory.data.notes.length || Memory.data.tasks.length))) e.preventDefault(); });
setInterval(() => $("clock").textContent = new Date().toLocaleString("tr-TR", { dateStyle: "full", timeStyle: "medium" }), 1000);
render();
