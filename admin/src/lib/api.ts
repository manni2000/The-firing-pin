import { API_URL } from "./api-url";
export const API = API_URL;
const scopedPath = (path: string) => path.startsWith("/auth/")
  ? path.replace("/auth/", "/auth/admin/") : path;
export async function request(path: string, options: RequestInit = {}) {
  let r = await fetch(API + scopedPath(path), {
    ...options,
    credentials: "include",
    headers: { "Content-Type": "application/json", "X-Session-Scope": "admin", ...options.headers },
  });
  if (r.status === 401 && path !== "/auth/login") {
    const refresh = await fetch(API + "/auth/admin/refresh", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", "X-Session-Scope": "admin" },
      body: "{}",
    });
    if (refresh.ok)
      r = await fetch(API + scopedPath(path), {
        ...options,
        credentials: "include",
        headers: { "Content-Type": "application/json", "X-Session-Scope": "admin", ...options.headers },
      });
  }
  const json = await r.json();
  if (!r.ok) {
    const details = json.error?.details?.map((issue: any) => `${issue.path?.join(' ') || 'Input'}: ${issue.message}`).join('; ');
    throw new Error(details || json.error?.message || 'Request failed');
  }
  return json;
}
export const money = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);
