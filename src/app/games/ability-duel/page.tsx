import AbilityDuelApp from "@/features/games/abilityduel/components/ability-duel-app";

export const metadata = { title: "Ability Duel" };

/** One static page for the whole game (setup, play and results are client-side states), so it can be cached and played offline. */
export default function AbilityDuelPage() {
  return <AbilityDuelApp />;
}
