const $ = (selector) => document.querySelector(selector);
const form = $("#postForm");
const contentInput = $("#postContent");
const feedback = $("#formFeedback");
const toast = $("#toast");
const ADMIN_KEY_SESSION = "ekps_viral_engine_admin_key";
let adminKey = sessionStorage.getItem(ADMIN_KEY_SESSION) || "";

function notify(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.setTimeout(() => toast.classList.remove("show"), 2600);
}

function setBadge(id, text, state) {
  const element = $(id);
  element.textContent = text;
  element.className = `connection-state ${state}`;
}

async function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  headers.set("accept", "application/json");
  if (options.body) headers.set("content-type", "application/json");
  if (adminKey) headers.set("x-ekps-admin-key", adminKey);
  const response = await fetch(path, { ...options, headers, cache: "no-store" });
  let data;
  try { data = await response.json(); }
  catch { throw new Error(`Réponse serveur illisible (${response.status}).`); }
  if (!response.ok || data.ok === false) throw new Error(data.message || `Erreur ${response.status}`);
  return data;
}

async function checkHealth() {
  try {
    const health = await api("/api/health");
    $("#lastUpdated").textContent = "État vérifié à l'instant";
    $("#dbStatus").textContent = health.databaseReady ? "Base accessible" : (health.databaseConfigured ? "Base configurée, à contrôler" : "Nouvelle base à créer");
    setBadge("#dbBadge", health.databaseReady ? "Prête" : "À faire", health.databaseReady ? "good" : "pending");
    $("#adminStatus").textContent = health.adminKeyConfigured ? "Secret présent sur Cloudflare" : "Secret à créer sur Cloudflare";
    setBadge("#adminBadge", health.adminKeyConfigured ? "Configurée" : "À faire", health.adminKeyConfigured ? "good" : "pending");
    $("#fbStatus").textContent = health.facebookConnected ? "Page connectée" : "Connexion officielle à préparer";
    setBadge("#fbBadge", health.facebookConnected ? "Connectée" : "À faire", health.facebookConnected ? "good" : "pending");
    const ready = health.databaseReady && health.adminKeyConfigured;
    $("#statusBanner").classList.toggle("ready", ready);
    $("#statusBanner strong").textContent = ready ? "Socle technique connecté" : "Configuration à terminer";
    $("#statusBanner p").textContent = ready ? "La base de données et la clé administrateur sont détectées. Tu peux gérer tes brouillons." : "Le tableau de bord est installé. Termine la configuration D1 et de la clé administrateur pour activer l'enregistrement des brouillons.";
    if (adminKey && ready) await refreshPrivateData();
  } catch (error) {
    $("#lastUpdated").textContent = "Serveur non joignable";
    $("#statusBanner p").textContent = error.message;
  }
}

async function refreshPrivateData() {
  try {
    const [summary, postData] = await Promise.all([api("/api/summary"), api("/api/posts")]);
    $("#statTotal").textContent = summary.summary.total;
    $("#statDrafts").textContent = summary.summary.drafts;
    $("#statScheduled").textContent = summary.summary.scheduled;
    $("#statPublished").textContent = summary.summary.published;
    renderPosts(postData.posts);
    return true;
  } catch (error) {
    if (error.message.toLowerCase().includes("clé") || error.message.toLowerCase().includes("cle")) {
      adminKey = "";
      sessionStorage.removeItem(ADMIN_KEY_SESSION);
    }
    notify(error.message);
    return false;
  }
}

function renderPosts(posts) {
  const container = $("#postList");
  container.replaceChildren();
  $("#libraryCount").textContent = `${posts.length} contenu${posts.length === 1 ? "" : "s"}`;
  $("#emptyState").hidden = posts.length > 0;
  for (const post of posts) {
    const item = document.createElement("article");
    item.className = "post-item";
    const body = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = post.title || "Publication sans titre";
    const excerpt = document.createElement("p");
    excerpt.textContent = post.content.length > 230 ? `${post.content.slice(0, 230)}…` : post.content;
    body.append(title, excerpt);
    const meta = document.createElement("span");
    meta.className = "post-meta";
    meta.textContent = `${post.status === "draft" ? "Brouillon" : post.status} · ${new Date(post.created_at).toLocaleDateString("fr-FR")}`;
    item.append(body, meta);
    container.append(item);
  }
}

contentInput.addEventListener("input", () => {
  $("#charCount").textContent = `${contentInput.value.length.toLocaleString("fr-FR")} / 5 000`;
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  feedback.textContent = "";
  feedback.classList.remove("error");
  if (!adminKey) {
    feedback.textContent = "Entre d'abord ta clé administrateur et vérifie la connexion.";
    feedback.classList.add("error");
    $("#adminKey").focus();
    return;
  }
  const button = $("#saveDraft");
  button.disabled = true;
  button.textContent = "Enregistrement…";
  try {
    const payload = {
      title: $("#postTitle").value,
      content: contentInput.value,
      format: $("#postFormat").value,
    };
    await api("/api/posts", { method: "POST", body: JSON.stringify(payload) });
    form.reset();
    $("#charCount").textContent = "0 / 5 000";
    feedback.textContent = "Brouillon enregistré dans la base D1.";
    await refreshPrivateData();
    notify("Brouillon enregistré.");
  } catch (error) {
    feedback.textContent = error.message;
    feedback.classList.add("error");
  } finally {
    button.disabled = false;
    button.innerHTML = 'Enregistrer le brouillon <span>→</span>';
  }
});

$("#connectButton").addEventListener("click", async () => {
  const entered = $("#adminKey").value.trim();
  if (!entered) {
    notify("Saisis la clé administrateur.");
    return;
  }
  adminKey = entered;
  try {
    const authenticated = await refreshPrivateData();
    if (!authenticated) return;
    sessionStorage.setItem(ADMIN_KEY_SESSION, adminKey);
    notify("Clé vérifiée. Connexion établie.");
    await checkHealth();
  } catch (error) {
    notify(error.message);
  }
});

$("#menuButton").addEventListener("click", () => $("#sidebar").classList.toggle("open"));
document.querySelectorAll(".nav-link").forEach((link) => link.addEventListener("click", () => $("#sidebar").classList.remove("open")));

if (adminKey) $("#adminKey").value = adminKey;
checkHealth();
