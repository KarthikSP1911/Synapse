import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SettingsGroupPanel } from "@/features/settings/components/settings-form";
import { Page, PageHeader } from "@/components/layout/page-header";
import { SETTINGS_GROUPS, settingsGroup } from "@/features/settings/lib/groups";

type Props = { params: Promise<{ group: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => SETTINGS_GROUPS.map((group) => ({ group: group.id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const group = settingsGroup((await params).group);
  return group ? { title: `${group.title} · Settings` } : {};
}

/** One group of settings (`/settings/appearance`, `/settings/training`, ...), opened from the list at `/settings`. */
export default async function SettingsGroupPage({ params }: Props) {
  const group = settingsGroup((await params).group);
  if (!group) notFound();
  return (
    <Page narrow>
      <PageHeader eyebrow="Settings" title={group.title} description={group.description} back={{ href: "/settings", label: "Back to settings" }} />
      <SettingsGroupPanel id={group.id} />
    </Page>
  );
}
