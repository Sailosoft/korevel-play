import type { Metadata } from "next";
import { OctagonKingdomsRoute } from "@/play-store/octagon-kingdoms";

export const metadata: Metadata = {
  title: "World Editor | Octagon Kingdoms",
  description:
    "Create and edit custom Octagon Kingdoms maps with terrain brushes, city placement, validation, undo/redo, and random generation.",
};

export default function OctagonKingdomsWorldEditorPage() {
  return <OctagonKingdomsRoute screen="world-editor" />;
}
