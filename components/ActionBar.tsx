"use client";

import { useState } from "react";
import type { LegalActions, PlayerAction } from "@/lib/protocol";

interface ActionBarProps {
  legal: LegalActions;
  /** Current pot, for the percentage-of-pot sizing presets. */
  pot: number;
  /** Highest total committed this street; raise sizes are "raise to" amounts above it. */
  currentBet: number;
  onAct: (action: PlayerAction) => void;
}

/** Round to an integer chip count and clamp into [min, max]; never returns NaN. */
function clampAmount(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function ActionBar({ legal, pot, currentBet, onAct }: ActionBarProps) {
  const canSize = legal.canBet || legal.canRaise;
  // A short stack can leave min > max (no legal sized bet); only all-in remains.
  const canSizeInRange = canSize && legal.max >= legal.min;

  // Reset the draft and the submit guard whenever a new turn (new legal) arrives,
  // without the cascading-render cost of an effect.
  const [prevLegal, setPrevLegal] = useState(legal);
  const [draft, setDraft] = useState(String(legal.min));
  const [submitted, setSubmitted] = useState(false);
  const [pickedPreset, setPickedPreset] = useState<string | null>(null);
  if (legal !== prevLegal) {
    setPrevLegal(legal);
    setDraft(String(legal.min));
    setSubmitted(false);
    setPickedPreset(null);
  }

  const amount = clampAmount(Number(draft), legal.min, legal.max);

  // Pot-sized raise: call first, then raise by a fraction of the pot including that call.
  const sizeFor = (fraction: number) =>
    clampAmount(currentBet + fraction * (pot + legal.callAmount), legal.min, legal.max);
  const setSize = (value: number) => setDraft(String(value));

  // Guard against a fast double-click firing two actions before `legal` clears.
  const dispatch = (action: PlayerAction) => {
    if (submitted) return;
    setSubmitted(true);
    onAct(action);
  };

  const presets: Array<{ label: string; value: number }> = [
    { label: "Min", value: legal.min },
    { label: "33%", value: sizeFor(1 / 3) },
    { label: "50%", value: sizeFor(1 / 2) },
    { label: "75%", value: sizeFor(3 / 4) },
    { label: "Pot", value: sizeFor(1) },
  ];
  // Clamping can give several presets the same amount; mark one, preferring the clicked one.
  const matches = presets.filter((p) => p.value === amount);
  const activePreset = (matches.find((p) => p.label === pickedPreset) ?? matches[0])?.label;

  return (
    <div className="action-bar">
      <p className="sr-only" role="status">
        Your turn to act
      </p>
      <div className="action-bar__buttons">
        {legal.canFold && (
          <button className="btn btn--fold" disabled={submitted} onClick={() => dispatch({ type: "fold" })}>
            Fold
          </button>
        )}
        {legal.canCheck && (
          <button className="btn btn--check" disabled={submitted} onClick={() => dispatch({ type: "check" })}>
            Check
          </button>
        )}
        {legal.canCall && (
          <button className="btn btn--call" disabled={submitted} onClick={() => dispatch({ type: "call" })}>
            Call {legal.callAmount}
          </button>
        )}
        {canSize && (
          <button className="btn btn--allin" disabled={submitted} onClick={() => dispatch({ type: "all-in" })}>
            All-in
          </button>
        )}
      </div>

      {canSizeInRange && (
        <div className="action-bar__sizing">
          <div className="action-bar__presets">
            {presets.map((p) => (
              <button
                key={p.label}
                type="button"
                className={`btn btn--preset ${p.label === activePreset ? "btn--preset-on" : ""}`}
                aria-pressed={p.label === activePreset}
                disabled={submitted}
                onClick={() => {
                  setPickedPreset(p.label);
                  setSize(p.value);
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="action-bar__raise">
            <button
              className="action-bar__step"
              type="button"
              aria-label="Decrease bet"
              disabled={submitted}
              onClick={() => setSize(clampAmount(amount - 1, legal.min, legal.max))}
            >
              −
            </button>
            <input
              className="action-bar__slider"
              type="range"
              min={legal.min}
              max={legal.max}
              step={1}
              value={amount}
              aria-label="Bet size"
              aria-valuetext={`${amount} chips`}
              disabled={submitted}
              onChange={(e) => setDraft(e.target.value)}
            />
            <button
              className="action-bar__step"
              type="button"
              aria-label="Increase bet"
              disabled={submitted}
              onClick={() => setSize(clampAmount(amount + 1, legal.min, legal.max))}
            >
              +
            </button>
            <input
              className="action-bar__amount"
              type="number"
              min={legal.min}
              max={legal.max}
              step={1}
              value={draft}
              aria-label="Bet size in chips"
              disabled={submitted}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => setDraft(String(amount))}
            />
            <button
              className="btn btn--raise"
              disabled={submitted}
              onClick={() => dispatch(legal.canRaise ? { type: "raise", amount } : { type: "bet", amount })}
            >
              {legal.canRaise ? "Raise to" : "Bet"} {amount}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
