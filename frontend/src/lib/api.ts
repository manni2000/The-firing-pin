import { API_URL } from "./api-url";
export const API = API_URL;
const scopedPath = (path: string) => path.startsWith("/auth/")
  ? path.replace("/auth/", "/auth/customer/") : path;
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public retryAt?:number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
let refreshPromise: Promise<boolean> | null = null;
function refreshSession() {
  if (!refreshPromise)
    refreshPromise = fetch(API + "/auth/customer/refresh", {
      method: "POST",
      credentials: "include",
    cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    })
      .then((r) => r.ok)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  return refreshPromise;
}
export async function api<T = any>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("X-Session-Scope", "customer");
  if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  let r = await fetch(API + scopedPath(path), {
    ...options,
    credentials: "include",
    cache: "no-store",
    headers,
  });
  if (r.status === 401 && (!path.startsWith("/auth/") || path === "/auth/me")) {
    if (await refreshSession())
      r = await fetch(API + scopedPath(path), {
        ...options,
        credentials: "include",
    cache: "no-store",
        headers,
      });
  }
  const json = await r.json().catch(() => ({
    error: { message: "The booking service is unavailable" },
  }));
  if (!r.ok || json.data === undefined)
    throw new ApiError(
      r.status,
      r.status===429?(json.error?.message??'Too many requests. Please wait before trying again.'):
        (json.error?.code === 'VALIDATION_ERROR' && Array.isArray(json.error.details)
          ? json.error.details.map((issue: { message: string }) => issue.message).join('. ')
          : (json.error?.message??'Unable to complete request')),
      r.status===429?Date.now()+retryDelay(r.headers.get('Retry-After')):undefined,
    );
  return json.data;
}
function retryDelay(header:string|null){if(!header)return 60000;const seconds=Number(header);if(Number.isFinite(seconds))return Math.max(0,seconds*1000);const timestamp=Date.parse(header);return Number.isFinite(timestamp)?Math.max(0,timestamp-Date.now()):60000;}
export const money = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
export const time = (value: string) =>
  new Date(value).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
export const dateLabel = (value: string) =>
  new Date(value + "T12:00:00+05:30").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
export type Activity = {
  _id: string;
  name: string;
  slug: string;
  description: string;
  basePrice: number;
  originalPrice?: number | null;
  durationMinutes: number;
  shotCount?: number;
  minAge: number;
  allowsPlayersUnder12?: boolean;
  category: string;
};
