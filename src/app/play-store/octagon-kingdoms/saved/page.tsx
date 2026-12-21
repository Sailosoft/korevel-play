import type { Metadata } from "next";
import { OctagonKingdomsRoute } from "@/play-store/octagon-kingdoms";

export const metadata: Metadata = {
  title: "Saved Games | Octagon Kingdoms",
  description:
    "Resume autosaves, load manual saves into a forked match, or delete old Octagon Kingdoms saves.",
};

export default function OctagonKingdomsSavedPage() {
  return <OctagonKingdomsRoute screen="saved" />;
}
