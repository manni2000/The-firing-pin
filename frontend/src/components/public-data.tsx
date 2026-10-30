import { dehydrate, HydrationBoundary, QueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';

// Only anonymous public resources are fetched here. Never forward browser cookies.
const resources = {
  activities: { path: '/activities', seconds: 60 },
  content: { path: '/content', seconds: 300 },
  venue: { path: '/venues', seconds: 300 },
} as const;
export async function PublicData({ path, children }: { path: string; children: ReactNode }) {
  const client = new QueryClient();
  const keys: Array<keyof typeof resources> = path === '/' ? ['activities', 'content'] : path === '/experiences' ? ['activities'] : ['/contact', '/venue'].includes(path) ? ['venue'] : path === '/faq' ? ['content'] : [];
  // Server rendering has no browser origin; fetch the anonymous upstream directly.
  const backend = process.env.API_PROXY_TARGET || (process.env.NODE_ENV === 'production'
    ? 'https://the-firing-pin-backend.vercel.app' : 'http://localhost:4000');
  const base = backend.replace(/\/$/, '') + '/api/v1';
  await Promise.all(keys.map(key => client.prefetchQuery({
    queryKey: [key], staleTime: resources[key].seconds * 1000,
    queryFn: async () => {
      const response = await fetch(base + resources[key].path, { next: { revalidate: resources[key].seconds }, signal: AbortSignal.timeout(3000) });
      if (!response.ok) throw new Error('Public content temporarily unavailable');
      const result = await response.json();
      if (!Array.isArray(result.data)) throw new Error('Unexpected public content');
      return result.data;
    },
  })));
  // Failed prefetches are not dehydrated; the client retains its usual retry/error UI.
  return <HydrationBoundary state={dehydrate(client)}>{children}</HydrationBoundary>;
}
