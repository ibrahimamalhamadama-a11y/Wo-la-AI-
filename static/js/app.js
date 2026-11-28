/* Woïla AI — logique du front (vanilla JS) */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

/* ---------- Utilitaires ---------- */
function toast(msg, err = false) {
  const t = document.createElement("div");
  t.className = "toast" + (err ? " err" : "");
  t.textContent = msg;
  $("#toasts").appendChild(t);
  setTimeout(() => t.remove(), 3800);
}
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function api(url, opts = {}) {
  const r = await fetch(url, { headers: { "Content-Type": "application/json" }, ...opts });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || "Erreur serveur");
  return data;
}

/* Mini rendu Markdown sûr (échappe d'abord le HTML) */
function md(text) {
  const blocks = [];
  let s = esc(text).replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) => {
    blocks.push(`<pre><button class="copy" type="button">Copier</button><code>${code.replace(/\n$/, "")}</code></pre>`);
    return `\u0000${blocks.length - 1}\u0000`;
  });
  s = s.replace(/`([^`\n]+)`/g, "<code>$1</code>")
       .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
       .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  const lines = s.split("\n");
  let html = "", list = null;
  const close = () => { if (list) { html += `</${list}>`; list = null; } };
  for (const ln of lines) {
    const ul = ln.match(/^\s*[-*•]\s+(.*)/), ol = ln.match(/^\s*\d+[.)]\s+(.*)/);
    if (ul || ol) {
      const tag = ul ? "ul" : "ol";
      if (list !== tag) { close(); html += `<${tag}>`; list = tag; }
      html += `<li>${(ul || ol)[1]}</li>`;
    } else {
      close();
      const h = ln.match(/^#{1,4}\s+(.*)/);
      if (h) html += `<p><strong>${h[1]}</strong></p>`;
      else if (ln.trim()) html += `<p>${ln}</p>`;
    }
  }
  close();
  return html.replace(/\u0000(\d+)\u0000/g, (_, i) => blocks[i]);
}

/* ---------- Thème ---------- */
const root = document.documentElement;
function setTheme(t) {
  root.dataset.theme = t;
  $("#themeBtn").textContent = t === "dark" ? "☾" : "☀";
  localStorage.setItem("woila-theme", t);
}
setTheme(localStorage.getItem("woila-theme") || "dark");
$("#themeBtn").onclick = () => setTheme(root.dataset.theme === "dark" ? "light" : "dark");

/* ---------- Onglets ---------- */
const glider = $(".tab-glider");
function moveGlider(btn) {
  glider.style.width = btn.offsetWidth + "px";
  glider.style.transform = `translateX(${btn.offsetLeft - 5}px)`;
}
function showView(name) {
  $$(".tab").forEach((b) => b.classList.toggle("active", b.dataset.view === name));
  $$(".view").forEach((v) => v.classList.toggle("active", v.id === "view-" + name));
  moveGlider($(`.tab[data-view="${name}"]`));
  $(".composer").style.display = name === "chat" ? "flex" : "none";
  if (name === "gallery") loadGallery();
}
$$(".tab").forEach((b) => (b.onclick = () => showView(b.dataset.view)));
window.addEventListener("resize", () => moveGlider($(".tab.active")));

/* ---------- Chat ---------- */
let history = JSON.parse(localStorage.getItem("woila-chat") || "[]");
const msgBox = $("#messages"), input = $("#chatInput"), sendBtn = $("#sendBtn");

function addMsg(role, text, save = true) {
  $("#hero").style.display = "none";
  const el = document.createElement("div");
  el.className = "msg " + (role === "user" ? "user" : "bot");
  el.innerHTML = `<div class="avatar">${role === "user" ? "Moi" : "W"}</div><div class="bubble">${role === "user" ? esc(text).replace(/\n/g, "<br>") : md(text)}</div>`;
  msgBox.appendChild(el);
  el.scrollIntoView({ behavior: "smooth", block: "end" });
  if (save) {
    history.push({ role: role === "user" ? "user" : "assistant", content: text });
    localStorage.setItem("woila-chat", JSON.stringify(history.slice(-40)));
  }
  return el;
}

function typingEl() {
  const el = document.createElement("div");
  el.className = "msg bot";
  el.innerHTML = `<div class="avatar">W</div><div class="bubble"><span class="typing"><i></i><i></i><i></i></span></div>`;
  msgBox.appendChild(el);
  el.scrollIntoView({ behavior: "smooth", block: "end" });
  return el;
}

/* Effet « machine à écrire » sur la réponse */
async function typeInto(bubble, text) {
  const words = text.split(/(\s+)/);
  let acc = "";
  for (let i = 0; i < words.length; i++) {
    acc += words[i];
    if (i % 3 === 0 || i === words.length - 1) {
      bubble.innerHTML = md(acc);
      bubble.scrollIntoView({ block: "end" });
      await new Promise((r) => setTimeout(r, 14));
    }
  }
}

async function sendMessage(text) {
  text = text.trim();
  if (!text || sendBtn.disabled) return;
  addMsg("user", text);
  input.value = ""; autoGrow();
  sendBtn.disabled = true;
  const wait = typingEl();
  try {
    const data = await api("/api/chat", { method: "POST", body: JSON.stringify({ messages: history }) });
    wait.remove();
    const el = addMsg("bot", "", false);
    await typeInto($(".bubble", el), data.reply);
    history.push({ role: "assistant", content: data.reply });
    localStorage.setItem("woila-chat", JSON.stringify(history.slice(-40)));
    if (data.mode === "offline") toast("Mode hors-ligne : moteur IA injoignable", true);
  } catch (e) {
    wait.remove();
    history.pop();
    toast(e.message, true);
  } finally {
    sendBtn.disabled = false; input.focus();
  }
}

function autoGrow() { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 160) + "px"; }
input.addEventListener("input", autoGrow);
input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#chatForm").requestSubmit(); } });
$("#chatForm").onsubmit = (e) => { e.preventDefault(); sendMessage(input.value); };
$$(".chip").forEach((c) => (c.onclick = () => sendMessage(c.dataset.q)));
$("#clearChat").onclick = () => { history = []; localStorage.removeItem("woila-chat"); msgBox.innerHTML = ""; $("#hero").style.display = ""; showView("chat"); };
msgBox.addEventListener("click", (e) => {
  if (e.target.classList.contains("copy")) {
    navigator.clipboard.writeText($("code", e.target.parentElement).textContent);
    e.target.textContent = "Copié ✓"; setTimeout(() => (e.target.textContent = "Copier"), 1500);
  }
});
history.forEach((m) => addMsg(m.role === "user" ? "user" : "bot", m.content, false));

/* ---------- Images ---------- */
let style = "libre", size = "carre";
function bindPills(boxId, setter) {
  $$("#" + boxId + " .pill").forEach((p) => (p.onclick = () => {
    $$("#" + boxId + " .pill").forEach((x) => x.classList.remove("active"));
    p.classList.add("active"); setter(p.dataset.v);
  }));
}
bindPills("styles", (v) => (style = v));
bindPills("sizes", (v) => (size = v));

function imageCard(item, deletable = false) {
  const c = document.createElement("div");
  c.className = "card";
  c.innerHTML = `<img src="${item.url}" alt="${esc(item.prompt)}" loading="lazy"><div class="cap">${esc(item.prompt)}</div>${deletable ? '<button class="del" title="Supprimer">🗑</button>' : ""}`;
  c.onclick = (e) => {
    if (e.target.classList.contains("del")) return deleteImage(item, c);
    openLightbox(item);
  };
  return c;
}

$("#genBtn").onclick = async () => {
  const prompt = $("#imgPrompt").value.trim();
  if (prompt.length < 3) return toast("Décrivez l'image que vous voulez créer.", true);
  const btn = $("#genBtn");
  btn.disabled = true; btn.classList.add("loading"); $("span", btn).textContent = "Création en cours…";
  const sk = document.createElement("div");
  sk.className = "card skeleton"; sk.textContent = "✨ Woïla peint…";
  $("#results").prepend(sk);
  try {
    const item = await api("/api/image", { method: "POST", body: JSON.stringify({ prompt, style, size }) });
    sk.replaceWith(imageCard(item, true));
    if (item.mode === "offline") toast("Mode hors-ligne : art généré localement", true);
    else toast("Image créée ✨");
  } catch (e) {
    sk.remove(); toast(e.message, true);
  } finally {
    btn.disabled = false; btn.classList.remove("loading"); $("span", btn).textContent = "Générer l'image";
  }
};

/* ---------- Galerie ---------- */
async function loadGallery() {
  const grid = $("#galleryGrid");
  const { items } = await api("/api/gallery");
  grid.innerHTML = "";
  $("#galleryCount").textContent = items.length ? `${items.length} création${items.length > 1 ? "s" : ""}` : "";
  if (!items.length) grid.innerHTML = '<div class="empty">Aucune image pour le moment.<br>Créez la première dans l\'onglet « Images » ✨</div>';
  items.forEach((it, i) => { const c = imageCard(it, true); c.style.animationDelay = i * 40 + "ms"; grid.appendChild(c); });
}
async function deleteImage(item, card) {
  if (!confirm("Supprimer cette image ?")) return;
  try { await api("/api/gallery/" + item.name, { method: "DELETE" }); card.remove(); toast("Image supprimée"); }
  catch (e) { toast(e.message, true); }
}

/* ---------- Lightbox ---------- */
const lb = $("#lightbox");
function openLightbox(item) {
  $("img", lb).src = item.url; $("p", lb).textContent = item.prompt;
  const a = $("a", lb); a.href = item.url; a.download = item.name || "woila-ai.jpg";
  lb.hidden = false;
}
lb.onclick = (e) => { if (e.target === lb || e.target.classList.contains("lb-close")) lb.hidden = true; };
document.addEventListener("keydown", (e) => { if (e.key === "Escape") lb.hidden = true; });

showView("chat");
