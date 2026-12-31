const repo = "https://api.github.com/repos/maruijun171-code/dreamplane-community";
const decoder = new TextDecoder();
export class RepositoryError extends Error {
  constructor(status) { super("GitHub request failed"); this.status = status; }
}
export function repository(token, fetcher = fetch) {
  async function request(path, method = "GET", body) {
    const response = await fetcher(repo + path, {
      method, headers: {
        "Authorization": "Bearer " + token, "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "DreamPlane-Admin",
        ...(body ? {"Content-Type":"application/json"} : {})
      }, ...(body ? {body: JSON.stringify(body)} : {})
    });
    if (!response.ok) throw new RepositoryError(response.status);
    return response.json();
  }
  async function head() {
    const ref = await request("/git/ref/heads/main");
    const commit = await request("/git/commits/" + ref.object.sha);
    return {sha: ref.object.sha, tree: commit.tree.sha};
  }
  async function read(path, ref) {
    const file = await request("/contents/" + path + "?ref=" + encodeURIComponent(ref));
    if (file.encoding !== "base64" || typeof file.content !== "string") throw new Error("文件不可读取");
    return decoder.decode(Uint8Array.from(atob(file.content.replace(/\s/g, "")), c => c.charCodeAt(0)));
  }
  async function commit(base, textFiles, uploads, message) {
    const entries = Object.entries(textFiles).map(([path, content]) => ({path, mode:"100644", type:"blob", content}));
    for (const file of uploads) {
      const blob = await request("/git/blobs", "POST", {content:file.data, encoding:"base64"});
      entries.push({path:file.path, mode:"100644", type:"blob", sha:blob.sha});
    }
    const tree = await request("/git/trees", "POST", {base_tree:base.tree, tree:entries});
    const created = await request("/git/commits", "POST", {message, tree:tree.sha, parents:[base.sha]});
    await request("/git/refs/heads/main", "PATCH", {sha:created.sha, force:false});
    return created.sha;
  }
  return {head, read, commit};
}