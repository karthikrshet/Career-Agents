import type { Json, Problem } from "@/data/problems";
import { snake } from "@/data/problems";

export type Language = "javascript" | "typescript" | "python";

export interface TestResult {
  index: number;
  actual?: Json;
  error?: string;
  output: string;
  time: number;
}

export interface RunResult {
  output: string;
  error?: string;
  tests: TestResult[];
}

type Message = { type: "ready" } | { type: "failed"; error: string } | ({ type: "test" } & TestResult) | { type: "done"; output: string; error?: string };

const LIMIT = 10_000;
const LOAD_LIMIT = 90_000;

async function toJavaScript(source: string): Promise<string> {
  const { transform } = await import("sucrase");
  return transform(source, { transforms: ["typescript"], disableESTransforms: true }).code;
}

/** Runs code in a worker that is thrown away afterwards. With a problem, it also runs its tests. */
export async function runCode(language: Language, source: string, problem?: Problem, onStatus: (text: string) => void = () => {}, signal?: AbortSignal): Promise<RunResult> {
  let code = source;
  if (language === "typescript") {
    try {
      code = await toJavaScript(source);
    } catch (err) {
      return { output: "", error: (err as Error).message, tests: [] };
    }
  }
  const python = language === "python";
  const worker = new Worker(`/workers/${python ? "python" : "javascript"}.js`);
  return new Promise((resolve) => {
    const tests: TestResult[] = [];
    let timer: ReturnType<typeof setTimeout>;
    const finish = (result: Omit<RunResult, "tests">) => {
      clearTimeout(timer);
      worker.terminate();
      signal?.removeEventListener("abort", stop);
      resolve({ ...result, tests });
    };
    const stop = () => finish({ output: "", error: "Stopped." });
    signal?.addEventListener("abort", stop, { once: true });
    worker.onerror = (event) => {
      event.preventDefault();
      finish({ output: "", error: event.message || "The code could not be started." });
    };
    worker.onmessage = ({ data }: MessageEvent<Message>) => {
      if (data.type === "failed") finish({ output: "", error: data.error });
      if (data.type === "ready") {
        onStatus("Running");
        clearTimeout(timer);
        // Loading Python takes a while the first time and does not count as running time.
        timer = setTimeout(() => finish({ output: "", error: `Stopped after ${LIMIT / 1000} seconds. Look for a loop that never ends, or a slower approach than needed.` }), LIMIT);
      }
      if (data.type === "test") tests.push({ index: data.index, actual: data.actual, error: data.error, output: data.output, time: data.time });
      if (data.type === "done") finish({ output: data.output, error: data.error });
    };
    onStatus(python ? "Loading Python. The first time takes a few seconds" : "Running");
    timer = setTimeout(() => finish({ output: "", error: "The code runner did not start. Reload the page and try again." }), LOAD_LIMIT);
    worker.postMessage({ code, name: problem ? (python ? snake(problem.signature.name) : problem.signature.name) : "", tests: problem?.tests ?? [] });
  });
}
