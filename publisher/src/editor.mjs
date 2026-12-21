import { inferSummary, inferTitle, makeSlug, MAX_BODY, renderBody, validateBody, validatePdf, validateReport } from "./report-content.mjs";
import { load, save } from "./storage.mjs";

const byId = (id) => document.getElementById(id);
const editor = byId("editor");
const dialog = byId("review-dialog");
const publishButton = byId("publish");
const fields = ["title", "author", "summary", "slug", "date", "sourceUrl", "afTitle", "afSummary", "body"];
const field = (name) => editor.elements.namedItem(name);
const localPreview = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
let draftInfo = {};
let attachment = null;
let lastPublication;
let sharedFiles = [];
let connected = false;
let publishing = false;
let working = false;
let checkingSite = false;
let previewTimer;
let deployTimer;
let installPrompt;

function feedback(id, message, error = false) {
  const element = byId(id);
  element.textContent = message;
  element.hidden = !message;
  element.classList.toggle("error", error);
}

function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Johannesburg", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function values() {
  return Object.fromEntries(fields.map((name) => [name, field(name).value]));
}

function hasDraft() {
  return Boolean(attachment || draftInfo.baseRevision || fields.some((name) => name !== "date" && field(name).value.trim()));
}

function setDraft(draft = {}, pdf = null) {
  for (const name of fields) field(name).value = draft[name] || (name === "date" ? today() : "");
  field("slug").readOnly = Boolean(draft.baseRevision);
  byId("translations").open = Boolean(draft.afTitle || draft.afSummary);
  draftInfo = { baseRevision: draft.baseRevision || "", operation: draft.operation || "", keptPdf: Boolean(draft.keptPdf), slugEdited: Boolean(draft.slugEdited) };
  attachment = pdf;
  paintPreview();
}

async function persist(extra = {}) {
  try {
    await save({ draft: hasDraft() ? { ...values(), ...draftInfo } : null, ...extra });
    byId("save-status").textContent = "Drafts are saved on this device.";
  } catch {
    byId("save-status").textContent = "This browser could not save the draft. Keep this window open.";
  }
}

function paintPreview() {
  const { title, author, date, summary, body } = values();
  const hasPdf = Boolean(attachment || draftInfo.keptPdf);
  const hasPreview = Boolean(title || summary || body || hasPdf);
  byId("preview-empty").hidden = hasPreview;
  byId("preview").hidden = !hasPreview;
  byId("preview-heading").textContent = title || "Untitled report";
  byId("preview-meta").textContent = [author, date].filter(Boolean).join(" · ");
  byId("preview-summary").textContent = summary;
  byId("preview-pdf").hidden = !hasPdf;
  const previewBody = byId("preview-body");
  if (new TextEncoder().encode(body).length <= MAX_BODY) previewBody.innerHTML = renderBody(body, title.trim());
  else previewBody.textContent = "The report text exceeds 256 KiB.";
  byId("pdf-row").hidden = !hasPdf;
  byId("pdf-name").textContent = attachment ? attachment.name : "Using the published PDF";
  byId("remove-pdf").hidden = !attachment;
}

editor.addEventListener("input", (event) => {
  const name = event.target.name;
  if (!fields.includes(name)) return;
  if (name === "slug") draftInfo.slugEdited = Boolean(field("slug").value);
  if (name === "title" && !draftInfo.slugEdited && !draftInfo.baseRevision) field("slug").value = makeSlug(field("title").value);
  draftInfo.operation = "";
  clearTimeout(previewTimer);
  previewTimer = setTimeout(paintPreview, 120);
  void persist();
});

for (const id of ["preview-body", "review-body"]) {
  byId(id).addEventListener("click", (event) => {
    if (event.target.closest("a")) event.preventDefault();
  });
}

