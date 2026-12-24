/** Original practice problems. Every test runs in the browser against the person's own code. */
export type Type = "int" | "float" | "bool" | "string" | "int[]" | "string[]" | "int[][]" | "string[][]";
export type Json = number | string | boolean | null | Json[];

export interface Problem {
  slug: string;
  title: string;
  level: "Easy" | "Medium" | "Hard";
  topics: string[];
  statement: string;
  limits: string[];
  signature: { name: string; parameters: [name: string, type: Type][]; returns: Type };
  /** "any-order" ignores the order of the outer list. */
  compare?: "exact" | "any-order" | "close";
  /** The first two are shown as examples. */
  tests: { args: Json[]; expected: Json }[];
  hints: string[];
}

export const PROBLEMS: Problem[] = [
  {
    slug: "first-repeat", title: "First repeated badge", level: "Easy", topics: ["Hash set"],
    statement: "An office door logs badge numbers in the order people enter. Return the first badge number that appears a second time, reading from left to right. Return -1 when nobody enters twice.",
    limits: ["0 to 100,000 entries"], signature: { name: "firstRepeat", parameters: [["badges", "int[]"]], returns: "int" },
    tests: [{ args: [[4, 7, 2, 7, 4]], expected: 7 }, { args: [[1, 2, 3]], expected: -1 }, { args: [[]], expected: -1 }, { args: [[5, 5]], expected: 5 }, { args: [[3, 1, 2, 2, 1, 3]], expected: 2 }, { args: [[0, -1, 0]], expected: 0 }],
    hints: ["You need to know quickly whether you have seen a number before.", "A set gives that answer in constant time."],
  },
  {
    slug: "pair-budget", title: "Two gifts, one budget", level: "Easy", topics: ["Hash map"],
    statement: "You have a list of gift prices and a gift card. Return the positions of two different gifts whose prices add up to exactly the value of the card, smaller position first. If several pairs work, return the one whose second position is smallest. Return an empty list when no pair works.",
    limits: ["Up to 100,000 prices", "Prices can repeat"], signature: { name: "pairBudget", parameters: [["prices", "int[]"], ["card", "int"]], returns: "int[]" },
    tests: [{ args: [[8, 3, 5, 12], 15], expected: [1, 3] }, { args: [[4, 4], 8], expected: [0, 1] }, { args: [[1, 2, 3], 100], expected: [] }, { args: [[], 5], expected: [] }, { args: [[5, 1, 5, 9], 10], expected: [0, 2] }, { args: [[7], 14], expected: [] }],
    hints: ["For each price, which other price would complete the pair?", "Remember the position of every price you have passed."],
  },
  {
    slug: "balanced-tags", title: "Balanced brackets", level: "Easy", topics: ["Stack"],
    statement: "A config file uses (), [] and {} to group values. Return true when every opening bracket is closed by the same kind of bracket in the right order. Other characters do not matter.",
    limits: ["Up to 100,000 characters"], signature: { name: "isBalanced", parameters: [["text", "string"]], returns: "bool" },
    tests: [{ args: ["{a: [1, (2)]}"], expected: true }, { args: ["(]"], expected: false }, { args: [""], expected: true }, { args: ["((("], expected: false }, { args: ["())"], expected: false }, { args: ["([)]"], expected: false }, { args: ["no brackets"], expected: true }],
    hints: ["The bracket opened last must be closed first."],
  },
  {
    slug: "merge-calendars", title: "Busy hours", level: "Medium", topics: ["Sorting", "Intervals"],
    statement: "Each meeting is a pair [start, end] in minutes. Return the busy periods of the day in order, joining meetings that overlap or touch.",
    limits: ["Up to 10,000 meetings, in any order", "start is smaller than end"], signature: { name: "busyHours", parameters: [["meetings", "int[][]"]], returns: "int[][]" },
    tests: [{ args: [[[60, 90], [30, 60], [120, 150]]], expected: [[30, 90], [120, 150]] }, { args: [[[1, 10], [2, 3]]], expected: [[1, 10]] }, { args: [[]], expected: [] }, { args: [[[5, 6]]], expected: [[5, 6]] }, { args: [[[1, 4], [5, 6], [4, 5]]], expected: [[1, 6]] }, { args: [[[10, 20], [0, 5]]], expected: [[0, 5], [10, 20]] }],
    hints: ["Which order makes overlaps easy to see?", "After sorting by start, compare each meeting with the last busy period."],
  },
  {
    slug: "longest-streak", title: "Longest streak without repeats", level: "Medium", topics: ["Sliding window"],
    statement: "A playlist is written as a string where each character is a song. Return the length of the longest stretch in which no song plays twice.",
    limits: ["Up to 100,000 characters"], signature: { name: "longestStreak", parameters: [["playlist", "string"]], returns: "int" },
    tests: [{ args: ["abcab"], expected: 3 }, { args: ["zzzz"], expected: 1 }, { args: [""], expected: 0 }, { args: ["abba"], expected: 2 }, { args: ["pwwkew"], expected: 3 }, { args: ["a b!"], expected: 4 }],
    hints: ["Keep a window that never contains a repeat.", "When a song repeats, where can the window start at the earliest?"],
  },
  {
    slug: "warehouse-search", title: "Where the cold starts", level: "Easy", topics: ["Binary search"],
    statement: "Shelves are sorted by temperature from cold to warm. Return the position of the first shelf that is at least as warm as the limit. Return the number of shelves when none is.",
    limits: ["Up to 1,000,000 shelves", "Aim for O(log n)"], signature: { name: "firstWarmShelf", parameters: [["temperatures", "int[]"], ["limit", "int"]], returns: "int" },
    tests: [{ args: [[-5, -2, 0, 4, 8], 0], expected: 2 }, { args: [[1, 2, 3], 9], expected: 3 }, { args: [[], 1], expected: 0 }, { args: [[2, 2, 2], 2], expected: 0 }, { args: [[1, 3, 5], 4], expected: 2 }, { args: [[7], 7], expected: 0 }],
    hints: ["You can throw away half of the shelves with one look."],
  },
  {
    slug: "group-anagrams", title: "Same letters", level: "Medium", topics: ["Hash map", "Strings"],
    statement: "Return the words in groups, where words of one group use exactly the same letters. Sort the words inside each group. The groups can be in any order.",
    limits: ["Up to 10,000 lowercase words"], signature: { name: "sameLetters", parameters: [["words", "string[]"]], returns: "string[][]" }, compare: "any-order",
    tests: [{ args: [["tea", "tan", "eat", "nat", "bat"]], expected: [["eat", "tea"], ["nat", "tan"], ["bat"]] }, { args: [[]], expected: [] }, { args: [["a", "a"]], expected: [["a", "a"]] }, { args: [["ab", "ba", "abc"]], expected: [["ab", "ba"], ["abc"]] }, { args: [[""]], expected: [[""]] }],
    hints: ["What is the same for every word of a group?", "Sorted letters make a good key."],
  },
  {
    slug: "islands", title: "Count the lakes", level: "Medium", topics: ["Graph", "Depth-first search"],
    statement: "A map is a grid where 1 is water and 0 is land. Water squares that share a side belong to the same lake. Return the number of lakes.",
    limits: ["Up to 300 by 300 squares"], signature: { name: "countLakes", parameters: [["map", "int[][]"]], returns: "int" },
    tests: [{ args: [[[1, 1, 0], [0, 0, 0], [0, 1, 1]]], expected: 2 }, { args: [[[1, 0], [0, 1]]], expected: 2 }, { args: [[]], expected: 0 }, { args: [[[0]]], expected: 0 }, { args: [[[1, 1, 1], [1, 0, 1], [1, 1, 1]]], expected: 1 }, { args: [[[1, 0, 1, 0, 1]]], expected: 3 }],
    hints: ["When you reach new water, mark the whole lake before you go on."],
  },
  {
    slug: "course-order", title: "Can the build finish?", level: "Medium", topics: ["Graph", "Topological sort"],
    statement: "A build has tasks numbered 0 to count - 1. Each rule [a, b] means task a needs task b first. Return true when all tasks can run in some order.",
    limits: ["Up to 5,000 tasks and 20,000 rules"], signature: { name: "canBuild", parameters: [["count", "int"], ["rules", "int[][]"]], returns: "bool" },
    tests: [{ args: [3, [[1, 0], [2, 1]]], expected: true }, { args: [2, [[0, 1], [1, 0]]], expected: false }, { args: [1, []], expected: true }, { args: [1, [[0, 0]]], expected: false }, { args: [4, [[1, 0], [2, 0], [3, 1], [3, 2]]], expected: true }, { args: [5, [[0, 1], [1, 2], [2, 3], [3, 1]]], expected: false }],
    hints: ["When is it impossible?", "Run every task that waits for nothing, then look again."],
  },
  {
    slug: "coin-change", title: "Fewest stamps", level: "Medium", topics: ["Dynamic programming"],
    statement: "You have unlimited stamps of the given values. Return the smallest number of stamps that makes exactly the postage, or -1 when it cannot be made.",
    limits: ["Postage up to 10,000", "Up to 12 different values"], signature: { name: "fewestStamps", parameters: [["stamps", "int[]"], ["postage", "int"]], returns: "int" },
    tests: [{ args: [[1, 5, 8], 15], expected: 3 }, { args: [[4], 7], expected: -1 }, { args: [[3], 0], expected: 0 }, { args: [[1, 4, 6], 8], expected: 2 }, { args: [[2, 5], 11], expected: 4 }, { args: [[7, 3], 5], expected: -1 }],
    hints: ["Taking the biggest stamp first does not always work. Find a case where it fails.", "If you know the best answer for every smaller postage, what is the best for this one?"],
  },
  {
    slug: "stairs", title: "Ways to climb", level: "Easy", topics: ["Dynamic programming"],
    statement: "You climb a staircase taking 1, 2 or 3 steps at a time. Return the number of different ways to reach the top.",
    limits: ["0 to 30 steps", "There is one way to climb 0 steps"], signature: { name: "waysToClimb", parameters: [["steps", "int"]], returns: "int" },
    tests: [{ args: [3], expected: 4 }, { args: [4], expected: 7 }, { args: [0], expected: 1 }, { args: [1], expected: 1 }, { args: [2], expected: 2 }, { args: [30], expected: 53798080 }],
    hints: ["Think about the last move you make."],
  },
  {
    slug: "max-profit-window", title: "Best stretch of days", level: "Medium", topics: ["Dynamic programming", "Arrays"],
    statement: "A shop writes down its result for each day, negative for a loss. Return the largest total of one or more days in a row.",
    limits: ["1 to 100,000 days"], signature: { name: "bestStretch", parameters: [["results", "int[]"]], returns: "int" },
    tests: [{ args: [[-2, 3, 4, -1, 2, -5]], expected: 8 }, { args: [[-3, -1, -7]], expected: -1 }, { args: [[5]], expected: 5 }, { args: [[1, -1, 1, -1, 1]], expected: 1 }, { args: [[4, -10, 6, 1]], expected: 7 }],
    hints: ["For each day: is it better to continue the stretch or to start again?"],
  },
  {
    slug: "top-k", title: "Trending tags", level: "Medium", topics: ["Hash map", "Heap", "Sorting"],
    statement: "Return the count most used tags, most used first. When two tags are used equally often, the one that comes first in the alphabet goes first.",
    limits: ["Up to 100,000 tags", "count is at most the number of different tags"], signature: { name: "trending", parameters: [["tags", "string[]"], ["count", "int"]], returns: "string[]" },
    tests: [{ args: [["go", "js", "go", "py", "js", "go"], 2], expected: ["go", "js"] }, { args: [["b", "a"], 2], expected: ["a", "b"] }, { args: [["x"], 1], expected: ["x"] }, { args: [["c", "b", "c", "b", "a"], 1], expected: ["b"] }, { args: [["a"], 0], expected: [] }],
    hints: ["Count first, then order by count and name."],
  },
  {
    slug: "rate-limiter", title: "Rate limiter", level: "Medium", topics: ["Queue", "Design"],
    statement: "Requests arrive at the given seconds, in order. A request is allowed when fewer than limit requests were allowed in the last window seconds, that is at times greater than now - window. Return for each request whether it is allowed.",
    limits: ["Up to 100,000 requests"], signature: { name: "allowed", parameters: [["times", "int[]"], ["limit", "int"], ["window", "int"]], returns: "string[]" },
    tests: [{ args: [[1, 2, 3, 11], 2, 10], expected: ["yes", "yes", "no", "yes"] }, { args: [[5, 5, 5], 1, 1], expected: ["yes", "no", "no"] }, { args: [[], 3, 10], expected: [] }, { args: [[1, 2, 3], 0, 5], expected: ["no", "no", "no"] }, { args: [[0, 10, 20], 1, 10], expected: ["yes", "yes", "yes"] }],
    hints: ["Write \"yes\" or \"no\" for each request.", "Only allowed requests count.", "Old requests can leave a queue from the front."],
  },
  {
    slug: "matrix-spiral", title: "Read in a spiral", level: "Medium", topics: ["Matrix"],
    statement: "Return the numbers of a grid in spiral order: along the top row, down the right side, back along the bottom, up the left side, and inwards.",
    limits: ["Up to 100 by 100"], signature: { name: "spiral", parameters: [["grid", "int[][]"]], returns: "int[]" },
    tests: [{ args: [[[1, 2, 3], [4, 5, 6], [7, 8, 9]]], expected: [1, 2, 3, 6, 9, 8, 7, 4, 5] }, { args: [[[1, 2], [3, 4], [5, 6]]], expected: [1, 2, 4, 6, 5, 3] }, { args: [[]], expected: [] }, { args: [[[1, 2, 3]]], expected: [1, 2, 3] }, { args: [[[1], [2], [3]]], expected: [1, 2, 3] }],
    hints: ["Keep four borders and move one inwards after each side."],
  },
  {
    slug: "shortest-route", title: "Cheapest route", level: "Hard", topics: ["Graph", "Dijkstra"],
    statement: "Cities are numbered 0 to cities - 1. Each road [a, b, cost] can be used in both directions. Return the lowest cost from start to goal, or -1 when there is no route.",
    limits: ["Up to 2,000 cities and 20,000 roads", "Costs are zero or more"], signature: { name: "cheapestRoute", parameters: [["cities", "int"], ["roads", "int[][]"], ["start", "int"], ["goal", "int"]], returns: "int" },
    tests: [{ args: [4, [[0, 1, 5], [1, 2, 1], [0, 2, 9], [2, 3, 2]], 0, 3], expected: 8 }, { args: [2, [], 0, 1], expected: -1 }, { args: [1, [], 0, 0], expected: 0 }, { args: [3, [[0, 1, 2], [1, 2, 2], [0, 2, 3]], 2, 0], expected: 3 }, { args: [3, [[0, 1, 0], [1, 2, 0]], 0, 2], expected: 0 }],
    hints: ["Always continue from the city you can reach most cheaply so far.", "A priority queue finds that city quickly."],
  },
  {
    slug: "text-distance", title: "Typo distance", level: "Hard", topics: ["Dynamic programming", "Strings"],
    statement: "Return the smallest number of edits that turns one word into the other. An edit inserts, removes or replaces one character.",
    limits: ["Up to 500 characters each"], signature: { name: "typoDistance", parameters: [["from", "string"], ["to", "string"]], returns: "int" },
    tests: [{ args: ["recieve", "receive"], expected: 2 }, { args: ["cat", "cart"], expected: 1 }, { args: ["", "abc"], expected: 3 }, { args: ["same", "same"], expected: 0 }, { args: ["kitten", "sitting"], expected: 3 }, { args: ["ab", ""], expected: 2 }],
    hints: ["Compare the last characters. What are the options when they differ?", "Fill a table for all pairs of beginnings."],
  },
  {
    slug: "rain-storage", title: "Water between walls", level: "Hard", topics: ["Two pointers"],
    statement: "Walls of the given heights stand next to each other, each one metre wide. Return how many square metres of rain stay between them.",
    limits: ["Up to 100,000 walls"], signature: { name: "trappedWater", parameters: [["heights", "int[]"]], returns: "int" },
    tests: [{ args: [[3, 0, 2, 0, 4]], expected: 7 }, { args: [[1, 2, 3]], expected: 0 }, { args: [[]], expected: 0 }, { args: [[4, 2, 0, 3, 2, 5]], expected: 9 }, { args: [[0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1]], expected: 6 }, { args: [[5, 5]], expected: 0 }],
    hints: ["How high can the water stand above one wall?", "It depends on the tallest wall on each side. Can you avoid looking them up again and again?"],
  },
  {
    slug: "median-latency", title: "Median latency", level: "Easy", topics: ["Sorting", "Statistics"],
    statement: "Return the median of the response times: the middle value after sorting, or the average of the two middle values when their number is even.",
    limits: ["1 to 100,000 values"], signature: { name: "medianLatency", parameters: [["times", "int[]"]], returns: "float" }, compare: "close",
    tests: [{ args: [[120, 80, 100]], expected: 100 }, { args: [[10, 20]], expected: 15 }, { args: [[7]], expected: 7 }, { args: [[1, 2, 3, 4]], expected: 2.5 }, { args: [[100, 9, 80]], expected: 80 }],
    hints: ["In JavaScript, sort() compares numbers as text unless you tell it not to."],
  },
  {
    slug: "word-break", title: "Split the hashtag", level: "Medium", topics: ["Dynamic programming", "Hash set"],
    statement: "A hashtag is written without spaces. Return true when it can be split completely into words from the list. Words can be used more than once.",
    limits: ["Hashtag up to 300 characters", "Up to 1,000 words"], signature: { name: "canSplit", parameters: [["hashtag", "string"], ["words", "string[]"]], returns: "bool" },
    tests: [{ args: ["opensource", ["open", "source"]], expected: true }, { args: ["catsandog", ["cats", "dog", "sand", "and", "cat"]], expected: false }, { args: ["aaaa", ["a", "aa"]], expected: true }, { args: ["", ["a"]], expected: true }, { args: ["ab", []], expected: false }, { args: ["pineapple", ["pine", "apple", "pineapple"]], expected: true }],
    hints: ["If the first i characters can be split, what do you need for the first j?"],
  },
];

