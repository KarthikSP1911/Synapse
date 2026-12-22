import { Page, PageHeader } from "@/components/layout/page-header";
import { ViewerGuard } from "@/features/auth/server/viewer-guard";
import { ScreenTimeView } from "@/features/screentime/components/screen-time-view";

export const metadata = { title: "Screen time" };

/**
 * How long is spent in the app, per game and drill, by day, week and month. For guests and signed-in users alike: the
 * page is the same for everyone, and the figures are read in the browser (a guest's from this device; an account's from
 * the server, with this device's unsent time added).
 */
export default function ScreenTimePage() {
  return (
    <Page>
      <ViewerGuard />
      <PageHeader eyebrow="Wellbeing" title="Screen time" description="How long you spend on each game and drill, counted only while you're actually playing." />
      <ScreenTimeView />
    </Page>
  );
}
