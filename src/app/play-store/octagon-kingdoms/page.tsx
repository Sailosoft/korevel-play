import type { Metadata } from "next";
import { OctagonKingdomsRoute } from "@/play-store/octagon-kingdoms";

export const metadata: Metadata = {
  title: "Octagon Kingdoms",
  description:
    "A 2D medieval conquest game on octagon-cell maps with ten unit models, six factions, per-city treasuries, caravans, map and faction editors, and replays.",
};

export default function OctagonKingdomsPage() {
  return <OctagonKingdomsRoute screen="hub" />;
}
