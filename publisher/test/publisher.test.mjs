import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import app from "../src/worker.mjs";
import { renderBody, validateReport } from "../src/report-content.mjs";
import { syncSite } from "../../tools/sync-site.mjs";

const origin = "https://publisher.example.test";
const owner = "owner/site";
const issuer = "https://publisher-test.cloudflareaccess.com";
const env = {
  ADMIN_HOST: new URL(origin).hostname, ACCESS_TEAM: new URL(issuer).hostname, ACCESS_AUD: "f".repeat(64),
  ADMIN_EMAILS: "author@example.test", GITHUB_REPOSITORY: owner, GITHUB_BRANCH: "main", GITHUB_TOKEN: "test-credential",
  ASSETS: { fetch: async () => new Response("Publisher shell") },
};
const report = {
  title: "Research & evaluation", author: "Test Author", slug: "research-and-evaluation", date: "2026-11-20",
  summary: "The report contains a reproducible evaluation.", afTitle: "Navorsing en evaluering",
  afSummary: "Die verslag bevat ’n herhaalbare evaluering.", sourceUrl: "https://example.test/source",
};
const initial = "a".repeat(40);
const repoFile = (name) => readFile(new URL(`../../${name}`, import.meta.url), "utf8");
const algorithm = { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: Uint8Array.of(1, 0, 1), hash: "SHA-256" };
const keys = await crypto.subtle.generateKey(algorithm, true, ["sign", "verify"]);
const publicKey = { ...await crypto.subtle.exportKey("jwk", keys.publicKey), kid: "signing-key", alg: "RS256" };

async function assertion(claims = {}) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const token = `${encode({ alg: "RS256", kid: publicKey.kid })}.${encode({
    iss: issuer, aud: [env.ACCESS_AUD], sub: "author-id", type: "app", email: env.ADMIN_EMAILS,
    iat: now, exp: now + 60, ...claims,
  })}`;
  const signature = await crypto.subtle.sign(algorithm.name, keys.privateKey, new TextEncoder().encode(token));
  return `${token}.${Buffer.from(signature).toString("base64url")}`;
}

function appRequest(token, path, { originHeader = origin, body } = {}) {
  const headers = new Headers();
  if (token) headers.set("Cf-Access-Jwt-Assertion", token);
  if (body) {
    headers.set("Origin", originHeader);
    headers.set("X-Publisher-Request", "1");
  }
  return app.fetch(new Request(origin + path, { method: body ? "POST" : "GET", headers, body }), env);
}

function upload({ details = report, pdf, baseRevision = "", operation = crypto.randomUUID() } = {}) {
  const body = new FormData();
  body.set("metadata", JSON.stringify({ ...details, baseRevision, operation }));
  body.set("body", "# Research & evaluation\n\n## Results\n\nWe measured **response time**.");
  if (pdf) body.set("pdf", pdf);
  return body;
}

test("only a signed, current Access user token for this application can use the publisher", async (t) => {
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url === `${issuer}/cdn-cgi/access/certs`) return Response.json({ keys: [publicKey] });
    if (url.endsWith("/security.txt")) {
      assert.equal(options.method, "GET");
      return new Response("Expires: 3000-01-01T00:00:00Z\n");
    }
    assert.equal(options.method, "HEAD");
    assert.match(url, /^https:\/\/(cybersec.org.za|s-b-repo.github.io)\//);
    return new Response(null, { status: 200 });
  });
  assert.equal((await appRequest(null, "/")).status, 401);
  const valid = await assertion();
  const [protectedHeader, payload] = valid.split(".");
  for (const token of [`${protectedHeader}.${payload}.AA`, await assertion({ aud: ["wrong"] }), await assertion({ exp: 1 }),
    await assertion({ email: "someone-else@example.test" }), await assertion({ sub: "" })]) {
    assert.equal((await appRequest(token, "/api/session")).status, 401);
  }
  const session = await appRequest(valid, "/api/session");
  assert.deepEqual(await session.json(), { email: env.ADMIN_EMAILS, configured: true });
  assert.equal(session.headers.get("Cache-Control"), "private, no-store");
  assert.equal((await appRequest(valid, "/api/publish", { body: upload(), originHeader: "https://different.example.test" })).status, 403);
  assert.equal((await app.fetch(new Request("https://publisher.example.net/", { headers: { "Cf-Access-Jwt-Assertion": valid } }), env)).status, 404);
  assert.equal(await (await appRequest(valid, "/")).text(), "Publisher shell");
  const status = await (await appRequest(valid, "/api/site-status")).json();
  assert.equal(status.checks.length, 5);
  assert.ok(status.checks.every(({ ok }) => ok));
  assert.equal(status.checks.find(({ expires }) => expires).expires, "3000-01-01");
});

