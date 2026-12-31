export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function safeUrl(value, image) {
  if (value === "/assets/dns-flow.svg") return image;
  if (/^\/assets\/downloads\/[0-9a-f-]{36}\.bin$/.test(value)) return !image;
  if (/^\/assets\/uploads\/[0-9a-f-]{36}\.(png|jpg|gif|webp|avif|bin)$/.test(value)) {
    return !image || !value.endsWith(".bin");
  }
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch { return false; }
}

function inline(text) {
  const pattern = /(!?)\[([^\]\n]{1,200})\]\(([^)\s]+)\)|\*\*([^*\n]+)\*\*/g;
  let result = "", last = 0;
  for (const match of text.matchAll(pattern)) {
    result += escapeHtml(text.slice(last, match.index));
    if (match[4]) result += "<strong>" + escapeHtml(match[4]) + "</strong>";
    else if (safeUrl(match[3], !!match[1])) {
      const label = escapeHtml(match[2]), url = escapeHtml(match[3]);
      result += match[1] ? '<img src="' + url + '" alt="' + label + '">' :
        '<a href="' + url + '" rel="noopener noreferrer"' + (match[3].startsWith("/assets/downloads/") ? ' download="' + label + '"' : "") + '>' + label + '</a>';
    } else result += escapeHtml(match[0]);
    last = match.index + match[0].length;
  }
  return result + escapeHtml(text.slice(last));
}

export function renderMarkdown(markdown) {
  const lines = String(markdown).replace(/\r\n?/g, "\n").split("\n");
  const output = [];
  let paragraph = [], list = "", items = [];
  function flushParagraph() {
    if (paragraph.length) output.push("<p>" + paragraph.map(inline).join("<br>") + "</p>");
    paragraph = [];
  }
  function flushList() {
    if (list) output.push("<" + list + ">" + items.map(x => "<li>" + inline(x) + "</li>").join("") + "</" + list + ">");
    list = ""; items = [];
  }
  for (const line of lines) {
    const heading = /^(#{2,3})\s+(.+)$/.exec(line);
    const item = /^\s*(?:([-*])|\d+\.)\s+(.+)$/.exec(line);
    if (!line.trim()) { flushParagraph(); flushList(); }
    else if (heading) {
      flushParagraph(); flushList();
      const tag = "h" + heading[1].length;
      output.push("<" + tag + ">" + inline(heading[2]) + "</" + tag + ">");
    } else if (item) {
      flushParagraph();
      const type = item[1] ? "ul" : "ol";
      if (list && list !== type) flushList();
      list = type; items.push(item[2]);
    } else { flushList(); paragraph.push(line); }
  }
  flushParagraph(); flushList();
  return output.join("\n");
}