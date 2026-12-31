import {verifyAccess} from "../../lib/access.js";
import {repository, RepositoryError} from "../../lib/github.js";
import {publish} from "../../lib/publish.js";
import {origin, validSlug} from "../../lib/site.js";

const json = (data, status = 200) => Response.json(data, {
  status, headers:{"Cache-Control":"no-store", "X-Content-Type-Options":"nosniff"}
});

export async function onRequest({request, env}) {
  if (!env.GITHUB_TOKEN || !env.ADMIN_SECRET)
    return json({error:"管理员服务尚未配置"}, 503);
  if (!await verifyAccess(request, env)) return json({error:"请先登录管理员后台"}, 403);
  if (new URL(request.url).origin !== origin) return json({error:"请从正式域名访问后台"}, 403);
  const repo = repository(env.GITHUB_TOKEN);
  try {
    if (request.method === "GET") {
      const base = await repo.head();
      const posts = JSON.parse(await repo.read("content/articles.json", base.sha));
      const slug = new URL(request.url).searchParams.get("slug");
      if (!slug) return json({posts});
      if (!validSlug(slug) || !posts.some(p => p.slug === slug)) return json({error:"文章不存在"}, 404);
      return json({post:posts.find(p => p.slug === slug), markdown:await repo.read("content/" + slug + ".md", base.sha)});
    }
    if (request.method !== "POST") return json({error:"不支持的请求"}, 405);
    if (request.headers.get("Origin") !== origin ||
        !request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json"))
      return json({error:"请求来源无效"}, 403);
    if (Number(request.headers.get("Content-Length") || 0) > 15000000) return json({error:"文件过大"}, 413);
    const body = await request.text();
    if (new TextEncoder().encode(body).length > 15000000) return json({error:"文件过大"}, 413);
    let input;
    try { input = JSON.parse(body); } catch { return json({error:"请求格式无效"}, 400); }
    const sha = await publish(repo, input);
    return json({ok:true, commit:sha});
  } catch (error) {
    if (error instanceof RepositoryError) {
      if (error.status === 422 || error.status === 409) return json({error:"仓库已更新，请重新载入后重试"}, 409);
      return json({error:"GitHub 操作失败，请检查后台令牌权限和仓库配置"}, 502);
    }
    return json({error:error.message || "操作失败"}, 400);
  }
}