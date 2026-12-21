"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { Button, cx } from "../ui";

export interface BoardViewportProps {
  contentWidth: number;
  contentHeight: number;
  children: ReactNode;
  className?: string;
}

interface Transform {
  scale: number;
  x: number;
  y: number;
}

const MIN_SCALE = 0.2;
const MAX_SCALE = 3;

export default function BoardViewport({
  contentWidth,
  contentHeight,
  children,
  className,
}: BoardViewportProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [transform, setTransform] = useState<Transform>({
    scale: 1,
    x: 0,
    y: 0,
  });
  const transformRef = useRef<Transform>({ scale: 1, x: 0, y: 0 });
  const hasInteractedRef = useRef(false);
  const suppressClickRef = useRef(false);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  const fit = useCallback(() => {
    const node = viewportRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const padding = 18;
    const scale = Math.max(
      MIN_SCALE,
      Math.min(
        2.2,
        Math.min(
          (rect.width - padding * 2) / contentWidth,
          (rect.height - padding * 2) / contentHeight,
        ),
      ),
    );
    const x = (rect.width - contentWidth * scale) / 2;
    const y = (rect.height - contentHeight * scale) / 2;
    hasInteractedRef.current = false;
    const nextTransform = { scale, x, y };
    transformRef.current = nextTransform;
    setTransform(nextTransform);
  }, [contentWidth, contentHeight]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(fit);
    return () => window.cancelAnimationFrame(frame);
  }, [fit]);

  useEffect(() => {
    const node = viewportRef.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (!hasInteractedRef.current) fit();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [fit]);

  const zoomAt = useCallback(
    (factor: number, clientX?: number, clientY?: number) => {
      const node = viewportRef.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      const current = transformRef.current;
      const newScale = Math.max(
        MIN_SCALE,
        Math.min(MAX_SCALE, current.scale * factor),
      );
      if (Math.abs(newScale - current.scale) < 1e-4) return;
      const px = (clientX ?? rect.left + rect.width / 2) - rect.left;
      const py = (clientY ?? rect.top + rect.height / 2) - rect.top;
      const worldX = (px - current.x) / current.scale;
      const worldY = (py - current.y) / current.scale;
      hasInteractedRef.current = true;
      const nextTransform = {
        scale: newScale,
        x: px - worldX * newScale,
        y: py - worldY * newScale,
      };
      transformRef.current = nextTransform;
      setTransform(nextTransform);
    },
    [],
  );

  useEffect(() => {
    const node = viewportRef.current;
    if (!node) return;
    const handler = (event: WheelEvent) => {
      event.preventDefault();
      const factor = Math.exp(-event.deltaY * 0.0015);
      zoomAt(factor, event.clientX, event.clientY);
    };
    node.addEventListener("wheel", handler, { passive: false });
    return () => node.removeEventListener("wheel", handler);
  }, [zoomAt]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const current = transformRef.current;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: current.x,
      originY: current.y,
      moved: false,
    };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 5) {
      drag.moved = true;
    }
    if (drag.moved) {
      hasInteractedRef.current = true;
      const nextTransform = {
        scale: transformRef.current.scale,
        x: drag.originX + dx,
        y: drag.originY + dy,
      };
      transformRef.current = nextTransform;
      setTransform(nextTransform);
    }
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (drag.moved) {
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
    }
    dragRef.current = null;
  };

  const onClickCapture = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      event.preventDefault();
      event.stopPropagation();
      suppressClickRef.current = false;
    }
  };

  return (
    <div className={cx("ok-board-viewport relative overflow-hidden rounded", className)}>
      <div
        ref={viewportRef}
        className="relative h-[420px] w-full overflow-hidden sm:h-[520px] lg:h-[620px]"
        style={{ touchAction: "none", cursor: "grab" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={onClickCapture}
      >
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: contentWidth,
            height: contentHeight,
            transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
            transformOrigin: "0 0",
          }}
        >
          {children}
        </div>
      </div>

      <div
        data-no-pan
        className="absolute right-2 top-2 z-40 flex flex-col gap-1"
        onPointerDown={(event) => event.stopPropagation()}
      >
        <Button
          variant="default"
          className="h-8 w-8 px-0 py-0 text-base font-bold"
          onClick={() => zoomAt(1.2)}
          aria-label="Zoom in"
        >
          +
        </Button>
        <Button
          variant="default"
          className="h-8 w-8 px-0 py-0 text-base font-bold"
          onClick={() => zoomAt(1 / 1.2)}
          aria-label="Zoom out"
        >
          −
        </Button>
        <Button
          variant="default"
          className="h-8 w-8 px-0 py-0 text-[10px] font-bold"
          onClick={fit}
          aria-label="Fit board to view"
          title="Fit board to view"
        >
          Fit
        </Button>
      </div>
      <div className="pointer-events-none absolute bottom-2 left-2 z-40 rounded bg-black/45 px-2 py-1 text-[10px] text-[var(--ok-text-dim)]">
        Drag to pan · scroll to zoom
      </div>
    </div>
  );
}