test("publication creates one complete commit and handles retries and competing edits", async (t) => {
  const publicFiles = ["research.html", "af/research.html", "sitemap.xml", "llms.txt", "feed.xml", "research-dcr-bounded-attention.html"];
  const contents = new Map(await Promise.all(publicFiles.map(async (name) => [name, await repoFile(name)])));
  contents.set("content/research.json", "[]\n");
  let head = initial;
  let pendingTree = [];
  let pendingSha = "b".repeat(40);
  let lastPublishSha;
  let updates = 0;
  let clash = false;
  let blob;

  t.mock.method(globalThis, "fetch", async (url, request) => {
    if (url === `${issuer}/cdn-cgi/access/certs`) return Response.json({ keys: [publicKey] });
    assert.equal(request.headers.Authorization, "Bearer test-credential");
    const target = new URL(url);
    assert.equal(target.origin, "https://api.github.com");
    const path = target.pathname.slice(`/repos/${owner}/`.length);
    const json = (value) => Response.json(value);
    if (path === "git/ref/heads/main") return json({ object: { sha: head } });
    if (path.startsWith("contents/")) {
      assert.equal(target.searchParams.get("ref"), head);
      return new Response(contents.get(path.slice(9)), { status: contents.has(path.slice(9)) ? 200 : 404 });
    }
    if (path === `git/commits/${head}`) return json({ tree: { sha: "base-tree" } });
    if (path === "git/trees/base-tree") return json({ tree: [...contents.keys()].map((path) => ({ path })) });
    if (path === "git/blobs") {
      blob = JSON.parse(request.body);
      return json({ sha: "pdf-blob" });
    }
    if (path === "git/trees") {
      const { base_tree, tree } = JSON.parse(request.body);
      assert.equal(base_tree, "base-tree");
      pendingTree = tree;
      return json({ sha: "new-tree" });
    }
    if (path === "git/commits") {
      const { tree, parents } = JSON.parse(request.body);
      assert.equal(tree, "new-tree");
      assert.deepEqual(parents, [head]);
      return json({ sha: pendingSha });
    }
    if (path === "git/refs/heads/main") {
      assert.equal(request.method, "PATCH");
      assert.deepEqual(JSON.parse(request.body), { sha: pendingSha, force: false });
      if (clash) {
        head = "e".repeat(40);
        return Response.json({ message: "Update is not a fast forward" }, { status: 422 });
      }
      for (const { path, content, sha } of pendingTree) contents.set(path, content ?? sha);
      head = pendingSha;
      lastPublishSha = head;
      updates++;
      return json({ object: { sha: head } });
    }
    if (path === "commits") return json([{ sha: lastPublishSha }]);
    if (path === "actions/workflows/publish-site.yml/runs") return json({ workflow_runs: [{ id: 3, status: "completed", conclusion: "success" }] });
    if (path === "actions/runs/3/jobs") return json({ jobs: [{ name: "Cloudflare Pages", status: "completed", conclusion: "success" }] });
    assert.fail(`Unexpected request ${request.method} ${path}`);
  });

  const token = await assertion();
  const operation = crypto.randomUUID();
  const invalidPdf = await appRequest(token, "/api/publish", { body: upload({ pdf: new File(["wrong"], "report.pdf") }) });
  assert.equal(invalidPdf.status, 422);
  const samplePdf = await readFile(new URL("../../papers/dcr-bounded-attention.pdf", import.meta.url));
  const pdf = new File([samplePdf], "report.pdf", { type: "application/pdf" });
  const created = await appRequest(token, "/api/publish", { body: upload({ pdf, operation }) });
  assert.equal(created.status, 200, await created.clone().text());
  const result = await created.json();
  assert.equal(result.sha, head);
  assert.equal(result.report.revision, operation);
  assert.equal(updates, 1);
  assert.equal(contents.get(`papers/${report.slug}.pdf`), "pdf-blob");
  assert.deepEqual(blob, { encoding: "base64", content: samplePdf.toString("base64") });
  assert.match(contents.get(`research-${report.slug}.html`), /<strong>response time<\/strong>/);
  assert.match(contents.get("research.html"), /<h3>Research &amp; evaluation<\/h3>/);
  assert.match(contents.get("af/research.html"), /Navorsing en evaluering/);
  assert.match(contents.get("sitemap.xml"), new RegExp(`papers/${report.slug}\\.pdf`));
  assert.match(contents.get("feed.xml"), /<author><name>Test Author<\/name><\/author>/);
  assert.match(contents.get("llms.txt"), /\]\(https:\/\/cybersec\.org\.za\/research-research-and-evaluation\)/);

  const duplicate = await appRequest(token, "/api/publish", { body: upload({ operation }) });
  assert.equal((await duplicate.json()).sha, result.sha);
  assert.equal(updates, 1);
  assert.equal((await appRequest(token, "/api/publish", { body: upload() })).status, 409);
  assert.equal((await appRequest(token, "/api/publish", { body: upload({ details: { ...report, slug: "dcr-bounded-attention" } }) })).status, 409);
  const edit = await appRequest(token, `/api/report?slug=${report.slug}`);
  assert.match((await edit.json()).body, /response time/);
  const deployment = await appRequest(token, `/api/deployment?sha=${result.sha}`);
  assert.equal((await deployment.json()).conclusion, "success");

  const newerOperation = crypto.randomUUID();
  pendingSha = "c".repeat(40);
  const revision = { details: { ...report, title: "Revised research" }, baseRevision: operation, operation: newerOperation };
  clash = true;
  assert.equal((await appRequest(token, "/api/publish", { body: upload(revision) })).status, 409);
  assert.equal(updates, 1);
  clash = false;
  const updated = await appRequest(token, "/api/publish", { body: upload(revision) });
  assert.equal(updated.status, 200, await updated.clone().text());
  assert.equal(updates, 2);
  assert.equal((await updated.json()).report.pdf, true);
  assert.equal((contents.get("feed.xml").match(/<title>Revised research<\/title>/g) || []).length, 1);
  assert.equal((await appRequest(token, "/api/publish", { body: upload({ baseRevision: operation }) })).status, 409);

  const checkout = await mkdtemp(join(tmpdir(), "publisher-site-check-"));
  t.after(() => rm(checkout, { recursive: true, force: true }));
  const unchanged = ["assets/styles.css", "assets/main.js", "assets/rates.js", ...["index", "services", "contact",
      "about", "store", "tools", "resources", "learning", "facts"].map((page) => `af/${page}.html`)];
  for (const [name, contentsToWrite] of [...contents, ...await Promise.all(unchanged.map(async (name) => [name, await repoFile(name)]))]) {
    const filename = join(checkout, name);
    await mkdir(dirname(filename), { recursive: true });
    await writeFile(filename, contentsToWrite);
  }
  assert.deepEqual(await syncSite(checkout, true), []);
});

test("report formatting preserves Markdown and treats raw HTML as text", () => {
  assert.match(renderBody("# Title\n\n## Section\n\n<strong>Plain text</strong>", "Title"), /<h2>Section<\/h2>\s+<p>&lt;strong&gt;/);
  const result = renderBody("[local file](file:///example.txt)\n\n| A | B |\n| --: | :--: |\n| 1 | 2 |");
  assert.doesNotMatch(result, /href="file:/);
  assert.match(result, /<div class="table-scroll">/);
  assert.match(result, /class="align-right"/);
  assert.throws(() => validateReport({ ...report, date: "2026-02-30" }), /valid publication date/);
  assert.throws(() => validateReport({ ...report, afSummary: "" }), /Afrikaans fields/);
});
