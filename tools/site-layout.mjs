export const SITE = "https://cybersec.org.za";
export const MIRROR = "https://s-b-repo.github.io";
export const THEME = "#08111f";

export const sections = [
  ["index", "Home", "Tuis"],
  ["services", "Services", "Dienste"],
  ["store", "Store", "Winkel"],
  ["tools", "Tools", "Gereedskap"],
  ["about", "About", "Oor ons"],
  ["resources", "Resources", "Hulpbronne"],
  ["research", "Research", "Navorsing"],
  ["learning", "Learning", "Leer"],
  ["facts", "Facts", "Feite"],
  ["contact", "Contact", "Kontak"],
];
export const originalAfEditions = new Set(["index", "services", "contact"]);

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

export function pagePath(page, lang = "en") {
  // Cloudflare Pages 308-redirects /page.html to /page, so canonical URLs and links use the extensionless form.
  return (lang === "af" ? "/af/" : "/") + (page === "index" ? "" : page);
}

export function hasEdition(page) {
  return sections.some(([key]) => key === page);
}

function parentSection(page) {
  if (hasEdition(page)) return page;
  if (page.startsWith("article-")) return "resources";
  if (page.startsWith("research-")) return "research";
  if (page.startsWith("store-")) return "store";
  if (page.startsWith("learning-")) return "learning";
  return "index";
}

export function alternateLinks(page) {
  const en = SITE + pagePath(page);
  const alternates = [["en", en], ["en-ZA", en]];
  if (hasEdition(page)) alternates.push(["af", SITE + pagePath(page, "af")]);
  alternates.push(["x-default", en]);
  return alternates.map(([lang, href]) => `<link rel="alternate" hreflang="${lang}" href="${href}" />`).join("\n");
}

export function header(page, lang) {
  const af = lang === "af";
  const section = parentSection(page);
  const current = (key) => {
    if (key === page) return ' aria-current="page"';
    return key === section && key !== "index" ? ' aria-current="location"' : "";
  };
  const links = sections.map(([key, en, afr]) => {
    const cta = key === "contact";
    const label = cta ? (af ? "Kom in kontak" : "Get in touch") : (af ? afr : en);
    return `      <a href="${pagePath(key, lang)}"${cta ? ' class="nav-cta"' : ""}${current(key)}>${label}</a>`;
  }).join("\n");
  const afLabel = hasEdition(page) ? "Afrikaans" : `Afrikaans (${sections.find(([key]) => key === section)[1]} overview)`;

  return `<header class="site-header">
  <div class="wrap header-inner">
    <a class="brand" href="${pagePath("index", lang)}" aria-label="Cyber Sec, ${af ? "tuis" : "home"}">
      <span class="brand-mark" aria-hidden="true"><canvas id="globe-canvas" width="44" height="44"></canvas></span>
      <span class="brand-text">CYBER<i>SEC</i></span>
    </a>
    <nav class="nav" aria-label="${af ? "Hoofkieslys" : "Primary"}">
${links}
    </nav>
    <div class="header-actions">
      <nav class="lang-switch" aria-label="${af ? "Taal" : "Language"}">
        <a href="${pagePath(page)}" hreflang="en" aria-label="English"${af ? "" : ' aria-current="true"'}>EN</a>
        <a href="${pagePath(section, "af")}" hreflang="af" aria-label="${afLabel}"${hasEdition(page) ? "" : ` title="${afLabel}"`}${af ? ' aria-current="true"' : ""}>AF</a>
      </nav>
      <details class="mobile-menu">
        <summary class="nav-toggle" aria-controls="mobile-nav">
          <span aria-hidden="true"></span><span aria-hidden="true"></span><span aria-hidden="true"></span>
          <span class="sr-only">${af ? "Hoofkieslys" : "Primary menu"}</span>
        </summary>
        <nav class="mobile-nav" id="mobile-nav" aria-label="${af ? "Hoofkieslys" : "Primary"}">
          <div class="wrap mobile-nav-inner">
${links.replace(/^ {6}/gm, "            ")}
          </div>
        </nav>
      </details>
    </div>
  </div>
</header>`;
}

