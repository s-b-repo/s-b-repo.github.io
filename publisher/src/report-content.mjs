import MarkdownIt from "markdown-it";

export const MAX_BODY = 256 * 1024;
export const MAX_PDF = 10 * 1024 * 1024;
export const MAX_UPLOAD = MAX_BODY + MAX_PDF + 16 * 1024;

export const validSlug = (value) => typeof value === "string" && value.length <= 80 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
export const validRevision = (value) => typeof value === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);

const markdown = new MarkdownIt({ html: false }).disable("image");
markdown.validateLink = (url) => /^(?:https?:\/\/|#|\/(?![/\\]))/i.test(url);
markdown.renderer.rules.table_open = () => '<div class="table-scroll"><table>\n';
markdown.renderer.rules.table_close = () => '</table></div>\n';

export function renderBody(source, title = "") {
  if (!source.trim()) return "";
  const tokens = markdown.parse(source, {});
  if (tokens[0]?.type === "heading_open" && tokens[0].tag === "h1" && tokens[1].content.trim() === title) {
    tokens.splice(0, 3);
  }
  for (const token of tokens) {
    if (token.tag === "h1") token.tag = "h2";
    const alignment = /^text-align:(left|right|center)$/.exec(token.attrGet("style") || "");
    if (alignment) token.attrs = [["class", `align-${alignment[1]}`]];
  }
  return markdown.renderer.render(tokens, markdown.options, {});
}

export function makeSlug(title) {
  return title.normalize("NFKD").replace(/\p{Mark}/gu, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^[-]+|[-]+$/g, "").slice(0, 80).replace(/-+$/, "");
}

export function inferTitle(text, filename) {
  const heading = text.match(/^\s*#\s+([^\r\n]+?)\s*#*\s*$/m)?.[1];
  return (heading || filename.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ")).trim().slice(0, 160);
}

export function inferSummary(text) {
  const tokens = markdown.parse(text, {});
  const abstract = tokens.findIndex((token, index) => token.type === "heading_open" && /^abstract$/i.test(tokens[index + 1]?.content));
  const paragraph = tokens.findIndex((token, index) => index > abstract && token.type === "paragraph_open");
  const inline = paragraph >= 0 ? tokens[paragraph + 1] : null;
  const summary = (inline?.children || []).map((token) => token.content || (token.type.endsWith("break") ? " " : ""))
    .join("").replace(/\s+/gu, " ").trim();
  return summary.length > 700 ? `${summary.slice(0, 699)}…` : summary;
}

function field(value, label, max, optional = false) {
  const supplied = typeof value === "string" ? value.trim().replace(/\s+/gu, " ") : "";
  if ((!optional && !supplied) || supplied.length > max || /[\u0000-\u001f\u007f-\u009f\ufffe\uffff]/u.test(supplied)) {
    throw new Error(`${label} must contain ${optional ? "at most" : "1 to"} ${max} characters.`);
  }
  return supplied;
}

export function validateReport(input) {
  const title = field(input.title, "Title", 160);
  const author = field(input.author, "Author", 120);
  const summary = field(input.summary, "Summary", 700);
  const afTitle = field(input.afTitle, "Afrikaans title", 160, true);
  const afSummary = field(input.afSummary, "Afrikaans summary", 700, true);
  if (Boolean(afTitle) !== Boolean(afSummary)) throw new Error("Provide both Afrikaans fields or leave both blank.");
  if (!validSlug(input.slug)) throw new Error("Use up to 80 lowercase letters, numbers or hyphen-separated words for the URL.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || input.date < "1900-01-01") throw new Error("Choose a valid publication date.");
  const date = new Date(input.date);
  if (Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== input.date) throw new Error("Choose a valid publication date.");

  let sourceUrl = field(input.sourceUrl, "Source URL", 1024, true);
  if (sourceUrl) {
    const url = URL.canParse(sourceUrl) && new URL(sourceUrl);
    if (!url || url.protocol !== "https:" || url.username || url.password) throw new Error("Use an HTTPS URL for the research source.");
    sourceUrl = url.href;
  }
  return { title, author, slug: input.slug, date: input.date, summary, afTitle, afSummary, sourceUrl };
}

export function validateBody(body) {
  if (typeof body !== "string" || new TextEncoder().encode(body).length > MAX_BODY || body.includes("\0")) {
    throw new Error("Choose a UTF-8 Markdown or text file of 256 KiB or less.");
  }
  return body.replace(/\r\n?/g, "\n").trim();
}

export async function validatePdf(file) {
  if (!(file instanceof File) || file.size < 5 || file.size > MAX_PDF || (await file.slice(0, 5).text()) !== "%PDF-") {
    throw new Error("Choose a valid PDF of 10 MiB or less.");
  }
  return file;
}
