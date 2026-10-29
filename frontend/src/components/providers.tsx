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
      for (const key of ["content", "venue"]) client.setQueryDefaults([key], { staleTime: 300000, gcTime: 1800000, refetchOnWindowFocus: false });
      for (const key of ["activities", "config"]) client.setQueryDefaults([key], { staleTime: 60000, refetchOnWindowFocus: false });
      return client;
    },
  );
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
