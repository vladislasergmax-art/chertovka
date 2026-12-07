// Normalize a project URL even if a CI secret accidentally includes an API path.
function stripSupabaseApiPath(value: string): string {
 let result = value.trim();
 while (result.endsWith("/")) result = result.slice(0, -1);
 for (const suffix of ["/rest/v1", "/auth/v1"]) {
  if (result.endsWith(suffix)) {
   result = result.slice(0, -suffix.length);
   break;
  }
 }
 return result;
}
const SUPABASE_URL = (() => {
 const raw = (import.meta.env.VITE_SUPABASE_URL ?? "").trim();
 if (!raw) return "";
 try {
  const url = new URL(raw);
  url.pathname = stripSupabaseApiPath(url.pathname);
  url.search = "";
  url.hash = "";
  return url.toString().replace(/\/$/, "");
 } catch {
  return stripSupabaseApiPath(raw);
 }
})();
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "";
const SESSION_KEY = "cherta-supabase-session";
export const AUTH_CALLBACK_URL = "app.cherta.habits://auth/callback";
export type CloudUser = { id: string; email: string };
type Session = { access_token: string; refresh_token: string; expires_at?: number; user: CloudUser };
export type HabitBackup = { habits: unknown[]; goals: unknown[]; logs: Record<string, true>; recent: string[]; history: unknown[]; journal: Record<string, string> };
export const cloudConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
function readSession(): Session | null { try { const raw = localStorage.getItem(SESSION_KEY); return raw ? JSON.parse(raw) as Session : null; } catch { return null; } }
function writeSession(session: Session | null) { if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session)); else localStorage.removeItem(SESSION_KEY); }
function apiHeaders(token?: string): HeadersInit { return { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token ?? SUPABASE_ANON_KEY}`, "Content-Type": "application/json" }; }
async function authRequest(path: string, body?: unknown, token?: string) {
 const response = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, { method: body === undefined ? "GET" : "POST", headers: apiHeaders(token), ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
 const result = await response.json().catch(() => ({}));
 if (!response.ok) throw new Error(result.msg ?? result.message ?? result.error_description ?? result.error ?? "Ошибка авторизации");
 return result;
}
function toSession(data: any): Session { return { access_token: data.access_token, refresh_token: data.refresh_token, expires_at: data.expires_at ?? (data.expires_in ? Math.floor(Date.now()/1000)+data.expires_in : undefined), user: { id: data.user.id, email: data.user.email ?? "" } }; }
export async function signUp(email: string, password: string): Promise<{ needsEmailConfirmation: boolean }> {
 if (!cloudConfigured) throw new Error("Облачная авторизация ещё не настроена.");
 const data = await authRequest(`signup?redirect_to=${encodeURIComponent(AUTH_CALLBACK_URL)}`, { email: email.trim(), password });
 if (data.access_token && data.refresh_token && data.user) writeSession(toSession(data));
 return { needsEmailConfirmation: !data.access_token };
}

/** Complete a Supabase implicit-flow callback delivered by Android deep linking. */
export async function handleAuthCallbackUrl(rawUrl: string): Promise<void> {
 if (!rawUrl.startsWith("app.cherta.habits://auth/callback")) return;
 const callback = new URL(rawUrl);
 const params = new URLSearchParams(callback.hash.replace(/^#/, ""));
 const query = callback.searchParams;
 const errorCode = params.get("error_code") ?? query.get("error_code");
 const errorDescription = params.get("error_description") ?? query.get("error_description");
 if (errorCode || errorDescription) {
  window.dispatchEvent(new CustomEvent("cherta-auth-callback", { detail: { error: errorDescription ?? errorCode ?? "Не удалось подтвердить почту." } }));
  return;
 }
 const accessToken = params.get("access_token");
 const refreshToken = params.get("refresh_token");
 if (!accessToken || !refreshToken) {
  window.dispatchEvent(new CustomEvent("cherta-auth-callback", { detail: { error: "Ссылка подтверждения не содержит данных авторизации. Запроси новое письмо." } }));
  return;
 }
 const user = await authRequest("user", undefined, accessToken);
 const expiresIn = Number(params.get("expires_in") ?? 3600);
 writeSession({
  access_token: accessToken,
  refresh_token: refreshToken,
  expires_at: Math.floor(Date.now() / 1000) + (Number.isFinite(expiresIn) ? expiresIn : 3600),
  user: { id: user.id, email: user.email ?? "" },
 });
 window.dispatchEvent(new CustomEvent("cherta-auth-callback", { detail: { success: true } }));
}
\nexport async function resendSignupConfirmation(email: string): Promise<void> {
 await authRequest(`resend?redirect_to=${encodeURIComponent(AUTH_CALLBACK_URL)}`, { type: "signup", email: email.trim() });
}

export async function signIn(email: string, password: string): Promise<CloudUser> {
 if (!cloudConfigured) throw new Error("Облачная авторизация ещё не настроена.");
 const data = await authRequest("token?grant_type=password", { email: email.trim(), password });
 const session = toSession(data); writeSession(session); return session.user;
}
export async function signOut(): Promise<void> { const session = readSession(); if (session?.access_token) await authRequest("logout", {}, session.access_token).catch(() => undefined); writeSession(null); }
export async function requestPasswordReset(email: string): Promise<void> { await authRequest("recover", { email: email.trim() }); }
export async function getCurrentUser(): Promise<CloudUser | null> {
 let session = readSession(); if (!session) return null;
 if (session.expires_at && session.expires_at < Math.floor(Date.now()/1000)+60) {
  try { const refreshed = await authRequest("token?grant_type=refresh_token", { refresh_token: session.refresh_token }); session = toSession(refreshed); writeSession(session); }
  catch { writeSession(null); return null; }
 }
 try { const user = await authRequest("user", undefined, session.access_token); return { id: user.id, email: user.email ?? session.user.email }; }
 catch { writeSession(null); return null; }
}
async function refreshSession(force = false): Promise<Session> {
 let session = readSession();
 if (!session) throw new Error("Сначала войди в аккаунт.");
 const expiresSoon = session.expires_at !== undefined && session.expires_at < Math.floor(Date.now() / 1000) + 60;
 if (!force && !expiresSoon) return session;
 try {
  const refreshed = await authRequest("token?grant_type=refresh_token", { refresh_token: session.refresh_token });
  session = toSession(refreshed);
  writeSession(session);
  return session;
 } catch {
  writeSession(null);
  throw new Error("Сессия истекла. Войди в аккаунт заново.");
 }
}
async function authedFetch(path: string, init: RequestInit = {}) {
 let session = await refreshSession();
 const send = (current: Session) => fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers: { ...apiHeaders(current.access_token), ...(init.headers ?? {}) } });
 let response = await send(session);
 if (response.status === 401) {
  session = await refreshSession(true);
  response = await send(session);
 }
 const body = await response.json().catch(() => ({}));
 if (!response.ok) throw new Error(body.message ?? body.details ?? body.hint ?? "Ошибка облачного сервиса");
 return body;
}
export async function activateProCode(code: string): Promise<void> {
 const result = await authedFetch("rpc/activate_pro_code", { method: "POST", body: JSON.stringify({ p_code: code.trim().toUpperCase() }) });
 if (result?.success === false) throw new Error(result.message ?? "Код недействителен или уже использован.");
}
export async function hasProAccess(): Promise<boolean> { const rows = await authedFetch("pro_entitlements?select=user_id&limit=1"); return Array.isArray(rows) && rows.length > 0; }
export async function uploadBackup(payload: HabitBackup): Promise<void> {
 const session = readSession();
 if (!session) throw new Error("Сначала войди в аккаунт.");
 await authedFetch("user_backups?on_conflict=user_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ user_id: session.user.id, payload, updated_at: new Date().toISOString() }) });
}
export async function downloadBackup(): Promise<{ payload: HabitBackup; updated_at: string } | null> {
 const rows = await authedFetch("user_backups?select=payload,updated_at&limit=1"); return Array.isArray(rows) && rows[0] ? rows[0] : null;
}
