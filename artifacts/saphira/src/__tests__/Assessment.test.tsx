import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen, fireEvent, waitFor } from "@testing-library/react";
import { renderWithProviders } from "./test-utils";

const mutate = vi.fn();
const setLocation = vi.fn();

vi.mock("wouter", () => ({
  useLocation: () => ["/assessment", setLocation],
}));

vi.mock("@workspace/api-client-react", () => ({
  useSubmitArchetypeAssessment: () => ({
    mutate,
    isPending: false,
  }),
  getGetCurrentUserQueryKey: () => ["/api/users/me"],
}));

import Assessment from "@/pages/Assessment";

beforeEach(() => {
  mutate.mockReset();
  setLocation.mockReset();
});

describe("<Assessment />", () => {
  it("walks through all five questions and submits 1-indexed answers", async () => {
    renderWithProviders(<Assessment />);

    expect(screen.getByText(/1 \/ 5/)).toBeInTheDocument();

    // Click the first option on each question; expected answers become [1,1,1,1,1]
    for (let i = 1; i <= 5; i++) {
      const counter = await screen.findByText(new RegExp(`${i} / 5`));
      expect(counter).toBeInTheDocument();
      const allButtons = screen.getAllByRole("button");
      // The 5 answer buttons are the only buttons in the card
      fireEvent.click(allButtons[0]);
    }

    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
    expect(mutate.mock.calls[0][0]).toEqual({ data: { answers: [1, 1, 1, 1, 1] } });
  });

  it("shows the result screen when the mutation resolves", async () => {
    mutate.mockImplementation((_args, opts) => {
      opts.onSuccess({
        archetype: {
          name: "The Siren",
          description: "Mysterious and magnetic",
          strengths: "Captivating presence",
          growthEdges: "Vulnerability",
          flirtingStyle: "Magnetic gaze",
        },
      });
    });

    renderWithProviders(<Assessment />);
    for (let i = 0; i < 5; i++) {
      const allButtons = screen.getAllByRole("button");
      fireEvent.click(allButtons[0]);
    }

    expect(await screen.findByText("The Siren")).toBeInTheDocument();
    expect(screen.getByText(/Mysterious and magnetic/)).toBeInTheDocument();
  });
});
