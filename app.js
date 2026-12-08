const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const authView = document.getElementById("authView");
const appView = document.getElementById("appView");
const logoutBtn = document.getElementById("logoutBtn");
const authMessage = document.getElementById("authMessage");
const uploadMessage = document.getElementById("uploadMessage");
const galleryMessage = document.getElementById("galleryMessage");
const gallery = document.getElementById("gallery");
const emptyState = document.getElementById("emptyState");
const mediaFile = document.getElementById("mediaFile");
const fileHint = document.getElementById("fileHint");
const uploadBtn = document.getElementById("uploadBtn");
const progressWrap = document.getElementById("progressWrap");
const progressBar = document.getElementById("progressBar");

document.title = WEBSITE_NAME + " ♡";
document.getElementById("brandName").textContent = WEBSITE_NAME;
document.getElementById("memoryDate").value = new Date().toISOString().slice(0, 10);

let currentUser = null;
let allMemories = [];
let activeFilter = "all";
const MAX_FILE_SIZE = 50 * 1024 * 1024;
const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif", "video/mp4", "video/quicktime", "video/webm"];

function showMessage(element, message, isError = false) {
  element.textContent = message;
  element.classList.toggle("error", isError);
}
function safeFileName(name) {
  return name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100);
}
function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[char]));
}
function formatDate(value) {
  if (!value) return "";
  return new Date(value + "T00:00:00").toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

async function showApp(user) {
  currentUser = user;
  authView.classList.add("hidden");
  appView.classList.remove("hidden");
  logoutBtn.classList.remove("hidden");
  await loadMemories();
}
function showLogin() {
  currentUser = null;
  authView.classList.remove("hidden");
  appView.classList.add("hidden");
  logoutBtn.classList.add("hidden");
  gallery.innerHTML = "";
}

document.getElementById("loginForm").addEventListener("submit", async event => {
  event.preventDefault();
  showMessage(authMessage, "Signing in...");
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
  if (error) return showMessage(authMessage, error.message, true);

  // RLS also enforces the two-account allowlist. This check gives a friendly message.
  const { data: member, error: memberError } = await supabaseClient
    .from("app_members").select("user_id").eq("user_id", data.user.id).maybeSingle();

  if (memberError || !member) {
    await supabaseClient.auth.signOut();
    return showMessage(authMessage, "This account is not on your private access list. Ask the site owner to add it.", true);
  }
  showMessage(authMessage, "");
  await showApp(data.user);
});

logoutBtn.addEventListener("click", async () => {
  await supabaseClient.auth.signOut();
  showLogin();
});

mediaFile.addEventListener("change", () => {
  const file = mediaFile.files[0];
  fileHint.textContent = file ? `${file.name} · ${(file.size / 1024 / 1024).toFixed(1)} MB` : "JPG, PNG, WEBP, MP4, MOV · max 50 MB";
});

document.getElementById("uploadForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (!currentUser) return;
  const file = mediaFile.files[0];
  if (!file) return showMessage(uploadMessage, "Choose a photo or video first.", true);
  if (!allowedTypes.includes(file.type)) return showMessage(uploadMessage, "That file type is not supported.", true);
  if (file.size > MAX_FILE_SIZE) return showMessage(uploadMessage, "File is too large. Maximum size is 50 MB.", true);

  uploadBtn.disabled = true;
  uploadBtn.textContent = "Uploading...";
  progressWrap.classList.remove("hidden");
  progressBar.style.width = "20%";
  showMessage(uploadMessage, "Uploading your memory. Please keep this page open...");

  const kind = file.type.startsWith("video/") ? "video" : "image";
  const objectPath = `${crypto.randomUUID()}-${safeFileName(file.name)}`;
  const { error: uploadError } = await supabaseClient.storage.from(STORAGE_BUCKET).upload(objectPath, file, {
    cacheControl: "3600", upsert: false, contentType: file.type
  });
  if (uploadError) {
    progressWrap.classList.add("hidden");
    uploadBtn.disabled = false;
    uploadBtn.textContent = "Upload memory ♡";
    return showMessage(uploadMessage, uploadError.message, true);
  }
  progressBar.style.width = "75%";

  const { error: rowError } = await supabaseClient.from("memories").insert({
    user_id: currentUser.id,
    file_path: objectPath,
    file_name: file.name,
    media_type: kind,
    caption: document.getElementById("caption").value.trim(),
    memory_date: document.getElementById("memoryDate").value || new Date().toISOString().slice(0, 10)
  });

  if (rowError) {
    // Avoid leaving an unlisted object behind if the database insert fails.
    await supabaseClient.storage.from(STORAGE_BUCKET).remove([objectPath]);
    progressWrap.classList.add("hidden");
    uploadBtn.disabled = false;
    uploadBtn.textContent = "Upload memory ♡";
    return showMessage(uploadMessage, rowError.message, true);
  }

  progressBar.style.width = "100%";
  document.getElementById("caption").value = "";
  mediaFile.value = "";
  fileHint.textContent = "JPG, PNG, WEBP, MP4, MOV · max 50 MB";
  await loadMemories();
  showMessage(uploadMessage, "Memory saved successfully. Another moment kept safe ♡");
  setTimeout(() => progressWrap.classList.add("hidden"), 700);
  uploadBtn.disabled = false;
  uploadBtn.textContent = "Upload memory ♡";
});

