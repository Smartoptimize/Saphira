import { http, HttpResponse } from "msw";

export interface MockState {
  user: {
    authId: string;
    name: string;
    email: string | null;
    archetypeId: number | null;
    onboardingComplete: boolean;
    isAdmin: boolean;
  };
  progress: {
    datingEnergyScore: number;
    streak: number;
    level: number;
    totalPoints: number;
  };
  challenges: Array<{
    id: number;
    title: string;
    description: string;
    category: string;
    difficulty: string;
    points: number;
    active: boolean;
  }>;
  archetype: { id: number; name: string; flirtingStyle: string } | null;
}

export function defaultMockState(): MockState {
  return {
    user: {
      authId: "test-user-1",
      name: "Aria",
      email: "aria@test.local",
      archetypeId: 1,
      onboardingComplete: true,
      isAdmin: false,
    },
    progress: { datingEnergyScore: 42, streak: 3, level: 2, totalPoints: 150 },
    challenges: [
      {
        id: 1,
        title: "Compliment Three Strangers",
        description: "Practice warmth in everyday encounters.",
        category: "Confidence",
        difficulty: "easy",
        points: 10,
        active: true,
      },
    ],
    archetype: { id: 1, name: "The Siren", flirtingStyle: "Magnetic gaze" },
  };
}

export function buildHandlers(state: MockState) {
  return [
    http.get("/api/auth/user", () =>
      HttpResponse.json({ user: { id: state.user.authId, email: state.user.email } }),
    ),
    http.get("/api/users/me", () => HttpResponse.json(state.user)),
    http.get("/api/progress", () =>
      HttpResponse.json({ id: 1, userId: state.user.authId, ...state.progress }),
    ),
    http.get("/api/challenges", () => HttpResponse.json(state.challenges)),
    http.get("/api/archetypes/:id", ({ params }) => {
      if (state.archetype && state.archetype.id === Number(params.id)) {
        return HttpResponse.json(state.archetype);
      }
      return HttpResponse.json({ error: "not found" }, { status: 404 });
    }),
  ];
}
