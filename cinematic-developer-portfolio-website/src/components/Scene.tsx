import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import type { RoomName } from "../three/rooms";
import { registerScene } from "../three/runtime";

export function StageCanvas({
  room,
  hostRef,
  anchorRef,
  view = "",
  children,
  onLive,
}: {
  room: RoomName;
  hostRef: RefObject<HTMLElement | null>;
  anchorRef?: RefObject<HTMLElement | null>;
  view?: string;
  children?: ReactNode;
  onLive?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const liveRef = useRef(onLive);
  liveRef.current = onLive;

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    return registerScene({
      host,
      canvas,
      anchor: anchorRef ? () => anchorRef.current : null,
      room,
      view,
      onLive: () => liveRef.current?.(),
    });
  }, [room, view, hostRef, anchorRef]);

  return (
    <div className="scene">
      {children && (
        <div className="scene__fallback" aria-hidden="true">
          {children}
        </div>
      )}
      <canvas ref={canvasRef} className="scene__canvas" aria-hidden="true" />
    </div>
  );
}

/** Sticky full-screen stage. The parent section supplies the scroll distance. */
export function Scene({
  hostRef,
  room,
  view,
  anchorRef,
  children,
  className = "",
  anchorClass = "",
}: {
  hostRef: RefObject<HTMLElement | null>;
  room: RoomName;
  view?: string;
  anchorRef?: RefObject<HTMLElement | null>;
  children?: ReactNode;
  className?: string;
  anchorClass?: string;
}) {
  return (
    <div className={`scene-sticky ${className}`}>
      <StageCanvas room={room} hostRef={hostRef} anchorRef={anchorRef} view={view}>
        {children}
      </StageCanvas>
      {anchorRef && <div className={`scene-anchor ${anchorClass}`} ref={(el) => { anchorRef.current = el; }} aria-hidden="true" />}
    </div>
  );
}
