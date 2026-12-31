import {categories, validSlug, updateIndex, articlePage, sitemap} from "./site.js";

const extensions = ["png", "jpg", "gif", "webp", "avif", "bin"];
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const maxBytes = 10 * 1024 * 1024;

function validImage(bytes, ext) {
  const starts = a => a.every((v, i) => bytes[i] === v);
  const ascii = (start, end) => String.fromCharCode(...bytes.slice(start, end));
  if (ext === "png") return starts([137,80,78,71,13,10,26,10]);
  if (ext === "jpg") return starts([255,216,255]);
  if (ext === "gif") return ["GIF87a","GIF89a"].includes(ascii(0,6));
  if (ext === "webp") return ascii(0,4) === "RIFF" && ascii(8,12) === "WEBP";
  if (ext === "avif") return ascii(4,8) === "ftyp" && ["avif","avis"].includes(ascii(8,12));
  return ext === "bin";
}

export function validatePost(input, existing) {
  if (!input || !validSlug(input.slug) || typeof input.isNew !== "boolean" ||
      typeof input.title !== "string" || !input.title.trim() || input.title.trim().length > 100 ||
      typeof input.summary !== "string" || !input.summary.trim() || input.summary.trim().length > 200 ||
      !categories.includes(input.category) || typeof input.markdown !== "string" ||
      !input.markdown.trim() || input.markdown.length > 100000 ||
      !Array.isArray(input.files) || input.files.length > 12) throw new Error("请检查文章内容和文件数量");
  const old = existing.find(p => p.slug === input.slug);
  if ((input.isNew && old) || (!input.isNew && !old)) throw new Error("文章状态已变化，请重新载入");
  const files = [], seen = new Set();
  let total = 0;
  for (const file of input.files) {
    if (!file || !uuid.test(file.id) || !extensions.includes(file.ext) ||
        typeof file.data !== "string" || !/^[A-Za-z0-9+/]*={0,2}$/.test(file.data) ||
        file.data.length > Math.ceil(maxBytes / 3) * 4 || seen.has(file.id)) throw new Error("文件格式无效");
    seen.add(file.id);
    let raw;
    try { raw = atob(file.data); } catch { throw new Error("文件内容无效"); }
    total += raw.length;
    if (!raw.length || total > maxBytes || !validImage(Uint8Array.from(raw, c => c.charCodeAt(0)), file.ext))
      throw new Error("文件类型无效或总大小超过 10 MB");
    const path = "assets/" + (file.ext === "bin" ? "downloads/" : "uploads/") + file.id + "." + file.ext;
    if (input.markdown.includes("/" + path)) files.push({path, data:file.data});
  }
  return {
    post:{slug:input.slug, title:input.title.trim(), summary:input.summary.trim(),
      category:input.category, date:old ? old.date : new Date().toISOString().slice(0,10)},
    files
  };
}

export async function publish(repo, input) {
  const base = await repo.head();
  const posts = JSON.parse(await repo.read("content/articles.json", base.sha));
  const {post, files} = validatePost(input, posts);
  const updated = input.isNew ? [post, ...posts] : posts.map(p => p.slug === post.slug ? post : p);
  const index = await repo.read("index.html", base.sha);
  const text = {
    "content/articles.json": JSON.stringify(updated, null, 2) + "\n",
    ["content/" + post.slug + ".md"]: input.markdown,
    ["articles/" + post.slug + ".html"]: articlePage(post, input.markdown),
    "index.html": updateIndex(index, updated),
    "sitemap.xml": sitemap(updated)
  };
  return repo.commit(base, text, files, "Publish article: " + post.slug);
}