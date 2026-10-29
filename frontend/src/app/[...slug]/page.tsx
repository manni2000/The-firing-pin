import { RoutePage } from "@/components/route-page";
import { notFound } from "next/navigation";
import { breadcrumbStructuredData, isKnownPath, pageMetadata, publicPages } from "@/lib/seo";
import { PublicData } from "@/components/public-data";
export function generateStaticParams() {
  return Object.keys(publicPages).filter(path => path !== '/').map(path => ({ slug: path.slice(1).split('/') }));
}
export async function generateMetadata({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  return pageMetadata('/' + slug.join('/'));
}
export const revalidate = 300;
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const path = '/' + slug.join('/');
  if (!isKnownPath(path)) notFound();
  const breadcrumbs = breadcrumbStructuredData(path);
  return <>{breadcrumbs && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs).replace(/</g, '\\u003c') }} />}<PublicData path={path}><RoutePage path={path} /></PublicData></>;
}