export function footer(lang) {
  const af = lang === "af";
  const links = sections.map(([key, en, afr]) => (
    `      <a href="${pagePath(key, lang)}">${af ? afr : en}</a>`
  )).join("\n");

  return `<footer class="site-footer">
  <div class="wrap footer-inner">
    <div class="footer-brand">
      <span class="brand-text">CYBER<i>SEC</i></span>
      <p>${af ? "Kode-oudits en verharding, kwesbaarheidsnavorsing, verskaffertoetsing en opsporingsingenieurswese." : "Code auditing and hardening, vulnerability research, vendor testing and detection engineering."}</p>
    </div>
    <nav class="footer-nav" aria-label="${af ? "Voetskrif" : "Footer"}">
${links}
    </nav>
    <div class="footer-meta">
      <a href="mailto:stephan@cybersec.org.za">stephan@cybersec.org.za</a>
      <a href="/.well-known/security.txt">security.txt</a>
      <span>&copy; <span id="year">2026</span> Cyber Sec. ${af ? "Slegs gemagtigde toetsing." : "Authorized testing only."}</span>
    </div>
  </div>
</footer>`;
}

export function renderPage({ page, lang = "en", title, description, main, stamps, extraHead = "" }) {
  const af = lang === "af";
  const canonical = SITE + pagePath(page, lang);
  const fullTitle = escapeHtml(`${title} | Cyber Sec`);
  const summary = escapeHtml(description);

  return `<!doctype html>
<html lang="${af ? "af" : "en-ZA"}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self' https://formspree.io https://api.web3forms.com https://cloudflareinsights.com; form-action 'self' https://formspree.io https://api.web3forms.com; base-uri 'none'; object-src 'none'; upgrade-insecure-requests" />
<meta name="referrer" content="strict-origin-when-cross-origin" />
<title>${fullTitle}</title>
<meta name="description" content="${summary}" />
<meta name="theme-color" content="${THEME}" />
<link rel="canonical" href="${canonical}" />
${alternateLinks(page)}
<meta property="og:type" content="website" />
<meta property="og:locale" content="${af ? "af_ZA" : "en_ZA"}" />
<meta property="og:title" content="${fullTitle}" />
<meta property="og:description" content="${summary}" />
<meta property="og:url" content="${canonical}" />
<meta property="og:image" content="${SITE}/assets/og-image.png" />
<meta name="twitter:card" content="summary_large_image" />
<link rel="alternate" type="application/atom+xml" title="Cyber Sec Articles Feed" href="${SITE}/feed.xml" />
<link rel="preload" as="font" type="font/woff2" href="/assets/fonts/ibmplexsans-var.woff2" crossorigin />
<link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-32.png" />
<link rel="stylesheet" href="/assets/styles.css?v=${stamps["styles.css"]}" />${extraHead ? `\n${extraHead}` : ""}
</head>
<body id="top">
<a class="skip-link" href="#main">${af ? "Slaan oor na inhoud" : "Skip to content"}</a>
<div class="bg-grid" aria-hidden="true"></div>
${header(page, lang)}
<main id="main">
${main}
</main>
${footer(lang)}
<a class="to-top" href="#top" aria-label="${af ? "Terug na bo" : "Back to top"}">&uarr;</a>
<script src="/assets/main.js?v=${stamps["main.js"]}" defer></script>
</body>
</html>
`;
}

export function region(name, content) {
  return `<!-- ${name}:start -->\n${content ? `${content}\n` : ""}<!-- ${name}:end -->`;
}

export function replaceRegion(text, name, content) {
  const start = `<!-- ${name}:start -->`;
  const end = `<!-- ${name}:end -->`;
  const first = text.indexOf(start);
  const last = text.indexOf(end, first + start.length);
  if (first < 0 || last < 0 || text.indexOf(start, first + start.length) >= 0 || text.indexOf(end) !== last) {
    throw new Error(`Expected one ${name} region`);
  }
  const indent = text.slice(text.lastIndexOf("\n", first - 1) + 1, first);
  return text.slice(0, first) + region(name, content).replace(/\n/g, `\n${indent}`) + text.slice(last + end.length);
}
