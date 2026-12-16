import { useState } from "react";
import { STARTING_BALANCE } from "@shared/game";
import { GameHeader, type Mode, type Panel } from "./components/GameHeader";
import { BlackjackTable } from "./components/BlackjackTable";
import { CountStatus, CountGuide, SessionStats } from "./components/CountStatus";
import { CountDrill } from "./components/CountDrill";
import { Actions } from "./components/Actions";
import { Dialog, Guide, History, Settings } from "./components/Dialogs";
import { useBlackjackGame } from "./hooks/useBlackjackGame";
import { usePreferences } from "./hooks/usePreferences";
import { useVisibility } from "./hooks/useVisibility";

export default function App() {
  const [session, setSession] = useState(0);
  return <Trainer key={session} restart={() => setSession(session + 1)}/>;
}

function Trainer({ restart }: { restart: () => void }) {
  const [mode, setMode] = useState<Mode>("table");
  const [panel, open] = useState<Panel | null>(null);
  const [editing, hold] = useState(false);
  const { prefs, update } = usePreferences();
  const paused = useVisibility() || !!panel;
  const game = useBlackjackGame(prefs, paused || mode !== "table", editing);
  const close = () => open(null);
  const reset = () => open("reset");
  return <>
    <GameHeader mode={mode} change={setMode} open={open} balance={game.state?.balance ?? STARTING_BALANCE}/>
    <main className="wrap">
      <div hidden={mode !== "table"}>
        <div className="game-layout">
          <div className="game-board">
            <BlackjackTable game={game} prefs={prefs} />
            <Actions game={game} reset={reset} hold={hold} />
          </div>
          <aside aria-label="Practice tools">
            <CountStatus game={game} prefs={prefs} update={update} hold={hold}/>
            <SessionStats game={game} reset={reset} />
            <CountGuide open={() => open("guide")} />
          </aside>
        </div>
      </div>
      <div hidden={mode !== "drill"}>
        <CountDrill paused={paused || mode !== "drill"} />
      </div>
    </main>
    {panel && <Dialog panel={panel} close={close}>
      {panel === "settings" && <Settings prefs={prefs} update={update} close={close}/>}
      {panel === "guide" && <Guide/>}
      {panel === "history" && <History game={game} count={prefs.showCount}/>}
      {panel === "reset" && <>
        <p className="muted">This clears the current hand, history and drill scores. You’ll get a fresh shoe and $1,000 in practice chips.</p>
        <div className="flex justify-end gap-2 mt-6">
          <button className="btn" onClick={close}>Cancel</button>
          <button className="btn primary" onClick={restart}>Start new session</button>
        </div>
      </>}
    </Dialog>}
  </>;
}
