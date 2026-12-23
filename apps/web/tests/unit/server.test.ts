import { beforeEach, describe, expect, test } from "vitest";
import { safePath } from "@/lib/utils";
import { agents, divisions, findAgent, searchAgents } from "@/server/catalog";
import { hashPassword, passwordProblem, verifyPassword } from "@/server/passwords";
import { isPrivateIp, resetRateLimits, takeToken, validateExternalUrl } from "../../../../packages/security";

describe("passwords", () => {
  test("match only themselves", async () => {
    const [first, second] = [await hashPassword("a long password"), await hashPassword("a long password")];
    expect(first).not.toBe(second);
    expect(await verifyPassword("a long password", first)).toBe(true);
    expect(await verifyPassword("another password", first)).toBe(false);
    expect(await verifyPassword("a long password", undefined)).toBe(false);
    expect(await verifyPassword("a long password", "not a hash")).toBe(false);
  });
  test("must not be easy", () => {
    for (const weak of ["short", "aaaaaaaaaaaa", "asha.rao@example.com"]) expect(passwordProblem(weak, "asha.rao@example.com"), weak).toBeTruthy();
    expect(passwordProblem("three green boats")).toBeFalsy();
  });
});

test("sign-in never sends people to another site", () => {
  for (const bad of [null, "", "https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "dashboard", "/a\\b"]) expect(safePath(bad), String(bad)).toBe("/dashboard");
  expect(safePath("/settings?x=1#account")).toBe("/settings?x=1#account");
});

describe("outgoing requests", () => {
  test.each(["127.0.0.1", "10.1.2.3", "192.168.0.1", "172.16.0.1", "169.254.169.254", "0.0.0.0", "100.64.0.1", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:7f00:1"])("%s is private", (address) => expect(isPrivateIp(address)).toBe(true));
  test.each(["8.8.8.8", "1.1.1.1", "2606:4700:4700::1111"])("%s is public", (address) => expect(isPrivateIp(address)).toBe(false));
  test.each(["http://localhost/", "http://2130706433/", "http://0x7f.1/", "ftp://example.com/", "https://user:pass@example.com/", "http://metadata.google.internal/"])("%s is refused", (url) => expect(() => validateExternalUrl(url)).toThrow());
});

describe("rate limits", () => {
  beforeEach(resetRateLimits);
  test("stop at the limit and count each caller alone", () => {
    for (let i = 0; i < 3; i++) expect(takeToken("a", 3).allowed).toBe(true);
    expect(takeToken("a", 3)).toMatchObject({ allowed: false });
    expect(takeToken("b", 3).allowed).toBe(true);
  });
});

describe("catalog", () => {
  test("is complete", () => {
    expect(new Set(agents.map((agent) => agent.id)).size).toBe(agents.length);
    expect(divisions.reduce((total, division) => total + division.count, 0)).toBe(agents.length);
    for (const agent of agents) {
      expect(Array.isArray(agent.skills), agent.id).toBe(true);
      expect(agent.description.length, agent.id).toBeGreaterThan(20);
    }
  });
  test("finds the right agent", () => {
    expect(findAgent("nobody")).toBeUndefined();
    expect(searchAgents("salary negotiation").slice(0, 3).map((agent) => agent.id).join(" ")).toMatch(/salary|negotiat|compensation|offer/);
    expect(searchAgents("zzzzqqqq")).toEqual([]);
  });
});
