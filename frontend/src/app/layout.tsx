import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import { Providers } from "@/components/providers";
import { Shell } from "@/components/layout";
import "./globals.css";
import { allowIndexing, businessStructuredData, siteUrl } from "@/lib/seo";
const bodyFont = localFont({ src: "./fonts/inter-latin.woff2", variable: "--font-body", display: "swap", weight: "400 800" });
const headingFont = localFont({ src: "./fonts/space-grotesk-latin.woff2", variable: "--font-heading", display: "swap", weight: "400 700" });
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "The Firing Pin - Siliguri, India",
  description:
    "Discover instructor-supervised gel blaster, air rifle and CO₂ target shooting experiences. Find your focus at The Firing Pin.",
  robots: { index: allowIndexing, follow: true },
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION || undefined },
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
  appleWebApp: { capable: true, title: "The Firing Pin", statusBarStyle: "black-translucent" },
  other: { "msapplication-TileColor": "#09090b", "msapplication-config": "/browserconfig.xml" },
};
export const viewport: Viewport = { themeColor: "#09090b" };
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${bodyFont.variable} ${headingFont.variable}`}>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(businessStructuredData()).replace(/</g, '\\u003c') }} />
        <Providers>
          <Shell>{children}</Shell>
        </Providers>
        <Script id="microsoft-clarity" strategy="afterInteractive">
          {`
            (function(c,l,a,r,i,t,y){
              c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
              t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
              y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
            })(window, document, "clarity", "script", "zgm0ju7uc9");
          `}
        </Script>
      </body>
    </html>
  );
}
