import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { SUIT_META, type Card } from "@shared/types";
import type { Game } from "../hooks/useBlackjackGame";
import type { Preferences, Update } from "../hooks/usePreferences";
import { money, profit, settlement, signed, tone } from "../utils/blackjack";
import type { Panel } from "./GameHeader";
import { CountGuide } from "./CountStatus";

const titles = { settings: "Table settings", guide: "How to play", history: "Round history", reset: "Start a new session?" };

export function Dialog({ panel, close, children }: { panel: Panel; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return <dialog aria-labelledby="dialog-title" ref={ref} onCancel={close}
    onClick={(event) => { if (event.target === ref.current) close(); }}>
    <div className="dialog-body">
      <div className="row mb-4">
        <h2 id="dialog-title">{titles[panel]}</h2>
        <button onClick={close} aria-label="Close" className="icon-button"><X/></button>
      </div>
      {children}
    </div>
  </dialog>;
}

function Choice({ label, value, min, max, set }: { label: string; value: number; min: number; max: number; set: (n: number) => void }) {
  return <label className="row">{label}
    <select value={value} onChange={(event) => set(+event.target.value)}>
      {Array.from({ length: max - min + 1 }, (_, i) => <option key={i}>{min + i}</option>)}
    </select>
  </label>;
}

export function Settings({ prefs, update, close }: { prefs: Preferences; update: Update; close: () => void }) {
  return <div className="settings">
    <div className="grid gap-3">
      <Choice label="Decks in shoe" value={prefs.decks} min={1} max={8} set={(decks) => update({ decks })} />
      <Choice label="Other players" value={prefs.bots} min={0} max={6} set={(bots) => update({ bots })} />
      <p className="muted text-sm">Changes apply on the next deal. Changing decks resets the count.</p>
    </div>
    <div className="grid gap-4">
      <label>Card delay <b>{prefs.speed ? prefs.speed + " ms" : "Instant"}</b>
        <input type="range" min="0" max="2000" step="20" value={prefs.speed} onChange={(e) => update({ speed: +e.target.value })} />
      </label>
      <label className="row">Auto-deal
        <input type="checkbox" role="switch" checked={prefs.autoDeal} onChange={(e) => update({ autoDeal: e.target.checked })} />
      </label>
      {prefs.autoDeal && <label>Time between rounds <b>{prefs.delay / 1000} s</b>
        <input type="range" min="1000" max="15000" step="500" value={prefs.delay} onChange={(e) => update({ delay: +e.target.value })} />
      </label>}
    </div>
    <div className="grid gap-3">
      {([["showCount", "Show Hi-Lo count"], ["showShoe", "Show shoe"], ["dealerTotal", "Show dealer total"], ["playerTotals", "Show player totals"]] as const)
        .map(([key, label]) => <label className="row" key={key}>{label}
          <input type="checkbox" role="switch" checked={prefs[key]} onChange={(e) => update({ [key]: e.target.checked })} />
        </label>)}
    </div>
    <button className="btn primary w-full" onClick={close}>Done</button>
  </div>;
}

export function Guide() {
  return <div className="help grid gap-4">
    <p>Start at zero with each fresh shoe. Add the value of every visible card, including other players’ cards. Count the dealer’s face-down card only when it turns over.</p>
    <CountGuide />
    <p><b>True count</b> is the running count divided by the decks left in the shoe. A running count of +6 with 3 decks left gives +2.0.</p>
    <p>Use the eye button to hide the count and check your answer. For a timed exercise, choose <b>Count drill</b>.</p>
    <h3>Table rules</h3>
    <p>Get as close to 21 as you can without going over. Aces count as 1 or 11. The dealer stands on all 17s. A two-card blackjack pays 3 to 2.</p>
    <p>Double on your first two cards to double the bet and take one final card. Split equal ranks into up to four hands when chips and cards allow. Split aces get one more card each. A split 21 pays even money.</p>
    <p><b>Hint</b> shows basic strategy for the table rules. It doesn’t change with the count. All chips are for practice.</p>
    <h3>Keyboard</h3>
    <p>H to hit, S to stand, D to double, P to split. Press Enter to deal between rounds.</p>
  </div>;
}

function ranks(cards: Card[]) {
  return cards.map((c) => c.rank + SUIT_META[c.suit].symbol).join(" ");
}

export function History({ game, count }: { game: Game; count: boolean }) {
  return !game.session.rounds ? <p className="muted">Finish a round to see your hands and results here.</p> :
    <div className="history">
      <p className="muted text-sm mb-4">Last {game.session.history.length} of {game.session.rounds} rounds</p>
      {game.session.history.map((round, i) => {
        const { label, change } = settlement(round);
        return <article key={round.roundId}>
          <div className="row font-bold">
            <span>#{game.session.rounds - i} · {label}</span><span className={tone(change)}>{profit(change)}</span>
          </div>
          <div className="muted">Dealer　{ranks(round.dealer.cards)}</div>
          {round.hands.filter((h) => h.playerId === "you").map((h) =>
            <div className="row" key={h.id}><span>You　{ranks(h.cards)}</span><span>Bet {money(h.bet)}</span></div>)}
          {count && <div className="muted text-sm">Running {signed(round.count.runningCount)} · True {signed(round.count.trueCount, 1)}</div>}
        </article>;
      })}
    </div>;
}
