/* Runs a person's JavaScript away from the page. The page stops the worker when it takes too long. */
"use strict";
(() => {
  const post = self.postMessage.bind(self);
  const MAX_OUTPUT = 20000;
  let output = "";
  const show = (value) => {
    if (typeof value === "string") return value;
    if (value instanceof Error) return value.stack || value.message;
    try {
      return JSON.stringify(value) ?? String(value);
    } catch {
      return String(value);
    }
  };
  const print = (...values) => {
    if (output.length < MAX_OUTPUT) output = (output + values.map(show).join(" ") + "\n").slice(0, MAX_OUTPUT);
  };
  for (const name of ["log", "info", "warn", "error", "debug"]) console[name] = print;
  // Practice code needs no network, storage or further workers.
  for (const name of ["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "WebTransport", "importScripts", "Worker", "indexedDB", "caches", "BroadcastChannel"]) {
    try {
      Object.defineProperty(self, name, { value: undefined, configurable: false, writable: false });
    } catch {
      // Not in this browser.
    }
  }
  const message = (error) => (error instanceof Error ? `${error.name}: ${error.message}` : String(error));

  self.onmessage = async ({ data: { code, name, tests } }) => {
    self.onmessage = null;
    if (!name) {
      try {
        await new Function(`"use strict"; return (async () => {\n${code}\n})()`)();
        post({ type: "done", output });
      } catch (error) {
        post({ type: "done", output, error: message(error) });
      }
      return;
    }
    let solve;
    try {
      solve = new Function(`"use strict";\n${code}\nreturn typeof ${name} === "function" ? ${name} : undefined;`)();
      if (!solve) throw new Error(`Define a function called ${name}.`);
    } catch (error) {
      post({ type: "done", output, error: message(error) });
      return;
    }
    for (let index = 0; index < tests.length; index++) {
      output = "";
      const started = performance.now();
      try {
        const actual = await solve(...structuredClone(tests[index].args));
        const time = performance.now() - started;
        post({ type: "test", index, time, output, actual: actual === undefined ? undefined : JSON.parse(JSON.stringify(actual)) });
      } catch (error) {
        post({ type: "test", index, time: performance.now() - started, output, error: message(error) });
      }
    }
    post({ type: "done", output: "" });
  };
  post({ type: "ready" });
})();