const JS_TYPES: Record<Type, string> = { int: "number", float: "number", bool: "boolean", string: "string", "int[]": "number[]", "string[]": "string[]", "int[][]": "number[][]", "string[][]": "string[][]" };
const PY_TYPES: Record<Type, string> = { int: "int", float: "float", bool: "bool", string: "str", "int[]": "list[int]", "string[]": "list[str]", "int[][]": "list[list[int]]", "string[][]": "list[list[str]]" };
export const snake = (name: string) => name.replace(/[A-Z]/g, (char) => `_${char.toLowerCase()}`);
/** "from" is a keyword in Python. */
const pythonName = (name: string) => (["from", "map"].includes(name) ? `${name}_` : snake(name));

export function starterCode({ signature: { name, parameters, returns } }: Problem, language: "javascript" | "typescript" | "python"): string {
  if (language === "python") return `def ${snake(name)}(${parameters.map(([parameter, type]) => `${pythonName(parameter)}: ${PY_TYPES[type]}`).join(", ")}) -> ${PY_TYPES[returns]}:\n    # Write your answer here\n    pass\n`;
  if (language === "typescript") return `function ${name}(${parameters.map(([parameter, type]) => `${parameter}: ${JS_TYPES[type]}`).join(", ")}): ${JS_TYPES[returns]} {\n  // Write your answer here\n}\n`;
  return `/**\n${parameters.map(([parameter, type]) => ` * @param {${JS_TYPES[type]}} ${parameter}\n`).join("")} * @returns {${JS_TYPES[returns]}}\n */\nfunction ${name}(${parameters.map(([parameter]) => parameter).join(", ")}) {\n  // Write your answer here\n}\n`;
}

export function isCorrect(problem: Pick<Problem, "compare">, actual: Json | undefined, expected: Json): boolean {
  if (problem.compare === "close") return typeof actual === "number" && Math.abs(actual - (expected as number)) < 1e-6;
  if (problem.compare === "any-order") {
    if (!Array.isArray(actual) || !Array.isArray(expected)) return false;
    const sorted = (items: Json[]) => JSON.stringify(items.map((item) => JSON.stringify(item)).sort());
    return sorted(actual) === sorted(expected);
  }
  return JSON.stringify(actual) === JSON.stringify(expected);
}
