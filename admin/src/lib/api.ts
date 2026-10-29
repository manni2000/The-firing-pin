export const API = process.env.NEXT_PUBLIC_API_URL ?? "/api/v1";
export async function request(path: string, options: RequestInit = {}) {
  let r = await fetch(API + path, {
    ...options,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  if (r.status === 401 && path !== "/auth/login") {
    const refresh = await fetch(API + "/auth/refresh", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    if (refresh.ok)
      r = await fetch(API + path, {
        ...options,
        credentials: "include",
        headers: { "Content-Type": "application/json", ...options.headers },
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
