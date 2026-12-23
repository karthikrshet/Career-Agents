/* Runs a person's Python with Pyodide, which is served from this site. */
"use strict";
importScripts("/pyodide/pyodide.js");
const MAX_OUTPUT = 20000;
let output = "";
const write = (text) => {
  if (output.length < MAX_OUTPUT) output = (output + text + "\n").slice(0, MAX_OUTPUT);
};
const RUNNER = `
import json, time, traceback
def _message(error):
    lines = traceback.format_exception(type(error), error, error.__traceback__)
    own = [line for line in lines if "<exec>" not in line and "_pyodide" not in line and "/lib/python" not in line]
    return "".join(own).strip()
def _load(code):
    scope = {"__name__": "__main__"}
    exec(compile(code, "solution.py", "exec"), scope)
    return scope
def _run(code):
    try:
        _load(code)
        return json.dumps({})
    except BaseException as error:
        return json.dumps({"error": _message(error)})
_scope = {}
def _prepare(code, name):
    global _scope
    try:
        _scope = _load(code)
        if not callable(_scope.get(name)):
            return json.dumps({"error": f"Define a function called {name}."})
        return json.dumps({})
    except BaseException as error:
        return json.dumps({"error": _message(error)})
def _test(name, args):
    start = time.perf_counter()
    try:
        actual = _scope[name](*json.loads(args))
        spent = (time.perf_counter() - start) * 1000
        return json.dumps({"actual": actual, "time": spent})
    except BaseException as error:
        return json.dumps({"error": _message(error), "time": (time.perf_counter() - start) * 1000})
`;
const loading = loadPyodide({ indexURL: "/pyodide/", stdout: write, stderr: write }).then((python) => {
  python.runPython(RUNNER);
  // Practice code must not reach the browser's own functions.
  python.runPython("import sys\nfor _name in ('js', 'pyodide_js'):\n    sys.modules[_name] = None");
  self.postMessage({ type: "ready" });
  return python;
});
loading.catch(() => self.postMessage({ type: "failed", error: "Python could not be loaded. Check your connection and try again." }));

self.onmessage = async ({ data: { code, name, tests } }) => {
  self.onmessage = null;
  const python = await loading;
  const call = (functionName, ...args) => {
    const target = python.globals.get(functionName);
    try {
      return JSON.parse(target(...args));
    } finally {
      target.destroy();
    }
  };
  if (!name) {
    const { error } = call("_run", code);
    self.postMessage({ type: "done", output, error });
    return;
  }
  const { error } = call("_prepare", code, name);
  if (error) {
    self.postMessage({ type: "done", output, error });
    return;
  }
  for (let index = 0; index < tests.length; index++) {
    output = "";
    self.postMessage({ type: "test", index, output, ...call("_test", name, JSON.stringify(tests[index].args)), ...(output ? { output } : {}) });
  }
  self.postMessage({ type: "done", output: "" });
};
