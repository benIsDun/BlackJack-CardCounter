import { useId } from "react";

// The chip edges are drawn separately to give the stacks a shallow perspective.
export function Chips() {
  const id = useId();
  const chip = (x: number, y: number, height: number, face: string, edge: string) =>
    <g transform={`translate(${x} ${y})`}>
      {Array.from({ length: height }, (_, n) =>
        <g key={n} transform={`translate(0 ${-4 * n})`}>
          <path d="M-22 0v4a22 11 0 0 0 44 0V0" fill={edge} stroke="#1119" strokeWidth=".6"/>
          <path d="M-20 4v4m10 2v4M4 11v4M17 7v4" stroke="#e8d9b7" strokeWidth="4"/>
          <ellipse rx="22" ry="11" fill={face} stroke="#171623" strokeWidth=".6"/>
        </g>)}
      <g transform={`translate(0 ${4 - 4 * height}) scale(1 .5)`}>
        <circle r="19" fill="none" stroke="#fff3d9" strokeWidth="5" strokeDasharray="6 8.92"/>
        <circle r="14" fill="none" stroke="#ffeed6" strokeWidth="1.2"/>
        <path d="M0 -11C-18 2 -7 9 -1 4L-4 10H4L1 4C7 9 18 2 0 -11" fill="#fff1cc"/>
      </g>
    </g>;
  return <svg aria-hidden="true" width="85" height="60" viewBox="0 0 96 66" className="chips">
    <defs><radialGradient id={id}><stop stopOpacity=".6"/><stop offset="1" stopOpacity="0"/></radialGradient></defs>
    <ellipse cx="48" cy="51" rx="50" ry="15" fill={`url(#${id})`} />
    {chip(67, 33, 3, "#263e6b", "#172947")}
    {chip(27, 40, 7, "#e04a47", "#952a30")}
    {chip(56, 49, 2, "#e0a63a", "#96601d")}
  </svg>;
}
