import {renderMarkdown} from "../lib/markdown.js";

const $ = id => document.getElementById(id);
const status = $("status"), workspace = $("workspace"), form = $("editor");
let posts = [], current = null, isNew = false, dirty = false, pending = [];
const maxBytes = 10 * 1024 * 1024;

async function api(url, options) {
  const response = await fetch(url, {credentials:"same-origin", ...options});
  let data;
  try { data = await response.json(); } catch { throw new Error("请先通过 Cloudflare Access 登录"); }
  if (!response.ok) throw new Error(data.error || "操作失败");
  return data;
}

function showError(error) { status.textContent = error.message; }
function canSwitch() { return !dirty || confirm("当前修改尚未发布，确定离开吗？"); }
function list() {
  $("posts").replaceChildren();
  for (const post of posts) {
    const button = document.createElement("button");
    button.type = "button"; button.textContent = post.title;
    button.addEventListener("click", () => { if (canSwitch()) openPost(post.slug).catch(showError); });
    $("posts").append(button);
  }
}
function fileList() {
  $("files").replaceChildren();
  for (const file of pending) {
    const row = document.createElement("div");
    row.textContent = file.name;
    const remove = document.createElement("button");
    remove.type = "button"; remove.textContent = "移除";
    remove.onclick = () => {
      pending = pending.filter(f => f.id !== file.id);
      $("markdown").value = $("markdown").value.split("\n").filter(line => !line.includes(file.path)).join("\n");
      dirty = true; fileList();
    };
    row.append(remove); $("files").append(row);
  }
}
function setEditor(post, markdown, fresh) {
  current = post.slug; isNew = fresh; dirty = false; pending = [];
  $("title").value = post.title; $("category").value = post.category;
  $("summary").value = post.summary; $("markdown").value = markdown;
  $("previewBody").hidden = true; fileList();
}
async function openPost(slug) {
  const data = await api("/admin/api?slug=" + encodeURIComponent(slug));
  setEditor(data.post, data.markdown, false);
  status.textContent = "正在编辑已有文章。";
}
async function load() {
  const data = await api("/admin/api");
  posts = data.posts; list(); workspace.hidden = false;
  if (posts.length) await openPost(posts[0].slug);
  else newPost();
}
function newPost() {
  setEditor({slug:"post-" + crypto.randomUUID(), title:"", category:"电脑技术", summary:""}, "", true);
  status.textContent = "正在创建新文章。";
  $("title").focus();
}
$("new").onclick = () => { if (canSwitch()) newPost(); };
form.addEventListener("input", () => { dirty = true; });
for (const button of document.querySelectorAll("[data-wrap]")) {
  button.onclick = () => {
    const area = $("markdown"), start = area.selectionStart, end = area.selectionEnd, mark = button.dataset.wrap;
    const selected = area.value.slice(start, end);
    area.setRangeText(mark === "**" ? mark + (selected || "文字") + mark : mark + selected, start, end, "end");
    area.focus(); dirty = true;
  };
}
$("preview").onclick = () => {
  $("previewBody").innerHTML = renderMarkdown($("markdown").value);
  $("previewBody").hidden = !$("previewBody").hidden;
};
function base64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(binary);
}
$("chooseFile").onclick = () => $("upload").click();
$("upload").onchange = async event => {
  const selected = Array.from(event.target.files);
  event.target.value = "";
  const total = pending.reduce((sum, f) => sum + f.size, 0) + selected.reduce((sum, f) => sum + f.size, 0);
  if (total > maxBytes || pending.length + selected.length > 12) {
    status.textContent = "最多上传 12 个文件，本次总大小不能超过 10 MB。"; return;
  }
  const types = {"image/png":"png","image/jpeg":"jpg","image/gif":"gif","image/webp":"webp","image/avif":"avif"};
  try {
    for (const file of selected) {
      if (!file.size) throw new Error("不能上传空文件");
      const id = crypto.randomUUID(), ext = types[file.type] || "bin";
      const path = "/assets/" + (ext === "bin" ? "downloads/" : "uploads/") + id + "." + ext;
      const name = file.name.replace(/[\]\r\n]/g, "_").slice(0, 180) || "文件";
      const data = base64(await file.arrayBuffer());
      pending.push({id, ext, data, path, name, size:file.size});
      $("markdown").value += "\n\n" + (ext === "bin" ? "" : "!") + "[" + name + "](" + path + ")\n";
      dirty = true;
    }
    fileList(); status.textContent = "文件已加入正文，发布后公开。";
  } catch (error) { fileList(); showError(error); }
};
form.onsubmit = async event => {
  event.preventDefault();
  $("publish").disabled = true;
  status.textContent = "正在提交到 GitHub…";
  try {
    await api("/admin/api", {method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify({slug:current, isNew, title:$("title").value, category:$("category").value,
        summary:$("summary").value, markdown:$("markdown").value,
        files:pending.map(({id, ext, data}) => ({id, ext, data}))})});
    const published = current;
    dirty = false; pending = []; isNew = false;
    const data = await api("/admin/api"); posts = data.posts; list();
    await openPost(published);
    status.textContent = "已提交发布，Cloudflare 正在自动部署。";
  } catch (error) { showError(error); }
  finally { $("publish").disabled = false; }
};
window.addEventListener("beforeunload", event => { if (dirty) { event.preventDefault(); event.returnValue = ""; } });
async function start() {
  try { await load(); $("login").hidden = true; }
  catch { $("login").hidden = false; status.textContent = "请使用管理员密钥登录。"; }
}
$("login").onsubmit = async event => {
  event.preventDefault();
  try {
    await api("/admin/session", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password:$("password").value})});
    $("password").value = ""; await start();
  } catch (error) { showError(error); }
};
$("logout").onclick = async event => {
  event.preventDefault();
  if (!canSwitch()) return;
  try {
    await api("/admin/session", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({logout:true})});
    dirty = false; location.reload();
  } catch (error) { showError(error); }
};
start();