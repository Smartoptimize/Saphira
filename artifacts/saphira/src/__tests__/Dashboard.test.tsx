import React from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { setupServer } from "msw/node";
import { renderWithProviders } from "./test-utils";
import { buildHandlers, defaultMockState } from "./handlers";

vi.mock("wouter", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}));

import Dashboard from "@/pages/Dashboard";

const server = setupServer(...buildHandlers(defaultMockState()));

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers(...buildHandlers(defaultMockState())));
afterAll(() => server.close());

describe("<Dashboard /> with MSW", () => {
  it("fetches user, progress, challenges and archetype, then renders them", async () => {
    renderWithProviders(<Dashboard />);

    expect(await screen.findByText(/Welcome back, Aria/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("42")).toBeInTheDocument());
    expect(screen.getByText(/Lvl 2/)).toBeInTheDocument();
    expect(screen.getByText("Compliment Three Strangers")).toBeInTheDocument();
    expect(screen.getByText(/\+10 pts/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("The Siren")).toBeInTheDocument());
  });

  it("falls back gracefully when there are no active challenges", async () => {
    const empty = defaultMockState();
    empty.challenges = [];
    server.use(...buildHandlers(empty));

    renderWithProviders(<Dashboard />);
    await waitFor(() => expect(screen.getByText(/No Active Missions/i)).toBeInTheDocument());
  });
});
