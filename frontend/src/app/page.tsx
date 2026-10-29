import { Home } from "@/components/home";
import { pageMetadata } from "@/lib/seo";
import { PublicData } from "@/components/public-data";
export const metadata = pageMetadata('/');
export const revalidate = 60;
export default async function Page() {
  return <PublicData path="/"><Home /></PublicData>;
}
