import { describe, expect, test } from "vitest";
import { isCorrect, PROBLEMS, starterCode, type Json } from "@/data/problems";

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Independent solutions. They prove that the expected answers on the site are right. */
const solutions: Record<string, (...args: any[]) => Json> = {
  "first-repeat": (badges: number[]) => badges.find((badge, i) => badges.indexOf(badge) < i) ?? -1,
  "pair-budget": (prices: number[], card: number) => {
    for (let j = 1; j < prices.length; j++) for (let i = 0; i < j; i++) if (prices[i] + prices[j] === card) return [i, j];
    return [];
  },
  "balanced-tags": (text: string) => {
    let rest = text.replace(/[^()[\]{}]/g, "");
    for (let before = ""; before !== rest; ) [before, rest] = [rest, rest.replace(/\(\)|\[\]|\{\}/g, "")];
    return rest === "";
  },
  "merge-calendars": (meetings: number[][]) => {
    const busy: number[][] = [];
    for (const [start, end] of [...meetings].sort((a, b) => a[0] - b[0])) {
      const last = busy.at(-1);
      if (last && start <= last[1]) last[1] = Math.max(last[1], end);
      else busy.push([start, end]);
    }
    return busy;
  },
  "longest-streak": (text: string) => {
    let best = 0;
    for (let i = 0; i < text.length; i++) for (let j = i + 1; j <= text.length; j++) if (new Set(text.slice(i, j)).size === j - i) best = Math.max(best, j - i);
    return best;
  },
  "warehouse-search": (temperatures: number[], limit: number) => temperatures.filter((value) => value < limit).length,
  "group-anagrams": (words: string[]) => Object.values(Object.groupBy(words, (word) => [...word].sort().join(""))).map((group) => group!.sort()),
  islands: (map: number[][]) => {
    const grid = map.map((row) => [...row]);
    const drain = (y: number, x: number): void => {
      if (grid[y]?.[x] !== 1) return;
      grid[y][x] = 0;
      drain(y + 1, x); drain(y - 1, x); drain(y, x + 1); drain(y, x - 1);
    };
    let lakes = 0;
    grid.forEach((row, y) => row.forEach((_, x) => { if (grid[y][x] === 1) { lakes++; drain(y, x); } }));
    return lakes;
  },
  "course-order": (count: number, rules: number[][]) => {
    const done = new Set<number>();
    for (let round = 0; round <= count; round++) for (let task = 0; task < count; task++) if (rules.every(([a, b]) => a !== task || done.has(b))) done.add(task);
    return done.size === count;
  },
  "coin-change": (stamps: number[], postage: number) => {
    const best = [0];
    for (let total = 1; total <= postage; total++) best[total] = Math.min(...stamps.map((stamp) => (stamp <= total ? best[total - stamp] + 1 : Infinity)), Infinity);
    return best[postage] === Infinity ? -1 : best[postage];
  },
  stairs: (steps: number) => {
    const ways = [1, 1, 2];
    for (let i = 3; i <= steps; i++) ways[i] = ways[i - 1] + ways[i - 2] + ways[i - 3];
    return ways[steps];
  },
  "max-profit-window": (results: number[]) => Math.max(...results.flatMap((_, i) => results.slice(i).map((__, j) => results.slice(i, i + j + 1).reduce((a, b) => a + b, 0)))),
  "top-k": (tags: string[], count: number) => [...new Set(tags)].sort((a, b) => tags.filter((tag) => tag === b).length - tags.filter((tag) => tag === a).length || (a < b ? -1 : 1)).slice(0, count),
  "rate-limiter": (times: number[], limit: number, window: number) => {
    const allowed: number[] = [];
    return times.map((now) => (allowed.filter((time) => time > now - window).length < limit ? (allowed.push(now), "yes") : "no"));
  },
  "matrix-spiral": (grid: number[][]) => {
    let rest = grid.map((row) => [...row]);
    const out: number[] = [];
    while (rest.length) {
      out.push(...rest.shift()!);
      rest = (rest[0] ?? []).map((_, column) => rest.map((row) => row[column])).reverse();
    }
    return out;
  },
  "shortest-route": (cities: number, roads: number[][], start: number, goal: number) => {
    const cost = Array(cities).fill(Infinity);
    cost[start] = 0;
    for (let i = 0; i < cities; i++) for (const [a, b, price] of roads) { cost[b] = Math.min(cost[b], cost[a] + price); cost[a] = Math.min(cost[a], cost[b] + price); }
    return cost[goal] === Infinity ? -1 : cost[goal];
  },
  "text-distance": function distance(from: string, to: string): number {
    const rows = [...Array(from.length + 1)].map((_, i) => [...Array(to.length + 1)].map((__, j) => (i === 0 ? j : j === 0 ? i : 0)));
    for (let i = 1; i <= from.length; i++) for (let j = 1; j <= to.length; j++) rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + Number(from[i - 1] !== to[j - 1]));
    return rows[from.length][to.length];
  },
  "rain-storage": (heights: number[]) => heights.reduce((total, height, i) => total + Math.min(Math.max(...heights.slice(0, i + 1)), Math.max(...heights.slice(i))) - height, 0),
  "median-latency": (times: number[]) => {
    const sorted = [...times].sort((a, b) => a - b);
    return (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.ceil((sorted.length - 1) / 2)]) / 2;
  },
  "word-break": function split(hashtag: string, words: string[]): boolean {
    return hashtag === "" || words.some((word) => word && hashtag.startsWith(word) && split(hashtag.slice(word.length), words));
  },
};

describe("coding problems", () => {
  test.each(PROBLEMS.map((problem) => [problem.slug, problem] as const))("%s has right answers and clear start code", (slug, problem) => {
    expect(solutions[slug], "add a solution to this test").toBeDefined();
    expect(problem.tests.length).toBeGreaterThanOrEqual(4);
    expect(problem.hints.length).toBeGreaterThan(0);
    for (const { args, expected } of problem.tests) {
      expect(args).toHaveLength(problem.signature.parameters.length);
      const actual = solutions[slug](...structuredClone(args));
      expect(isCorrect(problem, actual, expected), `${JSON.stringify(args)} should be ${JSON.stringify(actual)}, not ${JSON.stringify(expected)}`).toBe(true);
    }
    for (const language of ["javascript", "typescript", "python"] as const) expect(starterCode(problem, language)).not.toMatch(/undefined|\[object/);
    // An empty answer must not pass.
    expect(problem.tests.every((item) => isCorrect(problem, undefined, item.expected))).toBe(false);
  });

  test("each slug is used once", () => expect(new Set(PROBLEMS.map((problem) => problem.slug)).size).toBe(PROBLEMS.length));
});
