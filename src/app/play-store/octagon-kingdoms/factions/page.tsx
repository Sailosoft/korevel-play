import type { Metadata } from "next";
import { OctagonKingdomsRoute } from "@/play-store/octagon-kingdoms";

export const metadata: Metadata = {
  title: "Factions Editor | Octagon Kingdoms",
  description:
    "Create custom Octagon Kingdoms units and factions, duplicating built-in content or editing custom rosters.",
};

export default function OctagonKingdomsFactionsPage() {
  return <OctagonKingdomsRoute screen="factions" />;
}
