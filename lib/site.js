import {escapeHtml as esc, renderMarkdown} from "./markdown.js";

export const categories = ["电脑技术", "网络知识", "工具资源", "学习成长"];
export const origin = "https://guide.dreamplane.vip";
const icons = {"电脑技术":["terminal","⌘_"],"网络知识":["network","◎"],"工具资源":["tools","⌁"],"学习成长":["network","✳"]};
export const validSlug = slug => typeof slug === "string" && /^[a-z0-9][a-z0-9-]{0,79}$/.test(slug);

export function articlePage(post, markdown) {
  return '<!doctype html>\n<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="description" content="' + esc(post.summary) + '"><title>' + esc(post.title) + ' — DreamPlane</title>' +
    '<link rel="canonical" href="' + origin + '/articles/' + post.slug + '.html"><link rel="stylesheet" href="../styles.css">' +
    '<style>.reading{max-width:780px;margin:auto;padding:65px 24px 100px}.back,.body a{color:var(--cyan)}.reading h1{font-size:clamp(32px,5vw,48px);line-height:1.4;letter-spacing:0}.byline{font-size:12px;color:#8290aa}.body{font-size:15px;line-height:2;color:#c2cadd}.body h2,.body h3{color:#f2f5ff;margin-top:32px}.body img{max-width:100%;height:auto}.body li{padding:4px 0}</style></head><body>' +
    '<header class="header"><a class="brand" href="../index.html">DREAM<span>PLANE</span><small>KNOWLEDGE COMMUNITY</small></a><a class="cta" href="../index.html">返回首页 ↗</a></header>' +
    '<main class="reading"><a class="back" href="../index.html#latest">← 返回知识库</a><h1>' + esc(post.title) + '</h1>' +
    '<div class="byline">' + esc(post.category) + ' · ' + esc(post.date) + '</div><div class="body">' + renderMarkdown(markdown) + '</div></main>' +
    '<footer class="wrap footer"><span>© DREAMPLANE. KEEP EXPLORING.</span><a href="../index.html">BACK TO HOME ↑</a></footer></body></html>\n';
}

export function updateIndex(html, posts) {
  const start = "<!-- managed-articles:start -->", end = "<!-- managed-articles:end -->";
  const a = html.indexOf(start), b = html.indexOf(end);
  if (a < 0 || b < a) throw new Error("首页缺少文章区域");
  const cards = posts.map(post => {
    const [style, icon] = icons[post.category];
    return '<article class="article" data-category="' + esc(post.category) + '"><div class="thumb ' + style + '">' + icon +
      '</div><div class="article-info"><small>' + esc(post.category) + '</small><h3><a href="articles/' + post.slug + '.html">' +
      esc(post.title) + '</a></h3><p>' + esc(post.summary) + '</p><footer><span>' + esc(post.date.replace(/-/g, ".")) +
      '</span><span>↗</span></footer></div></article>';
  }).join("\n");
  let result = html.slice(0, a + start.length) + "\n" + cards + "\n" + html.slice(b);
  const featureStart = "<!-- managed-feature:start -->", featureEnd = "<!-- managed-feature:end -->";
  const f = result.indexOf(featureStart), g = result.indexOf(featureEnd), featured = posts.find(p => p.slug === "first-steps");
  if (f >= 0 && g > f && featured) {
    const copy = '<span class="tag">入门指南</span><h3>' + esc(featured.title) + '</h3><p>' + esc(featured.summary) +
      '</p><a class="link" href="articles/first-steps.html">阅读完整指南 ↗</a>';
    result = result.slice(0, f + featureStart.length) + copy + result.slice(g);
  }
  return result;
}

export function sitemap(posts) {
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    ['/', ...posts.map(p => '/articles/' + p.slug + '.html')].map(path => '  <url><loc>' + origin + path + '</loc></url>').join("\n") +
    '\n</urlset>\n';
}