import GomokuApp from "@/features/games/gomoku/components/gomoku-app";

export const metadata = { title: "Gomoku" };

/** One static page for the whole game, so the service worker can cache it once and it works offline. Records stay on the device. */
export default function GomokuPage() {
  return <GomokuApp />;
}
