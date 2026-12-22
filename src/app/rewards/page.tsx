import { Page, PageHeader } from "@/components/layout/page-header";
import { ViewerGuard } from "@/features/auth/server/viewer-guard";
import { RewardsShop } from "@/features/rewards/components/rewards-shop";

export const metadata = { title: "Rewards Shop" };

/**
 * The Rewards Shop. For guests and signed-in users alike: the page itself only checks that someone is using the app, and the
 * wallet is read in the browser (a guest's lives there; an account's is refreshed from the server by `RewardsShop`).
 */
export default function RewardsPage() {
  return (
    <Page narrow>
      <ViewerGuard />
      <PageHeader eyebrow="Rewards" title="Rewards Shop" description="Earn coins as you play. Spend them on Streak Shields and hints." />
      <RewardsShop />
    </Page>
  );
}
