import { ArrowRight, CopyPlus, Hand, Minus, Plus, Split } from "lucide-react";
import { useState } from "react";
import type { ActionType } from "@shared/types";
import { actions, keys, type Game } from "../hooks/useBlackjackGame";
import { money } from "../utils/blackjack";

const icons = { hit: Plus, stand: Hand, double: CopyPlus, split: Split };

function NextBet({ game, hold }: { game: Game; hold: (paused: boolean) => void }) {
  const max = Math.floor(game.state!.balance);
  const [draft, setDraft] = useState(String(game.bet));
  const allowed = /^\d+$/.test(draft) && +draft >= 1 && +draft <= max;
  function change(value: number) {
    const next = Math.max(1, Math.min(max, value));
    game.setBet(next);
    setDraft(String(next));
  }
  return <form className="next-round" onSubmit={(e) => {
    e.preventDefault();
    if (allowed) { hold(false); game.deal(); }
  }} onFocus={() => hold(true)} onBlur={(e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) hold(false);
  }}>
    <div className="flex items-center gap-3 flex-wrap">
      <label htmlFor="next-bet" className="hidden sm:inline">Next bet</label>
      <div className="bet-field">
        <button type="button" aria-label="Lower bet" disabled={game.bet <= 1} onClick={() => change(game.bet - 5)}><Minus /></button>
        <span>$</span>
        <input id="next-bet" inputMode="numeric" aria-label="Next bet" value={draft} maxLength={8}
          aria-invalid={!allowed} aria-describedby={allowed ? undefined : "bet-error"}
          onChange={(e) => {
            const value = e.target.value;
            if (/^\d*$/.test(value)) {
              setDraft(value);
              if (+value > 0 && +value <= max) game.setBet(+value);
            }
          }} onBlur={() => { if (!allowed) setDraft(String(game.bet)); }} />
        <button type="button" aria-label="Raise bet" disabled={game.bet >= max} onClick={() => change(game.bet + 5)}><Plus /></button>
      </div>
      {!allowed && <span id="bet-error" className="negative text-xs">Enter $1 to {money(max)}</span>}
    </div>
    <button type="submit" className="btn primary" disabled={!allowed || game.busy}>
      {game.automatic ? "Deal now" : "Deal hand"} <ArrowRight size={19}/>
    </button>
  </form>;
}

export function Actions({ game, reset, hold }: { game: Game; reset: () => void; hold: (paused: boolean) => void }) {
  return <section className="action-bar" aria-label="Table actions">
    {game.error ? <div className="flex flex-wrap items-center justify-center gap-3">
      <span role="alert">{game.error}</span>
      <button className="btn primary" onClick={game.recover}>Retry</button>
      <button className="btn" onClick={reset}>New session</button>
    </div> : game.busted ? <div className="flex items-center justify-center gap-3">
      Out of chips <button className="btn primary" onClick={reset}>New session</button>
    </div> : game.settled ? <NextBet game={game} hold={hold}/> :
      <div className="action-grid">
        {(Object.keys(actions) as ActionType[]).map((action) => {
          const Icon = icons[action];
          return <button className={"btn " + (action === "hit" ? "primary" : "")} key={action}
            disabled={game.busy || !game.state?.allowedActions.includes(action)}
            onClick={() => game.act(action)} aria-keyshortcuts={keys[action]}>
            <Icon /> {actions[action]} <kbd aria-hidden="true">{keys[action]}</kbd>
          </button>;
        })}
      </div>}
  </section>;
}
