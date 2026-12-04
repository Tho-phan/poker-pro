import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useGame, type GameState } from "@/lib/useGame";
import type { WireTableState } from "@/lib/protocol";
import Home from "./page";

vi.mock("@/lib/useGame", () => ({ useGame: vi.fn() }));

const join = vi.fn();

function finalTable(yourStack: number, handInProgress = false, botStack = 2000): WireTableState {
  const player = { committedThisStreet: 0, committedTotal: 0, status: "active" as const, hole: null };
  return {
    players: [
      { ...player, id: "human-1", seat: 0, stack: yourStack, isBot: false },
      { ...player, id: "bot-1", seat: 1, stack: botStack, isBot: true },
    ],
    board: [],
    street: "river",
    pot: 0,
    currentBet: 0,
    actingPlayerId: null,
    buttonIndex: 0,
    handInProgress,
  };
}

function renderWith(overrides: Partial<GameState>) {
  const state: GameState = {
    status: "joined",
    playerId: "human-1",
    seat: 0,
    table: finalTable(0),
    legal: null,
    lastResult: null,
    error: null,
    ...overrides,
  };
  vi.mocked(useGame).mockReturnValue({ state, join, act: vi.fn(), dismissError: vi.fn() });
  return render(<Home />);
}

const outOfChips = () => screen.queryByText(/out of chips/i);

describe("Home — running out of chips", () => {
  beforeEach(() => {
    join.mockClear();
  });

  it("keeps the final table on screen and says you are out", () => {
    renderWith({});
    expect(outOfChips()).toBeInTheDocument();
    expect(screen.getByText("You")).toBeInTheDocument();
  });

  it("starts a new game from the message", async () => {
    const user = userEvent.setup();
    renderWith({});
    await user.click(screen.getByRole("button", { name: "New game" }));
    expect(join).toHaveBeenCalledWith("Player");
  });

  it("says nothing while you are all-in and the hand is still running", () => {
    renderWith({ table: finalTable(0, true) });
    expect(outOfChips()).not.toBeInTheDocument();
  });

  it("says nothing between hands while you still have chips", () => {
    renderWith({ table: finalTable(500) });
    expect(outOfChips()).not.toBeInTheDocument();
  });

  it("offers only Reconnect once the connection has closed", () => {
    renderWith({ status: "closed" });
    expect(screen.queryByRole("button", { name: "New game" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reconnect" })).toBeInTheDocument();
  });
});

const youWon = () => screen.queryByText(/you won the game/i);

describe("Home — winning all the chips", () => {
  beforeEach(() => {
    join.mockClear();
  });

  it("says you won once every opponent is out of chips", () => {
    renderWith({ table: finalTable(2000, false, 0) });
    expect(youWon()).toBeInTheDocument();
    expect(outOfChips()).not.toBeInTheDocument();
    expect(screen.getByText("You")).toBeInTheDocument();
  });

  it("starts a new game from the win message", async () => {
    const user = userEvent.setup();
    renderWith({ table: finalTable(2000, false, 0) });
    await user.click(screen.getByRole("button", { name: "New game" }));
    expect(join).toHaveBeenCalledWith("Player");
  });

  it("says nothing while opponents are all-in and the hand is still running", () => {
    renderWith({ table: finalTable(2000, true, 0) });
    expect(youWon()).not.toBeInTheDocument();
  });

  it("says nothing between hands while an opponent still has chips", () => {
    const table = finalTable(2000, false, 0);
    const second = { ...table.players[1]!, id: "bot-2", seat: 2, stack: 10 };
    renderWith({ table: { ...table, players: [...table.players, second] } });
    expect(youWon()).not.toBeInTheDocument();
  });

  it("offers only Reconnect once the connection has closed", () => {
    renderWith({ status: "closed", table: finalTable(2000, false, 0) });
    expect(youWon()).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "New game" })).not.toBeInTheDocument();
  });
});
