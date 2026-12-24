/** Checks tool arguments against the subset of JSON Schema the tools use. */
const typeOf = (value) => (value === null ? 'null' : Array.isArray(value) ? 'array' : Number.isInteger(value) ? 'integer' : typeof value);

function matches(type, value) {
  const actual = typeOf(value);
  return [].concat(type).some((wanted) => wanted === actual || (wanted === 'number' && actual === 'integer'));
}

/** @returns {string[]} Problems, empty when the value is valid. */
export function validate(schema, value, path = '') {
  const name = path || 'arguments';
  if (schema.type && !matches(schema.type, value)) return [`${name} must be ${[].concat(schema.type).join(' or ')}, not ${typeOf(value)}`];
  const problems = [];
  if (schema.enum && !schema.enum.includes(value)) problems.push(`${name} must be one of: ${schema.enum.join(', ')}`);
  if (typeof value === 'string') {
    if (schema.minLength && value.trim().length < schema.minLength) problems.push(`${name} must not be empty`);
    if (schema.maxLength && value.length > schema.maxLength) problems.push(`${name} is longer than ${schema.maxLength} characters`);
  }
  if (typeof value === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) problems.push(`${name} must be at least ${schema.minimum}`);
    if (schema.maximum !== undefined && value > schema.maximum) problems.push(`${name} must be at most ${schema.maximum}`);
  }
  if (Array.isArray(value)) {
    if (schema.maxItems && value.length > schema.maxItems) problems.push(`${name} has more than ${schema.maxItems} items`);
    if (schema.items) value.slice(0, 1000).forEach((item, index) => problems.push(...validate(schema.items, item, `${name}[${index}]`)));
  } else if (value && typeof value === 'object' && schema.properties) {
    for (const key of schema.required || []) if (value[key] === undefined) problems.push(`${path ? `${path}.` : ''}${key} is required`);
    for (const [key, item] of Object.entries(value)) {
      if (Object.hasOwn(schema.properties, key) && item !== undefined) problems.push(...validate(schema.properties[key], item, path ? `${path}.${key}` : key));
    }
  }
  return problems;
}
