import type { JsonValidityConfig, MetricResult, MetricId } from '../types';

export function evaluateJsonValidity(actual: string, config: JsonValidityConfig): MetricResult {
  let parsed: unknown;
  let parseError: string | null = null;
  try {
    parsed = JSON.parse(actual);
  } catch (err) {
    parseError = err instanceof Error ? err.message : 'Invalid JSON';
  }

  let schemaValid = true;
  let schemaError: string | null = null;
  if (parsed !== undefined && config.schema) {
    const schemaCheck = checkSchema(parsed, config.schema);
    schemaValid = schemaCheck.valid;
    schemaError = schemaCheck.error;
  }

  const valid = parseError === null && schemaValid;
  const score = valid ? 1 : 0;
  const passed = score >= config.threshold;

  let explanation: string;
  if (parseError) {
    explanation = `Invalid JSON: ${parseError}.`;
  } else if (!schemaValid) {
    explanation = `JSON is valid but does not conform to schema: ${schemaError}.`;
  } else {
    explanation = 'Valid JSON.';
  }

  return {
    kind: 'jsonValidity',
    score,
    passed,
    threshold: config.threshold,
    explanation,
    details: { valid, parseError, schemaError },
  };
}

function checkSchema(value: unknown, schema: unknown): { valid: boolean; error: string | null } {
  if (typeof schema !== 'object' || schema === null || Array.isArray(schema)) {
    return { valid: true, error: null };
  }
  const s = schema as Record<string, unknown>;
  const type = s['type'];
  if (type === 'string' && typeof value !== 'string') return { valid: false, error: `expected string, got ${typeof value}` };
  if (type === 'number' && typeof value !== 'number') return { valid: false, error: `expected number, got ${typeof value}` };
  if (type === 'integer' && !(typeof value === 'number' && Number.isInteger(value))) return { valid: false, error: 'expected integer' };
  if (type === 'boolean' && typeof value !== 'boolean') return { valid: false, error: 'expected boolean' };
  if (type === 'object' && (typeof value !== 'object' || value === null || Array.isArray(value))) return { valid: false, error: 'expected object' };
  if (type === 'array' && !Array.isArray(value)) return { valid: false, error: 'expected array' };
  if (type === 'null' && value !== null) return { valid: false, error: 'expected null' };
  return { valid: true, error: null };
}
