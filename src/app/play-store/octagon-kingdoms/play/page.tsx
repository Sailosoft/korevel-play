import type { Metadata } from "next";
import { OctagonKingdomsRoute } from "@/play-store/octagon-kingdoms";

export const metadata: Metadata = {
  title: "Play | Octagon Kingdoms",
  description: "Play or resume an Octagon Kingdoms campaign.",
};

export default async function OctagonKingdomsPlayPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const match = params.match;
  const matchId =
    typeof match === "string" ? match : Array.isArray(match) ? match[0] : undefined;
  return <OctagonKingdomsRoute screen="play" id={matchId} />;
}
