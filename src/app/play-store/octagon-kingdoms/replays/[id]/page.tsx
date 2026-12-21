import type { Metadata } from "next";
import { OctagonKingdomsRoute } from "@/play-store/octagon-kingdoms";

export const metadata: Metadata = {
  title: "Replay | Octagon Kingdoms",
  description: "Watch an Octagon Kingdoms match replay step by step.",
};

export default async function OctagonKingdomsReplayPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <OctagonKingdomsRoute screen="replay" id={id} />;
}
