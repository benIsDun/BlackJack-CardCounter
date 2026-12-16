import { Lightbulb } from "lucide-react";
import type { CSSProperties } from "react";
import { handInfo } from "@shared/game";
import type { Card, RoundState } from "@shared/types";
import type { Game } from "../hooks/useBlackjackGame";
import type { Preferences } from "../hooks/usePreferences";
import { money, profit, settlement, tone } from "../utils/blackjack";
import { CardBack, CardFace } from "./cards";
import { Chips } from "./Chips";
import "./table.css";

function Cards({ cards, hole = false }: { cards: Card[]; hole?: boolean }) {
  const count = cards.length + Number(hole);
  return <div className="cards-area">
    <div className="cards" style={{ "--n": count, "--space": count > 4 ? .38 : count > 2 ? .62 : 1.08 } as CSSProperties}>
      {cards.map((card, i) =>
        <div className="dealt" key={i}><CardFace card={card} /></div>
      )}
      {hole && <div className="dealt" key="hole"><CardBack /></div>}
    </div>
  </div>;
}

function HandLabel({ label, show, cards, active = false }: { label: string; show: boolean; cards: Card[]; active?: boolean }) {
  const { total, soft } = handInfo(cards);
  const score = soft && cards.length > 1 && total < 21 ? total - 10 + " / " + total : total;
  return <div className={"hand-label" + (active ? " active" : "")}>
    {active && <span className="turn-dot" />}{label}
    {show && cards.length > 0 && <strong>{score}</strong>}
  </div>;
}

function TablePrint() {
  return <div className="table-print" aria-label="Blackjack pays 3 to 2. Dealer stands on all 17s.">
    <svg aria-hidden="true" viewBox="0 0 680 92">
      <defs><path id="rule-curve" d="M10 23 Q340 89 670 23" /></defs>
      <path d="M0 0 Q340 65 680 0 M0 4 Q340 69 680 4" fill="none" stroke="currentColor" opacity=".48"/>
      <path d="M110 52 Q340 86 570 52" fill="none" stroke="currentColor" opacity=".48" />
      <text textAnchor="middle" fill="currentColor">
        <textPath href="#rule-curve" startOffset="50%">♦　 BLACKJACK PAYS 3 TO 2　 ♦</textPath>
      </text>
    </svg>
    <span>Dealer stands on all 17s</span>
  </div>;
}

function OtherPlayers({ state, totals }: { state: RoundState; totals: boolean }) {
  const bots = state.players.filter((p) => p.kind === "bot").reverse();
  if (!bots.length) return null;
  return <div className="bots">
    {bots.map((p) => <section className="bot" key={p.id} aria-label={p.name}>
      {state.hands.filter((h) => h.playerId === p.id).map((hand, i) =>
        <div key={hand.id}>
          <Cards cards={hand.cards} />
          <HandLabel label={hand.wasSplit ? "P" + p.name.split(" ")[1] + " · " + (i + 1) : p.name} show={totals} cards={hand.cards} />
        </div>
      )}
    </section>)}
  </div>;
}

export function BlackjackTable({ game, prefs }: { game: Game; prefs: Preferences }) {
  const { state, settled, session, busy, suggested, newShoe } = game;
  const dealer = state?.dealer;
  const hands = state?.hands.filter((h) => h.playerId === "you") ?? [];
  const result = state && settled ? settlement(state) : null;
  const round = session.rounds + (settled ? 0 : 1);
  const wager = hands.reduce((sum, hand) => sum + hand.bet, 0) || state?.baseBet || game.bet;
  const status = busy ? (dealer?.revealHole ? "Dealer plays" : "Dealing…") :
    result ? result.label + (result.change ? "  " + profit(result.change) : "") : "Your turn";
  const crowded = (state?.players.length ?? 1) > 1;
  return <section className={"felt" + (crowded ? " multiplayer" : "")} aria-label="Blackjack table">
    <div className="felt-trim" aria-hidden="true" />
    <div className="table-status">
      <span className="round">Round {String(round).padStart(2, "0")}</span>
      <span role="status" className={result ? tone(result.change) : ""}>{game.error ? "Paused" : status}</span>
      {newShoe && <span className="fresh">New shoe</span>}
    </div>
    <div className="card-shoe" aria-hidden="true"><CardBack /></div>
    <div className="dealer" key={"dealer" + state?.roundId}>
      <HandLabel label="Dealer" cards={dealer?.cards ?? []} show={prefs.dealerTotal} />
      {dealer && <Cards cards={dealer.cards} hole={!dealer.revealHole && !!dealer.cards.length} />}
    </div>
    <TablePrint />
    {state && <OtherPlayers state={state} totals={prefs.playerTotals} />}
    <div className={"player-hands" + (hands.length > 1 ? " split" : "")}>
      {hands.map((hand, index) => {
        const item = result?.results.find((r) => r.handId === hand.id);
        const delta = item && item.payout - item.bet;
        return <div key={hand.id} className="player-hand">
          <Cards cards={hand.cards}/>
          <HandLabel label={hands.length > 1 ? "Hand " + (index + 1) : "You"}
            cards={hand.cards} show={prefs.playerTotals} active={state?.activeHandId === hand.id} />
          {hands.length > 1 && <span className={"hand-bet " + tone(delta ?? 0)}>
            {delta === undefined ? money(hand.bet) : delta ? profit(delta) : "Push"}
          </span>}
        </div>;
      })}
    </div>
    <div className="wager"><Chips/><div><span>Bet</span><b>{money(wager)}</b></div></div>
    {!settled && <button className="hint" disabled={busy || !state?.activeHandId} onClick={game.toggleHint}
      aria-pressed={!!suggested} title="Basic strategy for this hand">
      <Lightbulb size={17} />{suggested || "Hint"}
    </button>}
  </section>;
}
