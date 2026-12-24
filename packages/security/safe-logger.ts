// packages/security/safe-logger.ts

const SECRET_KEY_NAME = /pass(word|wd|phrase)?$|secret|api[-_]?key|authorization|cookie|jwt|token|bearer|credential|private[-_]?key/i;

const SECRET_VALUES: [RegExp, string][] = [
  [/\b(sk|gsk|xai|pplx|fw|rk|pk)[-_][A-Za-z0-9_-]{12,}/g, "[REDACTED]"],
  [/\bAIza[A-Za-z0-9_-]{20,}/g, "[REDACTED]"],
  [/\bgh[pousr]_[A-Za-z0-9]{20,}/g, "[REDACTED]"],
  [/\bgithub_pat_[A-Za-z0-9_]{20,}/g, "[REDACTED]"],
  [/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[REDACTED]"],
  [/(bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]"],
  [/([?&](?:key|api_key|token)=)[^&\s]+/gi, "$1[REDACTED]"],
  [/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+@/gi, "$1[REDACTED]@"],
];

/** Keeps a value on one line so it cannot forge extra log entries. */
export function sanitizeLogContent(content: string): string {
  return content
    .replace(/[\u001b\u009b][[()#;?]*(?:[0-9]{1,4}(?:;[0-9]{0,4})*)?[0-9A-ORZcf-nqry=><]/g, "")
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\uFEFF]+/g, " ")
    .replace(/ {2,}/g, " ")
    .trim();
}

/** Replaces credentials in strings, and values stored under credential-like keys. */
export function redactSensitiveData(input: unknown, depth = 0): unknown {
  if (typeof input === "string") {
    return SECRET_VALUES.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), input);
  }
  if (input === null || typeof input !== "object" || depth > 5) return input;
  if (input instanceof Error) {
    return { name: input.name, message: redactSensitiveData(input.message) };
  }
  if (Array.isArray(input)) return input.map((item) => redactSensitiveData(item, depth + 1));
  return Object.fromEntries(
    Object.entries(input).map(([key, value]) => [
      key,
      SECRET_KEY_NAME.test(key) ? "[REDACTED]" : redactSensitiveData(value, depth + 1),
    ])
  );
}

function clean(value: unknown): unknown {
  const redacted = redactSensitiveData(value);
  return typeof redacted === "string" ? sanitizeLogContent(redacted) : redacted;
}

export const safeLogger = {
  info: (message: string, ...args: unknown[]) => console.info(clean(message), ...args.map(clean)),
  warn: (message: string, ...args: unknown[]) => console.warn(clean(message), ...args.map(clean)),
  error: (message: string, ...args: unknown[]) => console.error(clean(message), ...args.map(clean)),
};
