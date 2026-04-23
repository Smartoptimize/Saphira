import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "./test-utils";

const mutate = vi.fn();

vi.mock("wouter", () => ({
  useLocation: () => ["/onboarding", vi.fn()],
}));

vi.mock("@workspace/api-client-react", () => ({
  useCompleteOnboarding: () => ({ mutate, isPending: false }),
  getGetCurrentUserQueryKey: () => ["/api/users/me"],
}));

import Onboarding from "@/pages/Onboarding";

beforeEach(() => {
  mutate.mockReset();
});

describe("<Onboarding /> step 1 validation", () => {
  it("disables Continue until name and city are filled", () => {
    renderWithProviders(<Onboarding />);

    const continueBtn = screen.getByRole("button", { name: /continue/i });
    expect(continueBtn).toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText(/first name/i), {
      target: { value: "Aria" },
    });
    expect(continueBtn).toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText(/city/i), {
      target: { value: "Brooklyn" },
    });
    expect(continueBtn).toBeEnabled();
  });

  it("enforces age verification on step 2", () => {
    renderWithProviders(<Onboarding />);

    fireEvent.change(screen.getByPlaceholderText(/first name/i), { target: { value: "Aria" } });
    fireEvent.change(screen.getByPlaceholderText(/city/i), { target: { value: "Brooklyn" } });
    fireEvent.click(screen.getByRole("button", { name: /continue/i }));

    expect(screen.getByText(/Age Verification/i)).toBeInTheDocument();
    const continueBtn = screen.getByRole("button", { name: /continue/i });
    expect(continueBtn).toBeDisabled();

    fireEvent.click(screen.getByRole("checkbox"));
    expect(continueBtn).toBeEnabled();
  });
});
