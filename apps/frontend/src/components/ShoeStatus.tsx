import type { ShoeInfo } from "@shared/types";
import { Shuffle } from "lucide-react";

export function ShoeStatus({ shoe, decksLeft, queued, toggle, changed }: {
  shoe: ShoeInfo; decksLeft: number; queued: boolean; toggle: () => void; changed: boolean;
}) {
  const description = changed || queued ? "New shoe next deal" : shoe.decks + (shoe.decks === 1 ? " deck" : " decks");
  return <section className="shoe">
    <div className="row">
      <strong>Shoe <span className="muted font-normal">· {description}</span></strong>
      <button className="icon-button" aria-label="Shuffle on next deal" aria-pressed={changed || queued}
        title={queued ? "Cancel shuffle" : "Shuffle on next deal"} disabled={changed} onClick={toggle}><Shuffle size={17}/></button>
    </div>
    <div role="meter" aria-label="Cards left" aria-valuemin={0} aria-valuemax={shoe.total} aria-valuenow={shoe.remaining} className="meter">
      <span style={{ width: shoe.percent + "%" }} />
    </div>
    <div className="row muted text-[13px]">
      <span>{shoe.remaining} cards · {decksLeft.toFixed(2)} decks</span><span>{shoe.percent}% left</span>
    </div>
  </section>;
}
