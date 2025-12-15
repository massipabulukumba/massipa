
// MASSIPA Frontend Auth + API helper (token-based)
const MASSIPA = (() => {
  const API_BASE = window.__MASSIPA_API_BASE || "https://api.massipa.bulukumba.com"; // ganti kalau perlu
  const TOKEN_KEY = "massipa_token";
  const USER_KEY  = "massipa_user";

  function getToken(){ return sessionStorage.getItem(TOKEN_KEY); }
  function setAuth({token, user}){
    sessionStorage.setItem(TOKEN_KEY, token);
    sessionStorage.setItem(USER_KEY, JSON.stringify(user));
  }
  function clearAuth(){
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
  }
  function getUser(){
    const raw = sessionStorage.getItem(USER_KEY);
    try { return raw ? JSON.parse(raw) : null; } catch { return null; }
  }

  async function api(path, opts={}){
    const headers = opts.headers ? {...opts.headers} : {};
    if (!(opts.body instanceof FormData)) {
      headers["Content-Type"] = headers["Content-Type"] || "application/json";
    }
    const token = getToken();
    if (token) headers["Authorization"] = "Bearer " + token;

    const res = await fetch(API_BASE + path, { ...opts, headers });
    let data = null;
    const ct = res.headers.get("content-type") || "";
    if (ct.includes("application/json")) data = await res.json();
    else data = await res.text();

    if (!res.ok) {
      const msg = (data && data.error) ? data.error : ("HTTP " + res.status);
      throw new Error(msg);
    }
    return data;
  }

  function requireAuth(){
    const u = getUser();
    const t = getToken();
    if (!u || !t) {
      window.location.href = "/login.html";
      return null;
    }
    return u;
  }

  return { API_BASE, api, getUser, setAuth, clearAuth, requireAuth, getToken };
})();
