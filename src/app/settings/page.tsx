import SettingsMenu from "@/features/settings/components/settings-form";
import { Page, PageHeader } from "@/components/layout/page-header";

export const metadata = { title: "Settings" };

/** The settings, grouped: each row opens a small page for one group (`/settings/<group>`). */
export default function SettingsPage() {
  return (
    <Page narrow>
      <PageHeader eyebrow="Preferences" title="Settings" description="How practice looks and feels. Saved in this browser." />
      <SettingsMenu />
    </Page>
  );
}
