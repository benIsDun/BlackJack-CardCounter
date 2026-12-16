import { ChartNoAxesColumn, CircleHelp, Layers, Settings2, Spade, Wallet } from "lucide-react";
import { money } from "../utils/blackjack";

export type Mode = "table" | "drill";
export type Panel = "settings" | "guide" | "history" | "reset";

export function GameHeader({ mode, change, open, balance }: {
  mode: Mode; change: (mode: Mode) => void; open: (panel: Panel) => void; balance: number;
}) {
  return <header className="site-header">
    <div className="wrap header-content">
      <h1 className="wordmark">
        <img src="/mark.svg" alt="" width="39" height="40" />
        <span>Blackjack<span className="gold">Lab</span></span>
      </h1>
      <nav aria-label="Practice">
        <button aria-current={mode === "table" ? "page" : undefined} onClick={() => change("table")}>
          <Spade /> Table
        </button>
        <button aria-current={mode === "drill" ? "page" : undefined} onClick={() => change("drill")}>
          <Layers /> Count drill
        </button>
        <button onClick={() => open("history")}><ChartNoAxesColumn /> History</button>
      </nav>
      <div className="header-tools">
        <span className="wallet" aria-label={"Balance " + money(balance)}>
          <Wallet className="gold" size={19} /><span>{money(balance)}</span>
        </span>
        <button className="icon-button" aria-label="How to play" title="How to play" onClick={() => open("guide")}><CircleHelp /></button>
        <button className="icon-button" aria-label="Settings" title="Settings" onClick={() => open("settings")}><Settings2 /></button>
      </div>
    </div>
  </header>;
}