async function importFiles(files) {
  if (working || publishing || !files.length) return false;
  working = true;
  try {
    let text = null;
    let textFile;
    let pdf;
    for (const file of files) {
      if (/\.pdf$/i.test(file.name)) {
        if (pdf) throw new Error("Choose one PDF per report.");
        pdf = await validatePdf(file);
      } else if (/\.(md|markdown|txt)$/i.test(file.name)) {
        if (textFile) throw new Error("Choose one Markdown or text file per report.");
        if (file.size > MAX_BODY) throw new Error("Choose a Markdown or text file of 256 KiB or less.");
        textFile = file;
        try {
          text = validateBody(new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()));
        } catch {
          throw new Error("Choose a valid UTF-8 Markdown or text file.");
        }
      } else {
        throw new Error("Choose a Markdown, text or PDF file.");
      }
    }
    const replacesText = text !== null && field("body").value && text !== field("body").value;
    if ((replacesText || (attachment && pdf)) && !window.confirm("Replace the current draft text or attachment with these files?")) return false;
    if (text !== null) {
      field("body").value = text;
      if (!field("summary").value) field("summary").value = inferSummary(text);
    }
    if (pdf) attachment = pdf;
    if (!field("title").value) field("title").value = inferTitle(text || "", (textFile || pdf).name);
    if (!draftInfo.slugEdited && !draftInfo.baseRevision) field("slug").value = makeSlug(field("title").value);
    draftInfo.operation = "";
    await persist({ pdf: attachment });
    paintPreview();
    feedback("file-status", `Imported ${files.map(({ name }) => name).join(", ")}.`);
    return true;
  } catch (error) {
    feedback("file-status", error.message, true);
    return false;
  } finally {
    working = false;
  }
}

const fileInput = byId("file-input");
fileInput.addEventListener("change", () => {
  void importFiles([...fileInput.files]);
  fileInput.value = "";
});
const dropZone = byId("drop-zone");
dropZone.addEventListener("dragover", (event) => {
  if (!event.dataTransfer.types.includes("Files")) return;
  event.preventDefault();
  dropZone.classList.add("dragging");
});
dropZone.addEventListener("dragleave", (event) => {
  if (!dropZone.contains(event.relatedTarget)) dropZone.classList.remove("dragging");
});
dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropZone.classList.remove("dragging");
  void importFiles([...event.dataTransfer.files]);
});
byId("remove-pdf").addEventListener("click", () => {
  attachment = null;
  draftInfo.operation = "";
  feedback("file-status", "Attachment removed from this draft.");
  paintPreview();
  void persist({ pdf: null });
});
byId("clear-draft").addEventListener("click", () => {
  if (!hasDraft() || !window.confirm("Clear the draft saved on this device?")) return;
  setDraft();
  feedback("file-status", "");
  feedback("editor-status", "Draft cleared.");
  void persist({ pdf: null });
});

async function clearShared() {
  try {
    await save({ shared: null });
    sharedFiles = [];
    byId("shared").hidden = true;
  } catch {
    feedback("file-status", "The shared file tray could not be cleared.", true);
  }
}
byId("import-shared").addEventListener("click", async () => {
  if (await importFiles(sharedFiles)) await clearShared();
});
byId("dismiss-shared").addEventListener("click", clearShared);

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function request(path, options) {
  let response;
  try {
    response = await fetch(`/api/${path}`, { ...options, redirect: "manual", cache: "no-store" });
  } catch {
    throw new ApiError("The publisher is unreachable. Your draft stays on this device.", 0);
  }
  if (response.type === "opaqueredirect" || response.status === 401) throw new ApiError("Sign in with Cloudflare Access to continue.", 401);
  if (!response.headers.get("Content-Type")?.includes("application/json")) {
    if (response.status === 403) throw new ApiError("Sign in with Cloudflare Access to continue.", 401);
    throw new ApiError("Connect to the Cloudflare publisher to continue.", 0);
  }
  const data = await response.json();
  if (!response.ok) throw new ApiError(data.error, response.status);
  return data;
}

function connectionState(state, message) {
  connected = state === "online";
  byId("connection").textContent = message;
  byId("connection").dataset.state = state;
  byId("connect").hidden = localPreview || state !== "sign-in";
  byId("sign-out").hidden = state !== "online" && state !== "setup";
  publishButton.disabled = !connected || publishing;
}

async function refreshConnection() {
  if (localPreview) {
    connectionState("local", "Local draft workspace");
    return;
  }
  if (!navigator.onLine) {
    connectionState("offline", "Offline · drafts available");
    clearTimeout(deployTimer);
    return;
  }
  try {
    const session = await request("session");
    byId("connection").title = session.email;
    connectionState(session.configured ? "online" : "setup", session.configured ? "Connected" : "Publishing setup required");
  } catch (error) {
    connectionState(error.status === 401 ? "sign-in" : "offline", error.status === 401 ? "Sign-in required" : "Publisher unavailable");
  }
  if (connected) {
    void listReports();
    void deploymentStatus();
    if (byId("site-status-panel").hidden) void refreshSiteStatus();
  }
}

