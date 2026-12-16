import { useEffect, useState } from "react";
import { Check, Minus, Pause, Play, Plus, RotateCcw, Timer } from "lucide-react";
import { hiLoValue, shuffledShoe } from "@shared/game";
import { SUIT_META, type Card } from "@shared/types";
import { signed, tone } from "../utils/blackjack";
import { CardBack, CardFace } from "./cards";
import { CountGuide } from "./CountStatus";

type Phase = "ready" | "playing" | "paused" | "answer" | "result";

export function CountDrill({ paused }: { paused: boolean }) {
  const [length, setLength] = useState(20);
  const [pace, setPace] = useState(1000);
  const [cards, setCards] = useState<Card[]>([]);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("ready");
  const [guess, setGuess] = useState("0");
  const [score, setScore] = useState({ correct: 0, attempts: 0, streak: 0 });
  const actual = cards.reduce((n, card) => n + hiLoValue(card), 0);
  const correct = Number(guess) === actual;
  const ready = phase === "ready";
  const playing = phase === "playing";
  const result = phase === "result";

  function start() {
    setCards(shuffledShoe(1).slice(0, length));
    setIndex(0);
    setGuess("0");
    setPhase("playing");
  }

  useEffect(() => {
    if (paused || !playing) return;
    const timer = window.setTimeout(() => {
      if (index + 1 === length) setPhase("answer");
      else setIndex(index + 1);
    }, pace);
    return () => clearTimeout(timer);
  }, [index, length, pace, paused, playing]);

  return <div className="game-layout drill">
    <div className="game-board">
      <section className="felt drill-felt">
        <div className="felt-trim" aria-hidden="true" />
        <div className="text-center grid justify-items-center gap-5 relative">
          {ready ? <>
            <div className="drill-card"><CardBack /></div>
            <h2>Count drill</h2>
            <p>Keep a running count as the cards appear.<br/>Enter your final count at the end.</p>
          </> : result ? <>
            <h2>{correct ? "Correct!" : "Count missed"}</h2>
            <p role="status">Your count <b>{signed(Number(guess))}</b> · Actual count <b>{signed(actual)}</b></p>
            <div className="review">
              {cards.map((card, i) => <div key={i}>
                {card.rank}{SUIT_META[card.suit].symbol}
                <b className={tone(hiLoValue(card))}>{signed(hiLoValue(card))}</b>
              </div>)}
            </div>
          </> : phase === "answer" ? <>
            <h2>What’s the final count?</h2>
            <form id="answer" className="flex items-center gap-3" onSubmit={(e) => {
              e.preventDefault();
              if (!/^[+-]?\d+$/.test(guess)) return;
              setScore({ attempts: score.attempts + 1, correct: score.correct + Number(correct),
                streak: correct ? score.streak + 1 : 0 });
              setPhase("result");
            }}>
              <button className="btn" type="button" aria-label="Subtract one" onClick={() => setGuess(String((Number(guess) || 0) - 1))}><Minus/></button>
              <input aria-label="Final count" className="answer" autoFocus value={guess} onFocus={(e) => e.target.select()}
                onChange={(e) => { if (/^[+-]?\d{0,3}$/.test(e.target.value)) setGuess(e.target.value); }}/>
              <button className="btn" type="button" aria-label="Add one" onClick={() => setGuess(String((Number(guess) || 0) + 1))}><Plus/></button>
            </form>
          </> : <>
            <div className="round">{playing ? "Card " + (index + 1) + " of " + length : "Paused"}</div>
            <div key={index} className="drill-card">{playing ? <CardFace card={cards[index]}/> : <CardBack />}</div>
          </>}
        </div>
      </section>
      <div className="action-bar flex items-center justify-center gap-3">
        {ready || result ? <button className="btn primary flex-1" onClick={start}><Play/>{result ? "Try again" : "Start drill"}</button>
          : <>
            <button className="btn" onClick={() => setPhase("ready")}><RotateCcw/>Reset</button>
            {phase === "answer" ? <button className="btn primary flex-1" type="submit" form="answer"
              disabled={!/^[+-]?\d+$/.test(guess)}><Check/>Check count</button> :
              <button className="btn primary flex-1" onClick={() => setPhase(playing ? "paused" : "playing")}>
                {playing ? <Pause/> : <Play/>}{playing ? "Pause" : "Resume"}
              </button>}
          </>}
      </div>
    </div>
    <aside>
      <section className="panel grid gap-5">
        <h2><Timer/> Drill settings</h2>
        <label className="row">Cards
          <select value={length} disabled={!ready && !result} onChange={(e) => setLength(+e.target.value)}>
            {[5, 10, 20, 30, 40].map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
        <label className="row">Time per card
          <select value={pace} onChange={(e) => setPace(+e.target.value)}>
            {[300, 500, 750, 1000, 1500, 2000, 3000].map((ms) => <option key={ms} value={ms}>{ms / 1000} s</option>)}
          </select>
        </label>
      </section>
      <section className="panel grid gap-3">
        <h2>Drill results</h2>
        <div className="row"><span>Correct</span><strong>{score.correct} / {score.attempts}</strong></div>
        <div className="row"><span>Current streak</span><strong>{score.streak}</strong></div>
      </section>
      <CountGuide />
    </aside>
  </div>;
}
