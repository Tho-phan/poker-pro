import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { LegalActions, PlayerAction } from "@/lib/protocol";
import { ActionBar } from "./ActionBar";

const CALL_OR_RAISE: LegalActions = {
  canFold: true,
  canCheck: false,
  canCall: true,
  callAmount: 5,
  canBet: false,
  canRaise: true,
  min: 20,
  max: 995,
};

const CHECK_OR_BET: LegalActions = {
  canFold: true,
  canCheck: true,
  canCall: false,
  callAmount: 0,
  canBet: true,
  canRaise: false,
  min: 10,
  max: 990,
};

// Short stack: the only legal "raise" is all-in, so min exceeds max.
const SHORT_STACK: LegalActions = {
  canFold: true,
  canCheck: false,
  canCall: true,
  callAmount: 5,
  canBet: false,
  canRaise: true,
  min: 500,
  max: 300,
};

describe("ActionBar", () => {
  it("only renders the actions the server marks legal", () => {
    render(<ActionBar legal={CHECK_OR_BET} pot={100} currentBet={0} onAct={vi.fn()} />);
    expect(screen.getByRole("button", { name: /fold/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /check/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^call/i })).not.toBeInTheDocument();
  });

  it("emits fold with no amount", async () => {
    const onAct = vi.fn<(a: PlayerAction) => void>();
    const user = userEvent.setup();
    render(<ActionBar legal={CALL_OR_RAISE} pot={100} currentBet={10} onAct={onAct} />);
    await user.click(screen.getByRole("button", { name: /fold/i }));
    expect(onAct).toHaveBeenCalledWith({ type: "fold" });
  });

  it("emits call with no amount", async () => {
    const onAct = vi.fn<(a: PlayerAction) => void>();
    const user = userEvent.setup();
    render(<ActionBar legal={CALL_OR_RAISE} pot={100} currentBet={10} onAct={onAct} />);
    await user.click(screen.getByRole("button", { name: /call 5/i }));
    expect(onAct).toHaveBeenCalledWith({ type: "call" });
  });

  it("defaults the sizing input to the min raise and raises to it", async () => {
    const onAct = vi.fn<(a: PlayerAction) => void>();
    const user = userEvent.setup();
    render(<ActionBar legal={CALL_OR_RAISE} pot={100} currentBet={10} onAct={onAct} />);
    await user.click(screen.getByRole("button", { name: /raise to 20/i }));
    expect(onAct).toHaveBeenCalledWith({ type: "raise", amount: 20 });
  });

  it("uses bet (not raise) when only betting is legal", async () => {
    const onAct = vi.fn<(a: PlayerAction) => void>();
    const user = userEvent.setup();
    render(<ActionBar legal={CHECK_OR_BET} pot={100} currentBet={0} onAct={onAct} />);
    await user.click(screen.getByRole("button", { name: /^bet 10/i }));
    expect(onAct).toHaveBeenCalledWith({ type: "bet", amount: 10 });
  });

  it("sizes to a fraction of the pot from the presets", async () => {
    const onAct = vi.fn<(a: PlayerAction) => void>();
    const user = userEvent.setup();
    render(<ActionBar legal={CHECK_OR_BET} pot={200} currentBet={0} onAct={onAct} />);

    await user.click(screen.getByRole("button", { name: "50%" }));
    await user.click(screen.getByRole("button", { name: /^bet 100/i }));
    expect(onAct).toHaveBeenCalledWith({ type: "bet", amount: 100 });
  });

  it("sizes to the full pot from the Pot preset", async () => {
    const onAct = vi.fn<(a: PlayerAction) => void>();
    const user = userEvent.setup();
    render(<ActionBar legal={CHECK_OR_BET} pot={200} currentBet={0} onAct={onAct} />);

    await user.click(screen.getByRole("button", { name: "Pot" }));
    await user.click(screen.getByRole("button", { name: /^bet 200/i }));
    expect(onAct).toHaveBeenCalledWith({ type: "bet", amount: 200 });
  });

  it("shoves the whole stack with all-in", async () => {
    const onAct = vi.fn<(a: PlayerAction) => void>();
    const user = userEvent.setup();
    render(<ActionBar legal={CALL_OR_RAISE} pot={100} currentBet={10} onAct={onAct} />);
    await user.click(screen.getByRole("button", { name: /all-in/i }));
    expect(onAct).toHaveBeenCalledWith({ type: "all-in" });
  });

  it("clamps a typed amount to the legal max", async () => {
    const onAct = vi.fn<(a: PlayerAction) => void>();
    const user = userEvent.setup();
    render(<ActionBar legal={CALL_OR_RAISE} pot={100} currentBet={10} onAct={onAct} />);
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "999999" } });
    await user.click(screen.getByRole("button", { name: /raise to/i }));
    expect(onAct).toHaveBeenCalledWith({ type: "raise", amount: 995 });
  });

  it("rounds a fractional amount to whole chips", async () => {
    const onAct = vi.fn<(a: PlayerAction) => void>();
    const user = userEvent.setup();
    render(<ActionBar legal={CHECK_OR_BET} pot={100} currentBet={0} onAct={onAct} />);
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "12.4" } });
    await user.click(screen.getByRole("button", { name: /^bet/i }));
    expect(onAct).toHaveBeenCalledWith({ type: "bet", amount: 12 });
  });

  it("offers only all-in when the stack is too short for a legal sized raise", async () => {
    const onAct = vi.fn<(a: PlayerAction) => void>();
    const user = userEvent.setup();
    render(<ActionBar legal={SHORT_STACK} pot={100} currentBet={10} onAct={onAct} />);

    expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /raise to/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /all-in/i }));
    expect(onAct).toHaveBeenCalledWith({ type: "all-in" });
  });

  it("does not fire two actions on a fast double-click", () => {
    const onAct = vi.fn<(a: PlayerAction) => void>();
    render(<ActionBar legal={CALL_OR_RAISE} pot={100} currentBet={10} onAct={onAct} />);
    const call = screen.getByRole("button", { name: /call 5/i });
    fireEvent.click(call);
    fireEvent.click(call);
    expect(onAct).toHaveBeenCalledTimes(1);
  });

  it("gives the sizing controls accessible names", () => {
    render(<ActionBar legal={CALL_OR_RAISE} pot={100} currentBet={10} onAct={vi.fn()} />);
    expect(screen.getByLabelText("Bet size")).toBeInTheDocument();
    expect(screen.getByLabelText("Bet size in chips")).toBeInTheDocument();
  });

  it("resets the sizing input when a new turn (new legal) arrives", () => {
    const { rerender } = render(<ActionBar legal={CALL_OR_RAISE} pot={100} currentBet={10} onAct={vi.fn()} />);
    expect(screen.getByRole("spinbutton")).toHaveValue(20);
    rerender(<ActionBar legal={{ ...CHECK_OR_BET }} pot={100} currentBet={0} onAct={vi.fn()} />);
    expect(screen.getByRole("spinbutton")).toHaveValue(10);
  });

  const FACING_RAISE: LegalActions = { ...CALL_OR_RAISE, callAmount: 45, min: 80, max: 1000 };

  it.each([
    ["33%", 90],
    ["50%", 113],
    ["75%", 146],
    ["Pot", 180],
  ])("sizes a %s raise on top of the call", async (preset, expected) => {
    const user = userEvent.setup();
    render(<ActionBar legal={FACING_RAISE} pot={90} currentBet={45} onAct={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: preset }));
    expect(screen.getByRole("spinbutton")).toHaveValue(expected);
  });

  it("includes the current bet when there is nothing to call (big blind option)", async () => {
    const user = userEvent.setup();
    const legal = { ...CHECK_OR_BET, canBet: false, canRaise: true, min: 20 };
    render(<ActionBar legal={legal} pot={30} currentBet={10} onAct={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Pot" }));
    expect(screen.getByRole("spinbutton")).toHaveValue(40);
  });

  it("marks only one preset when several clamp to the same amount", () => {
    render(<ActionBar legal={{ ...FACING_RAISE, min: 500 }} pot={90} currentBet={45} onAct={vi.fn()} />);
    expect(screen.getAllByRole("button", { pressed: true })).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Min" })).toHaveAttribute("aria-pressed", "true");
  });

  it("keeps the clicked preset marked when it shares an amount with an earlier one", async () => {
    const user = userEvent.setup();
    render(<ActionBar legal={{ ...FACING_RAISE, min: 500 }} pot={90} currentBet={45} onAct={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Pot" }));
    expect(screen.getByRole("button", { name: "Pot" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByRole("button", { pressed: true })).toHaveLength(1);
  });
});
