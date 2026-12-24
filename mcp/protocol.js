/** JSON-RPC 2.0 over stdio for the Model Context Protocol. stdout carries messages only. */
import readline from 'readline';

export const PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const MAX_LINE = 20 * 1024 * 1024;

export class RpcError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}
export const INVALID_REQUEST = -32600;
export const METHOD_NOT_FOUND = -32601;
export const INVALID_PARAMS = -32602;
const INTERNAL_ERROR = -32603;
const PARSE_ERROR = -32700;

/**
 * @param {Record<string, (params: object, context: { signal: AbortSignal }) => unknown>} methods
 * @returns {(message: unknown) => Promise<object|null>} Handles one message. null means "send nothing".
 */
export function createDispatcher(methods) {
  const running = new Map();
  return async function dispatch(message) {
    const isObject = message && typeof message === 'object' && !Array.isArray(message);
    const id = isObject ? message.id : undefined;
    const hasId = typeof id === 'string' || typeof id === 'number';
    const failure = (code, text) => ({ jsonrpc: '2.0', id: hasId ? id : null, error: { code, message: text } });

    // An answer to a request this server never sends.
    if (isObject && message.method === undefined && ('result' in message || 'error' in message)) return null;
    if (!isObject || message.jsonrpc !== '2.0' || typeof message.method !== 'string') return failure(INVALID_REQUEST, 'Not a JSON-RPC 2.0 request.');
    if (id === undefined) {
      // Notifications never get an answer, not even for an unknown method.
      if (message.method === 'notifications/cancelled') running.get(message.params?.requestId)?.abort();
      return null;
    }
    if (!hasId) return failure(INVALID_REQUEST, 'The request id must be a string or a number.');
    if (!Object.hasOwn(methods, message.method)) return failure(METHOD_NOT_FOUND, `Method not found: ${message.method}`);

    const controller = new AbortController();
    running.set(id, controller);
    try {
      const result = await methods[message.method](message.params || {}, { signal: controller.signal });
      return controller.signal.aborted ? null : { jsonrpc: '2.0', id, result };
    } catch (err) {
      if (controller.signal.aborted) return null;
      if (err instanceof RpcError) return failure(err.code, err.message);
      console.error(`[career-agents] ${message.method} failed:`, err);
      return failure(INTERNAL_ERROR, 'Internal error.');
    } finally {
      running.delete(id);
    }
  };
}

export function serveStdio(dispatch, { input = process.stdin, output = process.stdout } = {}) {
  const send = (message) => output.write(`${JSON.stringify(message)}\n`);
  const lines = readline.createInterface({ input, crlfDelay: Infinity, terminal: false });
  let open = 0;
  let closed = false;
  const finish = () => {
    if (closed && open === 0) output.write('', () => process.exit(0));
  };
  lines.on('line', async (line) => {
    if (!line.trim()) return;
    open++;
    try {
      let message;
      try {
        if (line.length > MAX_LINE) throw new Error('too long');
        message = JSON.parse(line);
      } catch {
        return send({ jsonrpc: '2.0', id: null, error: { code: PARSE_ERROR, message: 'The message is not valid JSON.' } });
      }
      if (Array.isArray(message)) {
        const answers = (await Promise.all(message.slice(0, 100).map(dispatch))).filter(Boolean);
        if (answers.length) send(answers);
        return;
      }
      const answer = await dispatch(message);
      if (answer) send(answer);
    } finally {
      open--;
      finish();
    }
  });
  lines.on('close', () => {
    closed = true;
    finish();
  });
}
