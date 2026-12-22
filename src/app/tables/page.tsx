import { getCubeCells, getMultiplicationCells, getSquareCells } from "@/features/progress/server/progress-queries";
import { MAX_CUBE } from "@/features/skills/lib/pools";
import { Page, PageHeader } from "@/components/layout/page-header";
import { GuestGate } from "@/features/auth/components/guest-gate";
import { requireViewer } from "@/features/auth/server/auth";
import { TablesExplorer } from "@/features/progress/components/tables-explorer";

export const metadata = { title: "Tables" };

export default async function TablesPage() {
  const viewer = await requireViewer();
  if (viewer.kind === "guest") {
    return <GuestGate title="The Tables page" description="Create an account to unlock your heatmaps." />;
  }
  const userId = viewer.user.id;
  const [multiplication, squares, cubes] = await Promise.all([getMultiplicationCells(userId), getSquareCells(userId), getCubeCells(userId)]);

  return (
    <Page>
      <PageHeader eyebrow="Heatmap" title="Tables" description="How well you know each times-table fact, square and cube. Tap a cell for its details." />
      <TablesExplorer multiplication={multiplication} squares={squares} cubes={cubes} maxCube={MAX_CUBE} />
    </Page>
  );
}
