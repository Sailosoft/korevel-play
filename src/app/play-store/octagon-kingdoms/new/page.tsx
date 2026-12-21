import type { Metadata } from "next";
import { OctagonKingdomsRoute } from "@/play-store/octagon-kingdoms";

export const metadata: Metadata = {
  title: "New Skirmish | Octagon Kingdoms",
  description:
    "Set up an Octagon Kingdoms skirmish: choose a map, victory mode, factions, controllers, teams, and starting cities.",
};

export default function OctagonKingdomsNewPage() {
  return <OctagonKingdomsRoute screen="new" />;
}
