import type { Metadata } from "next";
import { OctagonKingdomsRoute } from "@/play-store/octagon-kingdoms";

export const metadata: Metadata = {
  title: "Replays | Octagon Kingdoms",
  description:
    "Browse completed Octagon Kingdoms matches and watch deterministic replays.",
};

export default function OctagonKingdomsReplaysPage() {
  return <OctagonKingdomsRoute screen="replays" />;
}
