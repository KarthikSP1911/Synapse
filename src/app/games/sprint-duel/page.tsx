import SprintDuelApp from "@/features/games/sprintduel/components/sprint-duel-app";

export const metadata = { title: "Sprint Duel" };

/** One static page for the whole game (setup, play and results are client-side states), so it can be cached and played offline. */
export default function SprintDuelPage() {
  return <SprintDuelApp />;
}
