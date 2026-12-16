import { useId } from "react";
import { SUIT_META, type Card, type Suit } from "@shared/types";
import backArt from "./card-back.svg";
import "./cards.css";

// All suit paths share a 20 × 20 view box, centred on the origin.
const suits: Record<Suit, string> = {
  hearts: "M0 9C-2 6-10 1-10-4A5.35 5.35 0 0 1 0-6A5.35 5.35 0 0 1 10-4C10 1 2 6 0 9Z",
  diamonds: "M0-10Q3-4 8 0Q3 4 0 10Q-3 4-8 0Q-3-4 0-10Z",
  spades: "M0-10C-2-7-9.5-2-9.5 2A5 5 0 0 0-1 5Q-1.5 8-4 10H4Q1.5 8 1 5A5 5 0 0 0 9.5 2C9.5-2 2-7 0-10Z",
  clubs: "M-2.4-.9A4.9 4.9 0 1 1 2.4-.9A4.9 4.9 0 1 1 1 5Q1.5 8 4 10H-4Q-1.5 8-1 5A4.9 4.9 0 1 1-2.4-.9Z",
};

function Pip({ suit, x, y, size }: { suit: Suit; x: number; y: number; size: number }) {
  return <path d={suits[suit]} transform={`translate(${x} ${y}) scale(${size / 20})`} />;
}

function Index({ rank, suit }: Card) {
  return (
    <g>
      <text x="13" y="22" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="22" fontWeight="700"
        transform={rank === "10" ? "translate(2.34 0) scale(.82 1)" : undefined}>
        {rank}
      </text>
      <Pip suit={suit} x={13} y={32} size={14} />
    </g>
  );
}

// Vertical positions of paired pips and single pips on the centre line.
const layouts = {
  "2": { pairs: [], singles: [22, 118] },
  "3": { pairs: [], singles: [22, 70, 118] },
  "4": { pairs: [22, 118], singles: [] },
  "5": { pairs: [22, 118], singles: [70] },
  "6": { pairs: [22, 70, 118], singles: [] },
  "7": { pairs: [22, 70, 118], singles: [46] },
  "8": { pairs: [22, 70, 118], singles: [46, 94] },
  "9": { pairs: [22, 54, 86, 118], singles: [70] },
  "10": { pairs: [22, 54, 86, 118], singles: [38, 102] },
};

function Spots({ rank, suit }: { rank: keyof typeof layouts; suit: Suit }) {
  const { pairs, singles } = layouts[rank];
  const size = pairs.length === 4 ? 17 : 19;
  const pip = (x: number, y: number) =>
    <Pip key={x + "-" + y} suit={suit} x={x} y={y} size={y > 70 ? -size : size} />;
  return (
    <>
      {pairs.flatMap((y) => [pip(33, y), pip(67, y)])}
      {singles.map((y) => pip(50, y))}
    </>
  );
}

