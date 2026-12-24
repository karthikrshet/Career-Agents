import { beforeEach, describe, expect, test, vi } from "vitest";
import { exportData, migrateState, readBackup, useStore } from "@/lib/store";

const saved = new Map<string, string>();
vi.stubGlobal("localStorage", { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => void saved.set(key, value), removeItem: (key: string) => void saved.delete(key) });

beforeEach(() => useStore.getState().reset());

describe("data from older versions", () => {
  const old = {
    profile: { name: "Asha Rao", targetRole: "Backend engineer" },
    jobApplications: [{ id: "one", company: "Example Bank", role: "Engineer", status: "Interviewing", appliedDate: "2026-05-01T10:00:00Z" }, { id: "broken" }],
    copilotSessions: [{ id: "chat", title: "Resume", messages: [{ role: "user", content: "Hi" }, { role: "assistant", content: "Hello" }] }],
    settings: { theme: "light", keys: { groq: ["", "my-key"] }, aiProvider: { provider: "gemini", apiKey: "other-key" } },
    resumeAnalysis: { overallScore: 99 },
  };

  test("keeps what the person wrote and drops made-up scores", () => {
    const next = migrateState(old, 0);
    expect(next.profile?.name).toBe("Asha Rao");
    expect(next.applications).toHaveLength(1);
    expect(next.applications?.[0]).toMatchObject({ company: "Example Bank", appliedDate: "2026-05-01" });
    expect(next.chats?.[0].messages).toHaveLength(2);
    expect(next.ai?.keys).toEqual({ groq: "my-key", gemini: "other-key" });
    expect(next.theme).toBe("light");
    expect(next).not.toHaveProperty("resume");
  });

  test.each([null, undefined, "text", 5, [], { jobApplications: "no", settings: null, copilotSessions: [null, 3] }])("survives damaged data: %j", (saved) => {
    expect(() => migrateState(saved, 0)).not.toThrow();
  });
});

describe("backups", () => {
  test("come back the same, without keys", () => {
    const { saveApplication, setAi, saveCode, setTheme } = useStore.getState();
    saveApplication({ company: "Example Co", role: "Engineer", notes: "Ask about the team" });
    setAi({ provider: "groq", keys: { groq: "a-secret-key" } });
    saveCode("stairs:python", "def f(): pass");
    setTheme("light");
    const file = JSON.stringify(exportData());
    expect(file).not.toContain("a-secret-key");
    useStore.getState().reset();
    useStore.getState().restore(readBackup(JSON.parse(file)));
    const state = useStore.getState();
    expect(state.applications[0]).toMatchObject({ company: "Example Co", notes: "Ask about the team" });
    expect(state.code["stairs:python"]).toBe("def f(): pass");
    expect(state.theme).toBe("light");
  });

  test("damaged parts are left out", () => {
    const data = readBackup({ applications: [{ company: "A", role: "B" }, null, "x"], chats: "no", solved: [], profile: { name: 5, targetRole: "Engineer" }, setTheme: "gone", theme: 7 });
    expect(data.applications).toHaveLength(1);
    expect(data.profile).toMatchObject({ name: "", targetRole: "Engineer" });
    for (const name of ["chats", "solved", "setTheme", "theme"]) expect(data).not.toHaveProperty(name);
  });
});

test("a deleted application is remembered until the server knows", () => {
  const { id } = useStore.getState().saveApplication({ company: "A", role: "B" });
  useStore.getState().deleteApplication(id);
  expect(useStore.getState()).toMatchObject({ applications: [], deletedApplications: [id] });
});
