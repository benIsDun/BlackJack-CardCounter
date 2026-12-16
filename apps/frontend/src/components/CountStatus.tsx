import { Activity, BookOpen, ChartNoAxesColumn, ChevronRight, Eye, EyeOff, RotateCcw } from "lucide-react";
import { useState } from "react";
import { CARDS_PER_DECK } from "@shared/game";
import { profit, signed, tone } from "../utils/blackjack";
import type { Game } from "../hooks/useBlackjackGame";
import type { Preferences, Update } from "../hooks/usePreferences";
import { ShoeStatus } from "./ShoeStatus";

function CountCheck({ actual, busy, hold }: { actual: number; busy: boolean; hold: (value: boolean) => void }) {
  const [guess, setGuess] = useState("");
  const [checked, setChecked] = useState(false);
  return checked ? <div className="row count-check" role="status">
    <b className={Number(guess) === actual ? "positive" : "negative"}>
      {Number(guess) === actual ? "Correct" : "Actual count"} {signed(actual)}
    </b>
    <button className="btn small" onClick={() => { setChecked(false); setGuess(""); }}>Hide</button>
  </div> : <form className="row count-check" onSubmit={(event) => {
    event.preventDefault();
    if (!busy && /^[+-]?\d+$/.test(guess)) { hold(false); setChecked(true); }
  }} onFocus={() => hold(true)} onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) hold(false);
  }}>
    <input aria-label="Your running count" placeholder="Running count" maxLength={5} value={guess}
      onChange={(event) => setGuess(event.target.value)} />
    <button className="btn small" disabled={busy || !/^[+-]?\d+$/.test(guess)}>Check</button>
  </form>;
}

export function CountStatus({ game, prefs, update, hold }: {
  game: Game; prefs: Preferences; update: Update; hold: (value: boolean) => void;
}) {
  const { state } = game;
  const { runningCount = 0, trueCount = 0 } = state?.count ?? {};
  const total = prefs.decks * CARDS_PER_DECK;
  const shoe = state?.shoe ?? { total, remaining: total, percent: 100, decks: prefs.decks };
  const show = prefs.showCount;
  const visibilityLabel = show ? "Hide count" : "Show count";
  return <section className="panel count-panel">
    <div className="row">
      <h2><Activity /> Hi-Lo count</h2>
      <button className="icon-button" title={visibilityLabel} aria-label={visibilityLabel}
        onClick={() => update({ showCount: !show })}>{show ? <Eye /> : <EyeOff />}</button>
    </div>
    {show ? <div className="count-values">
      <div><span>Running count</span><b className={tone(runningCount)}>{signed(runningCount)}</b></div>
      <div><span>True count</span><b className={tone(trueCount)}>{signed(trueCount, 1)}</b></div>
    </div> : <CountCheck key={state?.roundId + "-" + shoe.remaining + "-" + game.settled} busy={game.busy}
      actual={runningCount} hold={hold}/>}
    {prefs.showShoe && <ShoeStatus shoe={shoe} decksLeft={state?.count.decksRemaining ?? shoe.decks}
      queued={game.shuffle} changed={prefs.decks !== shoe.decks}
      toggle={() => game.setShuffle(!game.shuffle)} />}
  </section>;
}

export function SessionStats({ game, reset }: { game: Game; reset: () => void }) {
  const { won, lost, pushed, net } = game.session;
  return <section className="panel session-panel">
    <div className="row">
      <h2><ChartNoAxesColumn /> Session</h2>
      <button className="icon-button" onClick={reset} title="New session" aria-label="New session"><RotateCcw size={17}/></button>
    </div>
    <div className="record">
      <div><span>Won</span><b>{won}</b></div>
      <div><span>Lost</span><b>{lost}</b></div>
      <div><span>Push</span><b>{pushed}</b></div>
      <div><span>Net</span><b className={tone(net)}>{profit(net)}</b></div>
    </div>
  </section>;
}

export function CountGuide({ open }: { open?: () => void }) {
  return <section className="panel guide">
    <div className="row">
      <h2><BookOpen /> Hi-Lo guide</h2>
      {open && <button className="icon-button" title="Learn Hi-Lo" aria-label="Learn Hi-Lo" onClick={open}><ChevronRight /></button>}
    </div>
    <div className="values-key">
      {[[1, "2 3 4 5 6"], [0, "7 8 9"], [-1, "10 J Q K A"]].map(([value, ranks]) =>
        <div key={value} className="flex items-center gap-3">
          <b className={tone(+value)}>{signed(+value)}</b>
          <span className="flex">{String(ranks).split(" ").map((rank) => <span key={rank}>{rank}</span>)}</span>
        </div>
      )}
    </div>
  </section>;
}