function Court({ rank, suit }: Card) {
  const id = useId();
  const gold = "#f2bd43";
  const red = "#c5223f";
  const blue = "#204c88";
  const ink = "#131d2a";
  const ivory = "#fff9e9";
  const coat = SUIT_META[suit].color === "red" ? blue : red;
  const sash = coat === red ? blue : red;
  return (
    <g transform="translate(24.08 18.16) scale(.48)">
      <rect width="108" height="216" fill={ivory} stroke={ink} strokeWidth="2" />
      <g id={id}>
        <Pip suit={suit} x={18} y={18} size={28} />
        <g stroke={ink} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
          {/* Mantle and contrasting, jewelled sash */}
          <path fill={coat} d="M1 108V89Q16 77 43 70L75 65Q93 66 107 81V108Z" />
          <path fill={gold} d="M22 78L38 72L70 108H46ZM88 68L104 78L86 108H70Z" />
          <path fill={sash} d="M34 73L55 69L73 86L88 68L97 72L77 108H63Z" />
          <path fill="none" stroke={ivory} d="M40 74L67 104M93 73L76 103M95 104L105 85" />
          <path fill={gold} d="M71 84L80 95L71 106L62 95Z" />
          <path fill={coat} d="M71 90L75 95L71 100L67 95Z" />
          {/* Hair, profile and collar */}
          <path fill={ink} d="M48 23Q34 34 40 49Q32 55 37 64Q29 72 43 77L54 73Q70 85 87 71Q100 72 97 59Q104 49 91 31Z" />
          <path fill="none" stroke={gold} d="M46 32Q38 45 47 52T41 69M94 45Q87 50 93 59T84 68M88 41Q81 51 87 59T79 70" />
          <path fill={ivory} d="M56 56L54 70L69 81L82 65L78 47Z" />
          <path fill={ivory} d="M50 28L49 39L43 50L50 51L50 60Q51 68 62 65Q74 62 76 50Q83 53 82 43Q80 39 76 43L70 30Z" />
          <path fill="none" d="M51 38Q57 35 62 39M52 42L60 43M73 47L77 44" />
          <path d="M50 56L57 55" stroke={rank === "Q" ? red : ink} strokeWidth={rank === "Q" ? 3 : 2} />
          <circle cx="55" cy="43" r="1.4" fill={ink} />
          {rank === "K" && (
            <path fill={ink} d="M45 57Q52 48 61 54L68 51L76 45Q75 68 50 78L48 60L55 62L62 58L54 55Z" />
          )}
          {rank === "Q" && <circle cx="79" cy="54" r="4" fill={gold} />}
          {rank === "J" ? (
            <g>
              <path fill={sash} d="M40 30Q32 17 54 11Q70 1 92 15Q107 28 87 36Z" />
              <path fill={ivory} d="M70 28Q83 2 103 6Q97 25 70 28Z" />
              <path fill="none" d="M73 27L95 12" />
            </g>
          ) : (
            <g>
              <path fill={gold} d="M46 29L40 8L51 16L57 5L67 17L77 5L83 19L96 10L89 35Z" />
              <path fill={sash} d="M57 15L62 22L53 21ZM77 16L81 24L71 23Z" />
            </g>
          )}
          <path fill={gold} d="M43 21L92 27L89 37L41 30Z" />
          <path fill={red} d="M61 28L68 24L74 29L67 33Z" />
          <path fill="none" d="M49 25L55 26M79 30L85 31" />
          {/* King, queen and jack carry a sword, a rose and a sceptre. */}
          <path fill={gold} d="M13 53H20V108H13Z" />
          {rank === "K" ? (
            <g>
              <path fill={ivory} d="M10 78V48L16 35L23 48V78Z" />
              <path fill="none" d="M16 43V77" />
              <path fill={gold} d="M4 76H29V83H4Z" />
            </g>
          ) : rank === "Q" ? (
            <g>
              <path fill={blue} d="M15 76Q4 76 4 64Q15 64 15 76ZM19 82Q19 69 31 70Q29 81 19 82Z" />
              <path fill={red} d="M10 45Q15 31 23 44Q35 41 29 54Q31 66 17 61Q3 67 5 54Q-1 44 10 45Z" />
              <circle cx="17" cy="51" r="6" fill={gold} />
            </g>
          ) : (
            <g>
              <path fill={gold} d="M16 36L29 55L16 70L4 55Z" />
              <path fill={blue} d="M16 44L22 55L16 62L11 55Z" />
            </g>
          )}
          <path fill={ivory} d="M10 89H21Q26 82 30 91L32 102H13Q7 101 10 89Z" />
          <path fill="none" d="M10 94H19M10 98H19" />
        </g>
      </g>
      <use href={`#${id}`} transform="rotate(180 54 108)" />
    </g>
  );
}

const rankNames: Record<string, string> = { A: "Ace", K: "King", Q: "Queen", J: "Jack" };

export function CardFace({ card, className = "" }: { card: Card; className?: string }) {
  const { rank, suit } = card;
  return (
    <svg className={`playing-card ${className}`} viewBox="0 0 100 140"
      role="img" aria-label={`${rankNames[rank] ?? rank} of ${suit}`}
      fill={SUIT_META[suit].color === "red" ? "#c11d39" : "#101a29"}>
      <Index {...card} />
      <g transform="rotate(180 50 70)"><Index {...card} /></g>
      {rank === "A" ? <Pip suit={suit} x={50} y={70} size={44} />
        : rank === "K" || rank === "Q" || rank === "J" ? <Court {...card} />
        : <Spots rank={rank} suit={suit} />}
    </svg>
  );
}

export function CardBack({ className = "" }: { className?: string }) {
  return <img className={`playing-card ${className}`} alt="Face-down card" src={backArt} draggable={false} />;
}
