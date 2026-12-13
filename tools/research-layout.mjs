import { escapeHtml as h, originalAfEditions, pagePath, renderPage, sections, SITE } from "./site-layout.mjs";

export const RECORDS = "content/research.json";
export const researchPath = (slug) => `research-${slug}.html`;
// Public URL path (no extension): Cloudflare Pages redirects the .html form.
export const researchUrl = (slug) => `research-${slug}`;
export const sourcePath = (slug) => `content/research/${slug}.md`;
export const pdfPath = (slug) => `papers/${slug}.pdf`;

function formattedDate(value, lang) {
  return new Intl.DateTimeFormat(lang === "af" ? "af-ZA" : "en-ZA", {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  }).format(new Date(value));
}

export function listReports(reports, lang) {
  const af = lang === "af";
  return reports.map((report) => {
    const { slug, date, title, summary, afTitle, afSummary, pdf } = report;
    const pdfLabel = af ? "Laai PDF af (Engels)" : "Download PDF";
    return `<article class="card resource-card reveal">
  <div class="res-meta"><time class="res-date" datetime="${h(date)}">${formattedDate(date, lang)}</time></div>
  <h3${af && !afTitle ? ' lang="en"' : ""}>${h(af && afTitle ? afTitle : title)}</h3>
  <p${af && !afSummary ? ' lang="en"' : ""}>${h(af && afSummary ? afSummary : summary)}</p>
  <div class="report-links">
    <a class="res-link" href="/${researchUrl(slug)}"${af ? ' hreflang="en"' : ""}>${af ? "Lees verslag (Engels)" : "Read report"} <span aria-hidden="true">&rarr;</span></a>${pdf ? `
    <a class="res-link" href="/${pdfPath(slug)}" download>${pdfLabel} <span aria-hidden="true">&darr;</span></a>` : ""}
  </div>
</article>`;
  }).join("\n");
}

export function feedEntries(reports) {
  return [...reports].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map(({ slug, title, summary, author, date, updatedAt, pdf }) => {
    const href = SITE + "/" + researchUrl(slug);
    return `<entry>
  <title>${h(title)}</title>
  <link href="${href}" />
  <id>${href}</id>
  <published>${date}T00:00:00+02:00</published>
  <updated>${updatedAt}</updated>
  <author><name>${h(author)}</name></author>
  <summary>${h(summary)}</summary>${pdf ? `
  <link rel="enclosure" type="application/pdf" href="${SITE}/${pdfPath(slug)}" />` : ""}
</entry>`;
  }).join("\n");
}

export function sitemapEntries(reports) {
  return reports.flatMap(({ slug, updatedAt, pdf }) => {
    const paths = [researchUrl(slug)];
    if (pdf) paths.push(pdfPath(slug));
    return paths.map((path) => `<url>
  <loc>${SITE}/${path}</loc>
  <lastmod>${updatedAt.slice(0, 10)}</lastmod>
</url>`);
  }).join("\n");
}

export function afSitemapEntries(reports) {
  const latest = reports.reduce((date, { updatedAt }) => updatedAt > date ? updatedAt : date, "").slice(0, 10);
  return sections.filter(([page]) => !originalAfEditions.has(page)).map(([page]) => {
    const loc = `<loc>${SITE}${pagePath(page, "af")}</loc>`;
    if (page === "research" && latest) return `<url>\n  ${loc}\n  <lastmod>${latest}</lastmod>\n</url>`;
    return `<url>${loc}</url>`;
  }).join("\n");
}

export function llmsEntries(reports) {
  return reports.map(({ slug, title }) => {
    const label = h(title).replace(/[\\\[\]]/g, "\\$&");
    return `- [${label}](${SITE}/${researchUrl(slug)})`;
  }).join("\n");
}

export function renderReport(report, bodyHtml, stamps) {
  const { slug, title, author, summary, date, updatedAt, pdf, sourceUrl } = report;
  const page = `research-${slug}`;
  const structured = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    url: `${SITE}/${researchUrl(slug)}`,
    headline: title,
    description: summary,
    author: { "@type": "Person", name: author },
    publisher: { "@type": "Organization", name: "Cyber Sec", url: SITE },
    datePublished: date,
    dateModified: updatedAt,
    inLanguage: "en",
  };
  if (pdf) structured.associatedMedia = {
    "@type": "MediaObject", contentUrl: `${SITE}/${pdfPath(slug)}`, encodingFormat: "application/pdf",
  };
  const details = [
    pdf && `<a class="btn btn-primary" href="/${pdfPath(slug)}" download>Download PDF <span aria-hidden="true">&darr;</span></a>`,
    sourceUrl && `<a class="btn btn-ghost" href="${h(sourceUrl)}">Research source <span aria-hidden="true">&rarr;</span></a>`,
  ].filter(Boolean);
  const main = `  <article class="published-report">
    <header class="page-hero">
      <div class="wrap">
        <nav aria-label="Breadcrumb"><ol class="breadcrumb">
          <li><a href="/">Home</a></li><li><a href="/research">Research</a></li><li aria-current="page">Report</li>
        </ol></nav>
        <h1>${h(title)}</h1>
        <div class="res-meta"><span>${h(author)}</span><time datetime="${date}">${formattedDate(date, "en")}</time></div>
        <p class="page-sub">${h(summary)}</p>${details.length ? `
        <div class="hero-cta">${details.join("\n          ")}</div>` : ""}
      </div>
    </header>${bodyHtml ? `
    <div class="wrap">
      <div class="report-prose">
${bodyHtml}
      </div>
    </div>` : ""}
  </article>`;

  return renderPage({
    page, title, description: summary, main, stamps,
    extraHead: `<script type="application/ld+json">${JSON.stringify(structured).replaceAll("<", "\\u003c")}</script>`,
  });
}
