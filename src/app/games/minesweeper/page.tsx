import MinesweeperApp from "@/features/games/minesweeper/components/minesweeper-app";

export const metadata = { title: "Minesweeper" };

/** One static page for the whole game, so the service worker can cache it once and it works offline. Records stay on the device. */
export default function MinesweeperPage() {
  return <MinesweeperApp />;
}
