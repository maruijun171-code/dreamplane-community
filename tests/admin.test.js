import test from "node:test";
import assert from "node:assert/strict";
import {renderMarkdown} from "../lib/markdown.js";
import {verifyAccess} from "../lib/access.js";
import {validatePost, publish} from "../lib/publish.js";
import {articlePage, updateIndex, sitemap} from "../lib/site.js";
import {onRequest} from "../functions/admin/api.js";

const old = [{slug:"first-steps", title:"第一篇", category:"电脑技术", summary:"简介", date:"2026-12-30"}];
const input = {slug:"new-post", isNew:true, title:"新文章", category:"网络知识", summary:"简介", markdown:"## 标题\n\n正文", files:[]};

test("Markdown escapes HTML and rejects unsafe links", () => {
  const html = renderMarkdown('## 标题\n\n<script>alert(1)</script>\n\n[坏](javascript:alert) **加粗**\n\n- 一\n- 二');
  assert.match(html, /<h2>标题<\/h2>/);
  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /href="javascript:/);
  assert.match(html, /<strong>加粗<\/strong>/);
  assert.match(html, /<ul><li>一<\/li><li>二<\/li><\/ul>/);
  assert.match(renderMarkdown("![流程](/assets/dns-flow.svg)"), /<img src=/);
  assert.doesNotMatch(renderMarkdown("![坏](data:text/html,test)"), /<img/);
});

test("rejects invalid posts, duplicate slugs and disguised images", () => {
  assert.throws(() => validatePost({...input, slug:"../escape"}, old));
  assert.throws(() => validatePost({...input, slug:"first-steps"}, old));
  assert.throws(() => validatePost({...input, category:"其他"}, old));
  assert.throws(() => validatePost({...input, files:[{id:"123e4567-e89b-42d3-a456-426614174000",ext:"png",data:btoa("<script>")}]}, old));
  const file = {id:"123e4567-e89b-42d3-a456-426614174000",ext:"bin",data:btoa("file")};
  const result = validatePost({...input, markdown:"[文件](/assets/downloads/" + file.id + ".bin)", files:[file]}, old);
  assert.equal(result.files[0].path, "assets/downloads/" + file.id + ".bin");
});

test("publication updates the page, catalog, index and sitemap together", async () => {
  let commit;
  const repo = {
    head:async () => ({sha:"head", tree:"tree"}),
    read:async path => path === "content/articles.json" ? JSON.stringify(old) :
      '<div><!-- managed-articles:start -->old<!-- managed-articles:end --></div>',
    commit:async (...args) => { commit = args; return "newsha"; }
  };
  assert.equal(await publish(repo, input), "newsha");
  const [, files] = commit;
  assert.equal(JSON.parse(files["content/articles.json"])[0].slug, "new-post");
  assert.match(files["articles/new-post.html"], /<h2>标题<\/h2>/);
  assert.match(files["index.html"], /articles\/new-post.html/);
  assert.match(files["sitemap.xml"], /guide\.dreamplane\.vip\/articles\/new-post.html/);
  assert.throws(() => updateIndex("missing markers", old));
  assert.match(sitemap(old), /first-steps.html/);
  assert.match(articlePage(old[0], "<img src=x>"), /&lt;img/);
});

test("API fails closed when configuration is missing", async () => {
  const response = await onRequest({request:new Request("https://guide.dreamplane.vip/admin/api"),env:{}});
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
});