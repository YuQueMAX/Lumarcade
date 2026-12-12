from __future__ import annotations

import json

from django.http import HttpRequest, HttpResponse
from django.middleware.csrf import get_token

_PAGE = """<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>私密相册</title>
<style>
:root { color-scheme: light dark; --bg: #f4f1ea; --card: #ffffff; --text: #1f2328; --muted: #6b7280; --line: #e3ded4; --accent: #b8863b; --danger: #c0362c; }
@media (prefers-color-scheme: dark) { :root { --bg: #14161a; --card: #1d2025; --text: #ece9e2; --muted: #9aa1ab; --line: #2e333b; --accent: #d3a45a; --danger: #f07a6e; } }
* { box-sizing: border-box; }
html, body { margin: 0; height: 100%; }
body { background: var(--bg); color: var(--text); font-family: "Segoe UI", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif; display: flex; align-items: center; justify-content: center; padding: 24px; }
.card { width: 100%; max-width: 380px; background: var(--card); border: 1px solid var(--line); border-radius: 18px; padding: 32px 28px 24px; box-shadow: 0 18px 60px rgba(0, 0, 0, 0.14); }
.badge { width: 46px; height: 46px; border-radius: 14px; display: flex; align-items: center; justify-content: center; background: color-mix(in srgb, var(--accent) 16%, transparent); color: var(--accent); margin-bottom: 18px; }
.badge svg { width: 24px; height: 24px; }
h1 { font-size: 21px; line-height: 1.3; margin: 0 0 6px; }
p.lead { margin: 0 0 22px; color: var(--muted); font-size: 14px; line-height: 1.6; }
label { display: block; font-size: 13px; color: var(--muted); margin-bottom: 7px; }
input { width: 100%; padding: 12px 13px; border-radius: 11px; border: 1px solid var(--line); background: transparent; color: var(--text); font-size: 16px; outline: none; }
input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 18%, transparent); }
button { width: 100%; margin-top: 14px; padding: 12px; border: 0; border-radius: 11px; background: var(--accent); color: #1a1408; font-size: 15px; font-weight: 600; cursor: pointer; }
button:disabled { opacity: 0.6; cursor: default; }
.error { min-height: 20px; margin-top: 12px; color: var(--danger); font-size: 13px; line-height: 1.5; }
.note { margin: 18px 0 0; padding-top: 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; line-height: 1.6; }
</style>
</head>
<body>
<main class="card">
<div class="badge"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="10" width="16" height="10" rx="2"></rect><path d="M8 10V7a4 4 0 0 1 8 0v3"></path></svg></div>
<h1>私密相册</h1>
<p class="lead">输入私密口令，进去就是这套应用的完整界面，只是内容只有私密的那一份。</p>
<form id="unlock-form" autocomplete="off">
<label for="passphrase">口令</label>
<input id="passphrase" type="password" name="passphrase" autocomplete="current-password" autofocus required>
<button id="submit" type="submit">解锁</button>
<div class="error" id="error" role="alert"></div>
</form>
<p class="note">私密相册不是加密：它把内容挡在图库和主站外面，但拿到这台电脑或数据目录的人仍然能够读到文件。三分钟没有操作会自动锁上。</p>
</main>
<script>
const CSRF = __CSRF_JSON__;
const NEXT = __NEXT_JSON__;
const form = document.getElementById("unlock-form");
const input = document.getElementById("passphrase");
const button = document.getElementById("submit");
const error = document.getElementById("error");

async function refreshSession() {
  const cookie = document.cookie.split("; ").find(part => part.startsWith("refresh="));
  if (!cookie) {
    return false;
  }
  try {
    const response = await fetch("/api/auth/token/refresh/", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRFToken": CSRF },
      credentials: "include",
      body: JSON.stringify({ refresh: decodeURIComponent(cookie.slice("refresh=".length)) }),
    });
    return response.ok;
  } catch (ignored) {
    return false;
  }
}

async function unlock(passphrase) {
  return fetch("/api/vault/unlock/", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-CSRFToken": CSRF },
    credentials: "include",
    body: JSON.stringify({ passphrase: passphrase }),
  });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  error.textContent = "";
  button.disabled = true;
  try {
    let response = await unlock(input.value);
    if (response.status === 401 && (await refreshSession())) {
      response = await unlock(input.value);
    }
    if (response.ok) {
      window.location.replace(NEXT || "/");
      return;
    }
    let code = "";
    try {
      const data = await response.json();
      code = data && data.errors && data.errors[0] ? data.errors[0].code : "";
    } catch (ignored) {
      code = "";
    }
    if (response.status === 401) {
      error.textContent = "登录状态已过期：先在主站打开一次（或重新登录），再回来解锁。";
    } else if (code === "vault_passphrase_wrong") {
      error.textContent = "口令不对。";
    } else if (code === "vault_locked_out") {
      error.textContent = "错误次数太多，请过几分钟再试。";
    } else if (code === "vault_locked") {
      error.textContent = "还没有设置私密口令：先到主站私密空间里设置一个。";
    } else {
      error.textContent = "暂时打不开，请稍后再试。";
    }
  } catch (failure) {
    error.textContent = "连不上服务器。";
  } finally {
    button.disabled = false;
  }
});
</script>
</body>
</html>
"""


def locked_page(request: HttpRequest) -> HttpResponse:
    html = _PAGE.replace("__CSRF_JSON__", json.dumps(get_token(request))).replace(
        "__NEXT_JSON__", json.dumps(request.get_full_path())
    )
    response = HttpResponse(html, content_type="text/html; charset=utf-8")
    response["Cache-Control"] = "no-store"
    response["X-Robots-Tag"] = "noindex, nofollow"
    return response
