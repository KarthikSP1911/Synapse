import DotsBoxesApp from "@/features/games/dotsboxes/components/dotsboxes-app";

export const metadata = { title: "Dots and Boxes" };

/** One static page for the whole game, so the service worker can cache it once and it works offline. Records stay on the device. */
export default function DotsAndBoxesPage() {
  return <DotsBoxesApp />;
}
