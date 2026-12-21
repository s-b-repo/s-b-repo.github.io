import { sourcePath } from "../../tools/research-layout.mjs";
import { MIRROR, SITE } from "../../tools/site-layout.mjs";
import { accessConfig, verifyAccess } from "./access.mjs";
import { github, GitHubError } from "./github.mjs";
import { publish, PublishConflict, reportIndex } from "./publish.mjs";
import { MAX_UPLOAD, validRevision, validSlug, validateBody, validatePdf, validateReport } from "./report-content.mjs";

const securityHeaders = {
  "Cache-Control": "private, no-store",
  "Content-Security-Policy": "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
};

function json(body, status = 200) {
  return Response.json(body, { status, headers: securityHeaders });
}

const fail = (message, status) => json({ error: message }, status);

const publicChecks = [
  ["Cloudflare Pages", SITE + "/"],
  ["GitHub Pages", MIRROR + "/"],
  ["Sitemap", SITE + "/sitemap.xml"],
  ["Research feed", SITE + "/feed.xml"],
  ["Disclosure policy", SITE + "/.well-known/security.txt"],
];

async function siteStatus() {
  const checks = await Promise.all(publicChecks.map(async ([name, url]) => {
    const policy = name === "Disclosure policy";
    try {
      const response = await fetch(url, { method: policy ? "GET" : "HEAD", redirect: "manual", signal: AbortSignal.timeout(5000) });
      const check = { name, url, status: response.status, ok: response.ok };
      if (policy && response.ok) {
        const expires = /^Expires:\s*([^\r\n]+)/mi.exec(await response.text())?.[1].trim();
        const timestamp = Date.parse(expires);
        check.ok = Number.isFinite(timestamp) && timestamp > Date.now();
        if (Number.isFinite(timestamp)) check.expires = new Date(timestamp).toISOString().slice(0, 10);
      }
      return check;
    } catch {
      return { name, url, ok: false, status: 0 };
    }
  }));
  return json({ checks });
}

async function uploadForm(request) {
  const type = request.headers.get("Content-Type");
  if (!type?.toLowerCase().startsWith("multipart/form-data;") || !request.body) return fail("Choose a report to publish.", 415);
  if (Number(request.headers.get("Content-Length")) > MAX_UPLOAD) return fail("This draft exceeds the upload limit.", 413);
  const reader = request.body.getReader();
  const chunks = [];
  let bytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > MAX_UPLOAD) {
      await reader.cancel();
      return fail("This draft exceeds the upload limit.", 413);
    }
    chunks.push(value);
  }
  return new Response(new Blob(chunks), { headers: { "Content-Type": type } }).formData();
}

async function publishRequest(request, git) {
  let form, report, body, pdf, baseRevision, operation;
  try {
    form = await uploadForm(request);
    if (form instanceof Response) return form;
    const metadata = form.get("metadata");
    if (typeof metadata !== "string" || metadata.length > 8192) return fail("Report details are missing or too large.", 422);
    const input = JSON.parse(metadata);
    if (!input || typeof input !== "object") return fail("Report details are missing.", 422);
    report = validateReport(input);
    body = validateBody(form.get("body"));
    pdf = form.has("pdf") ? await validatePdf(form.get("pdf")) : null;
    baseRevision = input.baseRevision;
    operation = input.operation;
    if ((baseRevision && !validRevision(baseRevision)) || !validRevision(operation)) return fail("Invalid draft version. Reopen the publisher.", 422);
  } catch (error) {
    return fail(error instanceof SyntaxError ? "The report details could not be read." : error.message, 422);
  }
  const result = await publish(git, { report, body, pdf, baseRevision, operation });
  return json({ ...result, commitUrl: `${git.web}/commit/${result.sha}`, reportUrl: `${SITE}/research-${report.slug}` });
}

async function api(request, url, env, email) {
  const git = github(env);
  if (url.pathname === "/api/session" && request.method === "GET") return json({ email, configured: Boolean(git) });
  if (url.pathname === "/api/site-status" && request.method === "GET") return siteStatus();
  if (!git) return fail("Publishing credentials have not been configured.", 503);
  if (url.pathname === "/api/publish" && request.method === "POST") {
    if (request.headers.get("Origin") !== url.origin || request.headers.get("X-Publisher-Request") !== "1") {
      return fail("Publish from the signed-in app.", 403);
    }
    return publishRequest(request, git);
  }
  if (url.pathname === "/api/reports" && request.method === "GET") return json(await reportIndex(git, await git.head()));
  if (url.pathname === "/api/report" && request.method === "GET") {
    const slug = url.searchParams.get("slug");
    if (!validSlug(slug)) return fail("Invalid report URL.", 400);
    const head = await git.head();
    const report = (await reportIndex(git, head)).find((entry) => entry.slug === slug);
    if (!report) return fail("This report was not found in the publisher.", 404);
    return json({ report, body: await git.read(sourcePath(slug), head) });
  }
  if (url.pathname === "/api/deployment" && request.method === "GET") {
    const sha = url.searchParams.get("sha");
    if (!sha || !/^[a-f0-9]{40}$/.test(sha)) return fail("Invalid commit reference.", 400);
    return json(await git.deployment(sha));
  }
  return fail("This endpoint was not found.", 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.protocol !== "https:" || url.hostname !== env.ADMIN_HOST) return fail("Publisher host was not found.", 404);
    const config = accessConfig(env);
    if (!config) return fail("Cloudflare Access has not been configured.", 503);
    let email;
    try {
      email = await verifyAccess(request.headers.get("Cf-Access-Jwt-Assertion"), config);
    } catch {
      return fail("Cloudflare Access could not be verified. Try again shortly.", 503);
    }
    if (!email) return fail("Sign in with Cloudflare Access to continue.", 401);

    try {
      if (url.pathname.startsWith("/api/")) return await api(request, url, env, email);
      if (!["GET", "HEAD"].includes(request.method)) return fail("Share files with the installed app or import them in the editor.", 405);
      if (url.pathname === "/connect") return new Response(null, { status: 303, headers: { ...securityHeaders, Location: "/" } });
      const asset = await env.ASSETS.fetch(request);
      const headers = new Headers(asset.headers);
      for (const [name, value] of Object.entries(securityHeaders)) headers.set(name, value);
      return new Response(asset.body, { status: asset.status, headers });
    } catch (error) {
      if (error instanceof PublishConflict) return fail(error.message, 409);
      if (error instanceof GitHubError) {
        console.error(`Publisher GitHub API response ${error.status}`);
        return fail(`GitHub returned ${error.status}. Check the repository connection and try again.`, 502);
      }
      console.error(`Publisher request failed (${error.name})`);
      return fail("The publisher could not complete the request. Try again shortly.", 503);
    }
  },
};
