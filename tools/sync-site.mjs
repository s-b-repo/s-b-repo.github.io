import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { renderEditions } from "./af-editions.mjs";
import { afSitemapEntries, feedEntries, listReports, llmsEntries, RECORDS, sitemapEntries } from "./research-layout.mjs";
import { alternateLinks, footer, header, pagePath, replaceRegion, sections, SITE, THEME } from "./site-layout.mjs";

export async function syncSite(root, check) {
  const read = (path) => readFile(join(root, path), "utf8");
  const reports = JSON.parse(await read(RECORDS));
  const files = await readdir(root);
  const names = ["styles.css", "main.js", "rates.js"];
  const stamps = Object.fromEntries(await Promise.all(names.map(async (name) => {
    const content = await readFile(join(root, "assets", name));
    return [name, createHash("sha256").update(content).digest("hex").slice(0, 8)];
  })));
  const generated = new Map(renderEditions(reports, stamps));
  const changed = [];

  async function sameOrWrite(path, value) {
    const existing = await read(path).catch((error) => {
      if (error.code === "ENOENT") return null;
      throw error;
    });
    if (existing === value) return;
    changed.push(path);
    if (!check) await writeFile(join(root, path), value);
  }

  function refreshPage(source, page, lang) {
    let result = source
      .replace(/<header class="site-header"(?: id="top")?>[\s\S]*?<\/header>/, () => header(page, lang))
      .replace(/^<body>/m, '<body id="top">')
      .replace(/<footer class="site-footer">[\s\S]*?<\/footer>/, () => footer(lang))
      .replace(/(<meta name="theme-color" content=")[^"]+/, `$1${THEME}`)
      .replace(/^<link rel="alternate" hreflang="[^"]+"[^\n]*\n/gm, "")
      .replace(/^<link rel="canonical"[^\n]*\n/m, (canonical) => canonical + alternateLinks(page) + "\n")
      .replace(/^<div class="(?:grain|scanlines)" aria-hidden="true"><\/div>\n/gm, "")
      .replace(/(<(?:link|script)\b[^>]*?\b(?:href|src)=)(["'])(\/?assets\/)(styles\.css|main\.js|rates\.js)(?:\?v=[0-9a-f]+)?\2/g,
        (_, tag, quote, prefix, name) => `${tag}${quote}${prefix}${name}?v=${stamps[name]}${quote}`);

    if (page !== "index") result = result.replace(/^<canvas id="bg-canvas"[^\n]*\n/m, "");
    if (page === "research" && lang === "en") result = replaceRegion(result, "published-research", listReports(reports, lang));
    return result;
  }

  for (const path of files.filter((file) => file.endsWith(".html"))) {
    await sameOrWrite(path, refreshPage(await read(path), basename(path, ".html"), "en"));
  }
  for (const [page] of sections) {
    const path = `af/${page}.html`;
    let value = generated.get(page);
    if (!value) {
      value = await read(path);
      // The original Afrikaans pages predate the other editions. Update their in-content section links.
      value = value.replace(/<main\b[\s\S]*?<\/main>/, (main) => {
        for (const [section] of sections) {
          if (section !== "index") main = main.replaceAll(`href="/${section}"`, `href="${pagePath(section, "af")}"`);
        }
        return main;
      });
      value = refreshPage(value, page, "af");
    }
    await sameOrWrite(path, value);
  }

  const sitemap = await read("sitemap.xml");
  await sameOrWrite("sitemap.xml", replaceRegion(replaceRegion(sitemap, "af-editions", afSitemapEntries(reports)), "published-research", sitemapEntries(reports)));
  await sameOrWrite("feed.xml", replaceRegion(await read("feed.xml"), "published-research", feedEntries(reports)));
  const links = sections.map(([page, en, af]) => `- [${af} (${en})](${SITE}${pagePath(page, "af")})`).join("\n");
  const llms = replaceRegion(await read("llms.txt"), "af-editions", links);
  await sameOrWrite("llms.txt", replaceRegion(llms, "published-research", llmsEntries(reports)));
  return changed;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const check = process.argv.includes("--check");
  const changed = await syncSite(root, check);
  if (check && changed.length) {
    console.error(`Run node tools/sync-site.mjs to refresh:\n${changed.join("\n")}`);
    process.exitCode = 1;
  } else {
    console.log(changed.length ? `Updated ${changed.length} site files` : "Site layout and metadata are current");
  }
}
