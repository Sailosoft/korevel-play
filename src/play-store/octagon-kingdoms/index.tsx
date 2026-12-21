"use client";

import dynamic from "next/dynamic";
import type { OctagonKingdomsScreen } from "./GameShell";

const GameShell = dynamic(() => import("./GameShell"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-40 items-center justify-center text-sm text-amber-200/70">
      Loading Octagon Kingdoms…
    </div>
  ),
});

export type { OctagonKingdomsScreen };

export interface OctagonKingdomsRouteProps {
  screen: OctagonKingdomsScreen;
  id?: string;
}

export function OctagonKingdomsRoute({
  screen,
  id,
}: OctagonKingdomsRouteProps) {
  return <GameShell screen={screen} id={id} />;
}
