import { afSitemapEntries, feedEntries, listReports, llmsEntries, pdfPath, RECORDS, renderReport, researchPath, sitemapEntries, sourcePath } from "../../tools/research-layout.mjs";
import { replaceRegion, SITE } from "../../tools/site-layout.mjs";
import { GitHubError } from "./github.mjs";
import { renderBody } from "./report-content.mjs";

export class PublishConflict extends Error {}

const EN_INDEX = "research.html";
const AF_INDEX = "af/research.html";
const FEED = "feed.xml";
const SITEMAP = "sitemap.xml";
const DISCOVERY = "llms.txt";
const REGION = "published-research";

export async function reportIndex(git, head) {
  const reports = JSON.parse(await git.read(RECORDS, head));
  if (!Array.isArray(reports)) throw new Error("Invalid published research index.");
  return reports;
}

function sitemapDates(text, date) {
  const updated = [`${SITE}/${EN_INDEX}`, `${SITE}/${FEED}`];
  return text.replace(/<url>[^]*?<\/url>/g, (item) => {
    const loc = item.match(/<loc>([^<]+)<\/loc>/);
    if (!loc || !updated.includes(loc[1])) return item;
    const last = item.match(/<lastmod>([^<]+)<\/lastmod>/);
    if (!last) return item.replace(loc[0], `${loc[0]}\n    <lastmod>${date}</lastmod>`);
    return last[1] < date ? item.replace(last[0], `<lastmod>${date}</lastmod>`) : item;
  });
}

function stampFrom(html, name) {
  const match = html.match(new RegExp(`assets/${name.replace(".", "\\.")}\\?v=([a-f0-9]{8})["']`));
  if (!match) throw new Error(`Missing ${name} stamp in the research index.`);
  return match[1];
}

async function pdfBlob(git, file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.toBase64) return git.blob(bytes.toBase64());
  const parts = [];
  for (let offset = 0; offset < bytes.length; offset += 24_576) {
    parts.push(btoa(String.fromCharCode(...bytes.subarray(offset, offset + 24_576))));
  }
  return git.blob(parts.join(""));
}

export async function publish(git, { report, body, pdf, baseRevision, operation }) {
  const head = await git.head();
  const reports = await reportIndex(git, head);
  const existing = reports.find(({ slug }) => slug === report.slug);
  const path = researchPath(report.slug);
  if (existing?.revision === operation) return { report: existing, sha: await git.fileCommit(path, head) || head };
  if (baseRevision && existing?.revision !== baseRevision) {
    throw new PublishConflict("This report changed after you opened it. Load the current report before editing it again.");
  }
  if (!baseRevision && existing) throw new PublishConflict("This report URL already exists. Open it from Published reports to edit it.");
  if (!body && !pdf && !existing?.pdf) throw new PublishConflict("Add report text or attach a PDF before publishing.");

  const baseTree = await git.baseTree(head);
  const files = await git.files(baseTree);
  if (!existing && [path, sourcePath(report.slug), pdfPath(report.slug)].some((name) => files.has(name))) {
    throw new PublishConflict("This URL or PDF belongs to an existing site page. Choose a different URL.");
  }
  if (existing?.pdf && !pdf && !files.has(pdfPath(report.slug))) {
    throw new PublishConflict("The published PDF is missing. Attach a PDF to update this report.");
  }
  const updatedAt = new Date().toISOString();
  const current = { ...report, pdf: Boolean(pdf || existing?.pdf), revision: operation, updatedAt };
  const ordered = [current, ...reports.filter(({ slug }) => slug !== report.slug)]
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));
  const [en, af, feed, sitemap, llms] = await Promise.all(
    [EN_INDEX, AF_INDEX, FEED, SITEMAP, DISCOVERY].map((name) => git.read(name, head)),
  );
  const stamps = { "styles.css": stampFrom(en, "styles.css"), "main.js": stampFrom(en, "main.js") };
  const latestFeed = feed.replace(/<updated>([^<]+)<\/updated>/, (entry, timestamp) =>
    new Date(timestamp) < new Date(updatedAt) ? `<updated>${updatedAt}</updated>` : entry);
  const updatedSitemap = replaceRegion(sitemapDates(sitemap, updatedAt.slice(0, 10)), "af-editions", afSitemapEntries(ordered));
  const content = {
    [path]: renderReport(current, renderBody(body, current.title), stamps),
    [sourcePath(report.slug)]: `${body}\n`,
    [RECORDS]: `${JSON.stringify(ordered, null, 2)}\n`,
    [EN_INDEX]: replaceRegion(en, REGION, listReports(ordered, "en")),
    [AF_INDEX]: replaceRegion(af, REGION, listReports(ordered, "af")),
    [FEED]: replaceRegion(latestFeed, REGION, feedEntries(ordered)),
    [SITEMAP]: replaceRegion(updatedSitemap, REGION, sitemapEntries(ordered)),
    [DISCOVERY]: replaceRegion(llms, REGION, llmsEntries(ordered)),
  };
  const tree = Object.entries(content).map(([path, content]) => ({ path, content, type: "blob", mode: "100644" }));
  if (pdf) tree.push({ path: pdfPath(report.slug), sha: await pdfBlob(git, pdf), type: "blob", mode: "100644" });

  const treeId = await git.tree(baseTree, tree);
  const sha = await git.commit(head, treeId, `${existing ? "Update" : "Publish"} research report: ${report.slug}`);
  try {
    await git.advance(sha);
  } catch (error) {
    if (error instanceof GitHubError && [409, 422].includes(error.status) && (await git.head()) !== head) {
      throw new PublishConflict("Another site update landed while you were publishing. Retry with this draft.");
    }
    throw error;
  }
  return { report: current, sha };
}
