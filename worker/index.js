// Cloudflare Workers 用の入口。Vercel 形式の api/*.js をそのまま呼ぶ
import axios from "axios";
axios.defaults.adapter = "fetch";
axios.defaults.headers.common["User-Agent"] = "github-readme-stats-worker";

import statsCard from "../api/index.js";
import repoCard from "../api/pin.js";
import langCard from "../api/top-langs.js";

const routes = {
  "/api": statsCard,
  "/api/": statsCard,
  "/api/pin": repoCard,
  "/api/top-langs": langCard,
};

const handle = async (request) => {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const fn = routes[path] || routes[path + "/"];
  if (!fn) return new Response("Not Found", { status: 404 });
  const query = Object.fromEntries(url.searchParams);
  const headers = new Headers();
  let status = 200;
  let body = "";
  const res = {
    setHeader: (k, v) => headers.set(k, String(v)),
    status: (s) => { status = s; return res; },
    send: (b) => { body = b; return res; },
  };
  await fn({ query, url: request.url, headers: Object.fromEntries(request.headers) }, res);
  return new Response(body, { status, headers });
};

export default {
  async fetch(request, env, ctx) {
    if (request.method !== "GET") return new Response("Method Not Allowed", { status: 405 });
    const cache = caches.default;
    const key = new Request(request.url, { method: "GET" });
    const hit = await cache.match(key);
    if (hit) return hit;
    const resp = await handle(request);
    if (resp.status === 200 && resp.headers.get("Cache-Control")) {
      ctx.waitUntil(cache.put(key, resp.clone()));
    }
    return resp;
  },
};
