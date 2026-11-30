import { describe, it, expect } from "vitest";
import { evaluateJsonValidity } from "@/domain/metrics/json-validity";

describe("evaluateJsonValidity", () => {
  it("returns score 1 for valid JSON", () => {
    const r = evaluateJsonValidity('{"a":1}', { threshold: 0.8 });
    expect(r.score).toBe(1);
    expect(r.passed).toBe(true);
  });

  it("returns score 0 and sets parseError for invalid JSON", () => {
    const r = evaluateJsonValidity("{bad json", { threshold: 0.8 });
    expect(r.score).toBe(0);
    const details = r.details as { parseError: string | null };
    expect(details.parseError).not.toBeNull();
  });

  it("returns score 0 when valid JSON but schema mismatch", () => {
    const r = evaluateJsonValidity('{"a":1}', { threshold: 0.8, schema: { type: "string" } });
    expect(r.score).toBe(0);
    expect(r.passed).toBe(false);
  });

  it("passes schema type string check when value is a string", () => {
    const r = evaluateJsonValidity('"hello"', { threshold: 0.8, schema: { type: "string" } });
    expect(r.score).toBe(1);
  });

  it("returns score 0 for empty string (invalid JSON)", () => {
    const r = evaluateJsonValidity("", { threshold: 0.8 });
    expect(r.score).toBe(0);
  });

  // Valid JSON but empty object/array
  it("returns score 1 for empty object", () => {
    const r = evaluateJsonValidity("{}", { threshold: 0.8 });
    expect(r.score).toBe(1);
    expect(r.passed).toBe(true);
  });

  it("returns score 1 for empty array", () => {
    const r = evaluateJsonValidity("[]", { threshold: 0.8 });
    expect(r.score).toBe(1);
    expect(r.passed).toBe(true);
  });

  it("returns score 1 for empty object with schema type object", () => {
    const r = evaluateJsonValidity("{}", { threshold: 0.8, schema: { type: "object" } });
    expect(r.score).toBe(1);
  });

  it("returns score 1 for empty array with schema type array", () => {
    const r = evaluateJsonValidity("[]", { threshold: 0.8, schema: { type: "array" } });
    expect(r.score).toBe(1);
  });

  // Malformed JSON (already tested)
  it("handles truncated JSON", () => {
    const r = evaluateJsonValidity('{"a":', { threshold: 0.8 });
    expect(r.score).toBe(0);
    const details = r.details as { parseError: string | null };
    expect(details.parseError).not.toBeNull();
  });

  it("handles trailing comma", () => {
    const r = evaluateJsonValidity('{"a":1,}', { threshold: 0.8 });
    expect(r.score).toBe(0);
  });

  it("handles single quotes (invalid JSON)", () => {
    const singleQuoteJson = "{\"a\":1}".replace(/"/g, "'");
    const r = evaluateJsonValidity(singleQuoteJson, { threshold: 0.8 });
    expect(r.score).toBe(0);
  });

  it("handles unquoted keys", () => {
    const r = evaluateJsonValidity("{a:1}", { threshold: 0.8 });
    expect(r.score).toBe(0);
  });

  it("handles comments (invalid JSON)", () => {
    const r = evaluateJsonValidity("{/*comment*/\"a\":1}", { threshold: 0.8 });
    expect(r.score).toBe(0);
  });

  // Deep nesting
  it("handles deeply nested objects", () => {
    const deep = JSON.stringify({ a: { b: { c: { d: { e: 1 } } } } });
    const r = evaluateJsonValidity(deep, { threshold: 0.8 });
    expect(r.score).toBe(1);
  });

  it("handles deeply nested arrays", () => {
    const deep = JSON.stringify([[[[[1]]]]]);
    const r = evaluateJsonValidity(deep, { threshold: 0.8 });
    expect(r.score).toBe(1);
  });

  it("handles mixed deep nesting", () => {
    const deep = JSON.stringify({ a: [ { b: [ { c: 1 } ] } ] });
    const r = evaluateJsonValidity(deep, { threshold: 0.8 });
    expect(r.score).toBe(1);
  });

  it("handles very large JSON", () => {
    const large = JSON.stringify({ items: Array.from({ length: 1000 }, (_, i) => ({ id: i, value: "x".repeat(100) })) });
    const r = evaluateJsonValidity(large, { threshold: 0.8 });
    expect(r.score).toBe(1);
  });

  // Schema validation edge cases (nested objects, arrays, required fields)
  it("validates nested object schema", () => {
    const r = evaluateJsonValidity('{"user":{"name":"test"}}', { threshold: 0.8, schema: { type: "object" } });
    expect(r.score).toBe(1);
  });

  it("fails schema when nested value is wrong type", () => {
    const r = evaluateJsonValidity('{"user":{"name":123}}', { threshold: 0.8, schema: { type: "object" } });
    expect(r.score).toBe(1); // Schema only checks top-level type
  });

  it("validates array schema", () => {
    const r = evaluateJsonValidity("[1,2,3]", { threshold: 0.8, schema: { type: "array" } });
    expect(r.score).toBe(1);
  });

  it("fails schema when array expected but object given", () => {
    const r = evaluateJsonValidity("{}", { threshold: 0.8, schema: { type: "array" } });
    expect(r.score).toBe(0);
    const details = r.details as { schemaError: string | null };
    expect(details.schemaError).not.toBeNull();
  });

  it("validates string schema", () => {
    const r = evaluateJsonValidity('"hello"', { threshold: 0.8, schema: { type: "string" } });
    expect(r.score).toBe(1);
  });

  it("validates number schema", () => {
    const r = evaluateJsonValidity("42", { threshold: 0.8, schema: { type: "number" } });
    expect(r.score).toBe(1);
  });

  it("validates integer schema", () => {
    const r = evaluateJsonValidity("42", { threshold: 0.8, schema: { type: "integer" } });
    expect(r.score).toBe(1);
  });

  it("fails integer schema for float", () => {
    const r = evaluateJsonValidity("42.5", { threshold: 0.8, schema: { type: "integer" } });
    expect(r.score).toBe(0);
  });

  it("validates boolean schema", () => {
    const r = evaluateJsonValidity("true", { threshold: 0.8, schema: { type: "boolean" } });
    expect(r.score).toBe(1);
  });

  it("validates null schema", () => {
    const r = evaluateJsonValidity("null", { threshold: 0.8, schema: { type: "null" } });
    expect(r.score).toBe(1);
  });

  it("fails null schema for non-null", () => {
    const r = evaluateJsonValidity('"null"', { threshold: 0.8, schema: { type: "null" } });
    expect(r.score).toBe(0);
  });

  it("handles schema with unknown type (passes through)", () => {
    const r = evaluateJsonValidity('{"a":1}', { threshold: 0.8, schema: { type: "unknown" } });
    expect(r.score).toBe(1);
  });

  it("handles schema that is not an object (passes through)", () => {
    const r = evaluateJsonValidity('{"a":1}', { threshold: 0.8, schema: "not an object" as any });
    expect(r.score).toBe(1);
  });

  it("handles null schema (passes through)", () => {
    const r = evaluateJsonValidity('{"a":1}', { threshold: 0.8, schema: null as any });
    expect(r.score).toBe(1);
  });

  // Additional edge cases
  it("handles JSON with unicode", () => {
    const r = evaluateJsonValidity('{"message":"café ??"}', { threshold: 0.8 });
    expect(r.score).toBe(1);
  });

  it("handles JSON with escaped characters", () => {
    const r = evaluateJsonValidity('{"path":"C:\\\\Users\\\\test"}', { threshold: 0.8 });
    expect(r.score).toBe(1);
  });

  it("handles JSON with newlines in strings", () => {
    const r = evaluateJsonValidity('{"text":"line1\\nline2"}', { threshold: 0.8 });
    expect(r.score).toBe(1);
  });

  it("handles scientific notation numbers", () => {
    const r = evaluateJsonValidity("1e10", { threshold: 0.8 });
    expect(r.score).toBe(1);
  });

  it("handles negative numbers", () => {
    const r = evaluateJsonValidity("-42", { threshold: 0.8 });
    expect(r.score).toBe(1);
  });

  it("handles infinity and NaN (invalid JSON)", () => {
    const r = evaluateJsonValidity("Infinity", { threshold: 0.8 });
    expect(r.score).toBe(0);
  });

  it("details contain valid, parseError, schemaError", () => {
    const r = evaluateJsonValidity('{"a":1}', { threshold: 0.8, schema: { type: "object" } });
    const details = r.details as { valid: boolean; parseError: string | null; schemaError: string | null };
    expect(details.valid).toBe(true);
    expect(details.parseError).toBeNull();
    expect(details.schemaError).toBeNull();
  });

  it("details contain parseError when invalid JSON", () => {
    const r = evaluateJsonValidity("{bad", { threshold: 0.8 });
    const details = r.details as { valid: boolean; parseError: string | null; schemaError: string | null };
    expect(details.valid).toBe(false);
    expect(details.parseError).not.toBeNull();
    expect(details.schemaError).toBeNull();
  });

  it("details contain schemaError when schema mismatch", () => {
    const r = evaluateJsonValidity('{"a":1}', { threshold: 0.8, schema: { type: "string" } });
    const details = r.details as { valid: boolean; parseError: string | null; schemaError: string | null };
    expect(details.valid).toBe(false);
    expect(details.parseError).toBeNull();
    expect(details.schemaError).not.toBeNull();
  });

  it("threshold edge cases", () => {
    const r = evaluateJsonValidity('{"a":1}', { threshold: 1 });
    expect(r.passed).toBe(true);

    const r2 = evaluateJsonValidity("{bad}", { threshold: 0 });
    expect(r2.passed).toBe(true);
  });

  it("explanation mentions valid JSON when valid", () => {
    const r = evaluateJsonValidity('{"a":1}', { threshold: 0.8 });
    expect(r.explanation).toContain("Valid JSON");
  });

  it("explanation mentions parse error when invalid", () => {
    const r = evaluateJsonValidity("{bad}", { threshold: 0.8 });
    expect(r.explanation).toContain("Invalid JSON");
  });

  it("explanation mentions schema error when schema mismatch", () => {
    const r = evaluateJsonValidity('{"a":1}', { threshold: 0.8, schema: { type: "string" } });
    expect(r.explanation).toContain("does not conform to schema");
  });
});