async function loadMemories() {
  showMessage(galleryMessage, "Loading your memories...");
  const { data, error } = await supabaseClient.from("memories")
    .select("*").order("memory_date", { ascending: false }).order("created_at", { ascending: false });
  if (error) {
    showMessage(galleryMessage, error.message, true);
    return;
  }
  allMemories = data || [];
  await renderGallery();
  showMessage(galleryMessage, "");
}

async function renderGallery() {
  gallery.innerHTML = "";
  const items = allMemories.filter(item => activeFilter === "all" || item.media_type === activeFilter);
  emptyState.classList.toggle("hidden", items.length !== 0);
  for (const item of items) {
    const { data: signed, error } = await supabaseClient.storage.from(STORAGE_BUCKET)
      .createSignedUrl(item.file_path, 60 * 60);
    if (error || !signed?.signedUrl) continue;
    const url = signed.signedUrl;
    const card = document.createElement("article");
    card.className = "memory-card";
    const media = item.media_type === "video"
      ? `<video src="${url}" muted preload="metadata"></video><span class="video-placeholder">▶</span>`
      : `<img src="${url}" alt="Saved memory" loading="lazy">`;
    card.innerHTML = `
      <div class="memory-media" tabindex="0" role="button" aria-label="Open memory">${media}</div>
      <div class="memory-info">
        <p class="memory-caption">${escapeHTML(item.caption || (item.media_type === "video" ? "A little video memory ♡" : "A little photo memory ♡"))}</p>
        <p class="memory-date">${formatDate(item.memory_date)}</p>
        <div class="memory-actions"><button class="delete-btn" type="button">Delete memory</button></div>
      </div>`;
    const mediaBox = card.querySelector(".memory-media");
    mediaBox.addEventListener("click", () => openLightbox(item, url));
    mediaBox.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") openLightbox(item, url); });
    card.querySelector(".delete-btn").addEventListener("click", () => deleteMemory(item));
    gallery.appendChild(card);
  }
  if (items.length && !gallery.children.length) showMessage(galleryMessage, "Could not create previews. Check your storage policies.", true);
}

async function deleteMemory(item) {
  if (!confirm("Delete this memory permanently?")) return;
  const { error: rowError } = await supabaseClient.from("memories").delete().eq("id", item.id);
  if (rowError) return showMessage(galleryMessage, rowError.message, true);
  const { error: fileError } = await supabaseClient.storage.from(STORAGE_BUCKET).remove([item.file_path]);
  if (fileError) showMessage(galleryMessage, "Memory entry deleted, but its file could not be removed: " + fileError.message, true);
  await loadMemories();
}

function openLightbox(item, url) {
  const box = document.getElementById("lightboxContent");
  box.innerHTML = item.media_type === "video"
    ? `<video src="${url}" controls autoplay playsinline></video>`
    : `<img src="${url}" alt="Memory preview">`;
  document.getElementById("lightboxCaption").textContent = item.caption || "";
  document.getElementById("lightbox").classList.remove("hidden");
}
function closeLightbox() {
  document.getElementById("lightbox").classList.add("hidden");
  document.getElementById("lightboxContent").innerHTML = "";
}
document.getElementById("closeLightbox").addEventListener("click", closeLightbox);
document.getElementById("lightbox").addEventListener("click", e => {
  if (e.target.id === "lightbox") closeLightbox();
});
document.addEventListener("keydown", e => { if (e.key === "Escape") closeLightbox(); });

document.querySelectorAll(".filter").forEach(button => {
  button.addEventListener("click", async () => {
    document.querySelectorAll(".filter").forEach(b => b.classList.remove("active"));
    button.classList.add("active");
    activeFilter = button.dataset.filter;
    await renderGallery();
  });
});

(async function init() {
  if (SUPABASE_URL.includes("YOUR-PROJECT") || SUPABASE_ANON_KEY.includes("YOUR_SUPABASE")) {
    showMessage(authMessage, "First add your Supabase URL and publishable/anon key in config.js.", true);
    return;
  }
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (session?.user) {
    const { data: member } = await supabaseClient.from("app_members").select("user_id").eq("user_id", session.user.id).maybeSingle();
    if (member) await showApp(session.user);
    else await supabaseClient.auth.signOut();
  }
})();
