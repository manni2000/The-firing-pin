"use client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { ApiError } from "@/lib/api";
export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () => {
      const client = new QueryClient({
        defaultOptions: {
          queries: { staleTime: 15000, retry: (count, error) => count < 1 && (!(error instanceof ApiError) || error.status >= 500), refetchOnWindowFocus: true },
        },
      });
      for (const key of ["activities", "content", "venue", "config", "calendar", "slots", "quote"]) {
        client.setQueryDefaults([key], {
          staleTime: 0,
          refetchInterval: 15000,
          refetchOnMount: 'always',
          refetchOnWindowFocus: 'always',
          refetchOnReconnect: 'always',
        });
      }
      return client;
    },
  );
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