function prepared() {
  const input = values();
  const report = validateReport(input);
  const body = validateBody(input.body);
  if (!body && !attachment && !draftInfo.keptPdf) throw new Error("Add report text or attach a PDF.");
  return { report, body };
}

editor.addEventListener("submit", (event) => {
  event.preventDefault();
  try {
    const { report, body } = prepared();
    feedback("editor-status", "");
    byId("review-name").textContent = report.title;
    byId("review-summary").textContent = report.summary;
    byId("review-pdf").textContent = attachment ? `PDF attachment: ${attachment.name}` : "Includes the published PDF";
    byId("review-pdf").hidden = !attachment && !draftInfo.keptPdf;
    byId("review-body").innerHTML = renderBody(body, report.title);
    byId("review-body").hidden = !body;
    byId("review-description").textContent = `This ${draftInfo.baseRevision ? "updates" : "creates"} research-${report.slug}.html and refreshes both research indexes, the feed and the sitemap.`;
    feedback("publish-status", connected ? "" : "Connect to the Cloudflare publisher to publish this draft.");
    publishButton.disabled = !connected;
    dialog.showModal();
  } catch (error) {
    feedback("editor-status", error.message, true);
  }
});

dialog.addEventListener("cancel", (event) => {
  if (publishing) event.preventDefault();
});

publishButton.addEventListener("click", async () => {
  if (!connected || publishing || working) return;
  publishing = true;
  publishButton.disabled = true;
  byId("cancel-publish").disabled = true;
  feedback("publish-status", "Creating the site update…");
  try {
    const { report, body } = prepared();
    draftInfo.operation ||= crypto.randomUUID();
    await persist();
    const form = new FormData();
    form.set("metadata", JSON.stringify({ ...report, baseRevision: draftInfo.baseRevision, operation: draftInfo.operation }));
    form.set("body", body);
    if (attachment) form.set("pdf", attachment);
    lastPublication = await request("publish", { method: "POST", body: form, headers: { "X-Publisher-Request": "1" } });
    setDraft();
    feedback("file-status", "");
    dialog.close();
    paintDeployment();
    byId("deployment-title").focus();
    await persist({ pdf: null, lastPublication });
    void listReports();
    void deploymentStatus();
  } catch (error) {
    if (error.status === 401) connectionState("sign-in", "Sign-in required");
    feedback("publish-status", error.message, true);
  } finally {
    publishing = false;
    publishButton.disabled = !connected;
    byId("cancel-publish").disabled = false;
  }
});

async function openReport(slug, button) {
  button.disabled = true;
  try {
    const { report, body } = await request(`report?slug=${encodeURIComponent(slug)}`);
    if (hasDraft() && !window.confirm("Replace the draft on this device with the published report?")) return;
    setDraft({ ...report, body: body.trim(), baseRevision: report.revision, keptPdf: report.pdf });
    await persist({ pdf: null });
    feedback("file-status", "");
    feedback("editor-status", `Editing ${report.title}.`);
    field("title").focus();
  } catch (error) {
    if (error.status === 401) connectionState("sign-in", "Sign-in required");
    feedback("list-status", error.message, true);
  } finally {
    button.disabled = false;
  }
}

async function listReports() {
  if (!connected) {
    feedback("list-status", "Connect to edit a published report.");
    return;
  }
  try {
    const reports = await request("reports");
    feedback("list-status", reports.length ? "" : "Reports published here will appear in this list.");
    byId("report-list").replaceChildren(...reports.map((report) => {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = `https://cybersec.org.za/research-${report.slug}`;
      link.textContent = report.title;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "text-button";
      button.textContent = "Edit";
      button.setAttribute("aria-label", `Edit ${report.title}`);
      button.addEventListener("click", () => void openReport(report.slug, button));
      item.append(link, button);
      return item;
    }));
  } catch (error) {
    if (error.status === 401) connectionState("sign-in", "Sign-in required");
    feedback("list-status", error.message, true);
  }
}

