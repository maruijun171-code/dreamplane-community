import {configured, createSession} from "../../lib/access.js";
import {origin} from "../../lib/site.js";
const cookie = (value, age) => "dp_admin=" + value + "; Path=/admin; Secure; HttpOnly; SameSite=Strict; Max-Age=" + age;
export async function onRequest({request, env}) {
  const reply = (data, status, value) => Response.json(data, {status, headers:{"Cache-Control":"no-store", ...(value ? {"Set-Cookie":value} : {})}});
  if (new URL(request.url).origin !== origin || request.headers.get("Origin") !== origin || request.method !== "POST")
    return reply({error:"请求来源无效"},403);
  if (!configured(env)) return reply({error:"管理员密钥尚未配置"},503);
  if (Number(request.headers.get("Content-Length") || 0) > 1024) return reply({error:"请求过大"},413);
  let body;
  try { const text = await request.text(); if (text.length > 1024) throw new Error(); body = JSON.parse(text); }
  catch { return reply({error:"请求无效"},400); }
  if (body.logout === true) return reply({ok:true},200,cookie("",0));
  const session = await createSession(body.password, env);
  return session ? reply({ok:true},200,cookie(session,28800)) : reply({error:"管理员密钥错误"},403);
}