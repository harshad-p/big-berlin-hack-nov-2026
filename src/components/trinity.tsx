"use client";

import { useEffect, useRef, useId, type CSSProperties, type ReactNode } from "react";
import { assistantStarts, triangleLength, triangleSegment } from "../lib/trinity-edges";
import { assistants, type AssistantId } from "../lib/assistants";

function TriangleLines({ still }: { still: boolean }) {
  const svg = useRef<SVGSVGElement>(null);
  const mask = useId().replace(/:/g, "");
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const paint = (distance: number) => {
      svg.current?.querySelectorAll("g.trinity-moving-line").forEach((group, i) => {
        const d = triangleSegment(assistantStarts[i] + distance);
        group.querySelectorAll("path").forEach(path => path.setAttribute("d", d));
      });
    };
    const tick = (time: number) => { paint((time % 3600) / 3600 * triangleLength); frame = requestAnimationFrame(tick); };
    const sync = () => {
      cancelAnimationFrame(frame);
      if (still || reduced.matches || document.hidden) paint(0);
      else frame = requestAnimationFrame(tick);
    };
    sync(); reduced.addEventListener("change", sync); document.addEventListener("visibilitychange", sync);
    return () => { cancelAnimationFrame(frame); reduced.removeEventListener("change", sync); document.removeEventListener("visibilitychange", sync); };
  }, [still]);
  return <svg ref={svg} className="trinity-links" viewBox="0 0 240 210" aria-hidden="true">
    <defs><mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="240" height="210">
      <rect width="240" height="210" fill="white" />
      <circle cx="120" cy="27" r="29" fill="black" /><circle cx="46" cy="163" r="29" fill="black" /><circle cx="194" cy="163" r="29" fill="black" />
      <rect x="76" y="52" width="88" height="24" fill="black" />
    </mask></defs>
    <g mask={`url(#${mask})`} className="trinity-edge-layer">
    <path className="trinity-outline" d="M120 27 46 163 194 163Z" />
    {["#8caa00", "#8249db", "#008f65"].map((color, index) => <g key={color} className="trinity-moving-line">
      <path d={triangleSegment(assistantStarts[index])} fill="none" stroke="white" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
      <path d={triangleSegment(assistantStarts[index])} fill="none" stroke={color} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
    </g>)}
    </g>
  </svg>;
}

export function Trinity({ selected, onSelect, children, compact = false, still = false, disabled = false }: {
  selected: AssistantId; onSelect: (id: AssistantId) => void; children?: ReactNode;
  compact?: boolean; still?: boolean; disabled?: boolean;
}) {
  return <div className={`trinity${compact ? " trinity-compact" : ""}${still ? " trinity-still" : ""}`} role="group" aria-label="Trinity · choose your assistant">
    {!compact && <TriangleLines still={still} />}
    {assistants.map((assistant) => <button key={assistant.id} type="button" className={`trinity-assistant trinity-${assistant.id}`} style={{ "--voice-color": assistant.color } as CSSProperties}
      aria-label={`Choose ${assistant.name}`} aria-pressed={selected === assistant.id} disabled={disabled} onClick={() => onSelect(assistant.id)}>
      <span className="trinity-orb" aria-hidden="true">{assistant.symbol}</span><span>{assistant.name}</span>
    </button>)}
    {children && <div className="trinity-center">{children}</div>}
  </div>;
}
