import { useStore } from "./store";

/** An error whose message can be shown to the person. */
export class RequestError extends Error {
  constructor(message: string, public readonly status = 0, public readonly code = "") {
    super(message);
  }
}

async function toError(response: Response): Promise<RequestError> {
  const data = await response.json().catch(() => ({}) as { error?: string; code?: string });
  return new RequestError(data.error || `The server answered with status ${response.status}.`, response.status, data.code);
}

export async function send(path: string, { method, body, signal }: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: method ?? (body === undefined ? "GET" : "POST"),
      ...(body instanceof FormData ? { body } : body === undefined ? {} : { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }),
      signal,
    });
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    throw new RequestError("Could not reach the server. Check your connection.");
  }
  if (!response.ok) throw await toError(response);
  return response;
}

export const api = async <T>(path: string, options?: Parameters<typeof send>[1]): Promise<T> => (await send(path, options)).json() as Promise<T>;

/** The gateway settings sent with each AI request. */
export function aiSettings() {
  const { ai } = useStore.getState();
  const own = Object.entries(ai.keys).filter(([, key]) => key.trim());
  const order = [ai.provider, ...own.map(([name]) => name)].filter(Boolean);
  const filled = (values: Record<string, string>) => Object.fromEntries(Object.entries(values).filter(([, value]) => value.trim()));
  return {
    providerOrder: [...new Set(order)],
    keys: Object.fromEntries(own.map(([name, key]) => [name, [key.trim()]])),
    baseUrls: filled(ai.baseUrls),
    modelNames: filled(ai.models),
    temperature: ai.temperature,
    maxTokens: ai.maxTokens,
    autoFallback: ai.fallback,
  };
}

export interface AiMeta {
  provider: string;
  model: string;
  durationMs: number;
  usage: { inputTokens: number; outputTokens: number; estimated?: boolean };
}

/** Reads a streamed answer. Calls onText with each new piece and returns the full text. */
export async function streamAnswer(path: string, body: unknown, onText: (piece: string) => void, signal?: AbortSignal): Promise<{ text: string; meta: AiMeta }> {
  const response = await send(path, { body, signal });
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    buffer += value ?? "";
    const events = buffer.split("\n\n");
    buffer = events.pop() ?? "";
    for (const event of events) {
      if (!event.startsWith("data: ")) continue;
      const data = JSON.parse(event.slice(6)) as { text?: string; error?: string; code?: string; done?: boolean } & AiMeta;
      if (data.error) throw new RequestError(data.error, 0, data.code);
      if (data.text) {
        text += data.text;
        onText(data.text);
      }
      if (data.done) return { text, meta: data };
    }
    if (done) throw new RequestError("The answer was cut off. Try again.");
  }
}

let session = "";
/** Counts a feature use, only when the person turned this on in Settings. */
export function track(event: string) {
  if (!useStore.getState().analytics) return;
  session ||= crypto.randomUUID();
  void fetch("/api/analytics", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event, session, path: location.pathname }) }).catch(() => {});
}