function paintDeployment() {
  if (!lastPublication) return;
  byId("deployment").hidden = false;
  byId("commit-link").href = lastPublication.commitUrl;
  byId("report-link").href = lastPublication.reportUrl;
  byId("deploy-status").textContent = connected ? "Committed to GitHub. Checking deployment…" : "Committed to GitHub. Connect to check deployment.";
  byId("runs-link").hidden = true;
  byId("deploy-jobs").replaceChildren();
}

async function deploymentStatus() {
  clearTimeout(deployTimer);
  if (!lastPublication || !connected) return;
  const { sha } = lastPublication;
  try {
    const run = await request(`deployment?sha=${sha}`);
    if (sha !== lastPublication.sha) return;
    byId("runs-link").href = run.url;
    byId("runs-link").hidden = false;
    const status = run.status === "completed"
      ? (run.conclusion === "success" ? "Both site hosts are deployed." : "Deployment finished with an issue. Open the logs for details.")
      : (run.status === "waiting" ? "Committed to GitHub. Waiting for the deployment workflow." : "Deployment is in progress.");
    byId("deploy-status").textContent = status;
    byId("deploy-jobs").replaceChildren(...run.jobs.filter(({ name }) => ["Cloudflare Pages", "GitHub Pages"].includes(name)).map((job) => {
      const item = document.createElement("li");
      const target = document.createElement("span");
      const state = document.createElement("span");
      target.textContent = job.name;
      state.textContent = (job.conclusion || job.status).replaceAll("_", " ");
      item.append(target, state);
      return item;
    }));
    if (run.status !== "completed" && !document.hidden) deployTimer = setTimeout(deploymentStatus, 15_000);
  } catch (error) {
    if (error.status === 401) connectionState("sign-in", "Sign-in required");
    byId("deploy-status").textContent = error.message;
  }
}

async function refreshSiteStatus() {
  if (checkingSite) return;
  byId("site-status-panel").hidden = false;
  if (!connected) {
    byId("site-status").textContent = "Connect to check the public sites.";
    return;
  }
  checkingSite = true;
  byId("refresh-site").disabled = true;
  byId("site-status").textContent = "Checking public pages…";
  try {
    const { checks } = await request("site-status");
    byId("site-checks").replaceChildren(...checks.map(({ name, url, ok, status, expires }) => {
      const item = document.createElement("li");
      const link = document.createElement("a");
      const state = document.createElement("span");
      link.href = url;
      link.textContent = name;
      state.textContent = expires ? `${ok ? "Expires" : "Expired"} ${expires}` : ok ? "Online" : status ? `HTTP ${status}` : "Unreachable";
      if (name === "Disclosure policy" && status === 200 && !expires) state.textContent = "Missing expiry";
      item.append(link, state);
      return item;
    }));
    byId("site-status").textContent = checks.every(({ ok }) => ok) ? "All checks passed." : "Some checks need attention.";
  } catch (error) {
    if (error.status === 401) connectionState("sign-in", "Sign-in required");
    byId("site-status").textContent = error.message;
  } finally {
    checkingSite = false;
    byId("refresh-site").disabled = false;
  }
}

byId("refresh-reports").addEventListener("click", listReports);
byId("refresh-deploy").addEventListener("click", deploymentStatus);
byId("refresh-site").addEventListener("click", refreshSiteStatus);
window.addEventListener("online", refreshConnection);
window.addEventListener("offline", refreshConnection);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) void refreshConnection();
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  byId("install").hidden = false;
});
byId("install").addEventListener("click", async () => {
  if (!installPrompt) return;
  await installPrompt.prompt();
  installPrompt = null;
  byId("install").hidden = true;
});
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {
    feedback("editor-status", "The offline app could not be installed in this browser.", true);
  });
}

try {
  const [draft, pdf, published, shared] = await Promise.all([load("draft"), load("pdf"), load("lastPublication"), load("shared")]);
  setDraft(draft, pdf || null);
  lastPublication = published;
  paintDeployment();
  sharedFiles = shared || [];
  byId("shared-files").textContent = sharedFiles.map(({ name }) => name).join(", ");
  byId("shared").hidden = !sharedFiles.length;
  const shareState = new URL(location.href).searchParams.get("shared");
  if (shareState === "error") feedback("file-status", "Those files could not be imported through Android sharing.", true);
  if (shareState) history.replaceState(null, "", "/");
} catch {
  setDraft();
  byId("save-status").textContent = "This browser could not open local draft storage.";
}
void refreshConnection();
