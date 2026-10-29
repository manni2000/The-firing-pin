import type { Metadata, Viewport } from "next";
import { Admin } from "@/components/admin";
import "./globals.css";
export const metadata: Metadata = {
  title: "The Firing Pin - Siliguri, India",
  robots: { index: false, follow: false },
  manifest: "/site.webmanifest?v=brand4",
  icons: {
    icon: [
      { url: "/favicon.ico?v=brand4", sizes: "16x16 32x32 48x48" },
      { url: "/favicon.svg?v=brand4", type: "image/svg+xml", sizes: "any" },
      { url: "/favicon-16x16.png?v=brand4", type: "image/png", sizes: "16x16" },
      { url: "/favicon-32x32.png?v=brand4", type: "image/png", sizes: "32x32" },
    ],
    shortcut: "/favicon.ico?v=brand4",
    apple: [120, 152, 167, 180].map(size => ({ url: size === 180 ? "/apple-touch-icon.png?v=brand4" : `/apple-touch-icon-${size}x${size}.png?v=brand4`, sizes: `${size}x${size}`, type: "image/png" })),
  },
  appleWebApp: { capable: true, title: "TFP Admin", statusBarStyle: "black-translucent" },
  other: { "msapplication-TileColor": "#09090b", "msapplication-config": "/browserconfig.xml" },
};
export const viewport: Viewport = { themeColor: "#09090b" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Admin>{children}</Admin>
      </body>
    </html>
  );
}
