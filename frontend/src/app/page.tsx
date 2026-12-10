import { Home } from "@/components/home";
import { pageMetadata } from "@/lib/seo";
import { PublicData } from "@/components/public-data";
import { FirstVisitDialog } from "@/components/first-visit-dialog";
export const metadata = pageMetadata('/');
export const revalidate = 60;
export default async function Page() {
  return (
    <>
      <FirstVisitDialog />
      <PublicData path="/"><Home /></PublicData>
    </>
  );
}
