import { CORE_BLOCKS } from "@botforge/blocks";
import { describe, expect, it } from "vitest";

import en from "../locales/en.json";
import fa from "../locales/fa.json";
import type { Messages } from "../i18n";
import { readFixture } from "../test-fixtures";
import { describeDiagnostic } from "./diagnostics";
import { blocklyStateToIr } from "./from-blockly";
import { IrError, migrateIrJson, migrateIrObject } from "./migrate";
import type { IrBlock, ProjectIr } from "./types";
import { validateIr, validateIrJson, validateIrWithCore } from "./validate";

function fixture(path: string): string {
  return readFixture(`ir/${path}`);
}

const validWelcome = JSON.parse(fixture("valid-welcome.json")) as ProjectIr;
const legacyProject = JSON.parse(readFixture("project/v1-editor-only.botforge")) as {
  editor: { workspace: Record<string, unknown> };
};

function cloneWelcome(): ProjectIr {
  return JSON.parse(JSON.stringify(validWelcome)) as ProjectIr;
}

function codes(report: { diagnostics: Array<{ code: string }> }): string[] {
  return report.diagnostics.map((diagnostic) => diagnostic.code);
}

describe("versioned IR and migrations", () => {
  it("matches the fixture block-type list with the TypeScript catalog", () => {
    const fixtureTypes = JSON.parse(fixture("block-types.json")) as string[];
    const catalogTypes = CORE_BLOCKS.map((block) => block.type).sort();
    expect(catalogTypes).toEqual([...fixtureTypes].sort());
  });

  it("accepts the shared valid fixture and returns a clean report", () => {
    const report = validateIrJson(fixture("valid-welcome.json"));
    expect(report.valid).toBe(true);
    expect(report.diagnostics).toEqual([]);
  });

  it("produces the same structured wrong-type and missing-input diagnostics as Rust fixtures", () => {
    const wrongType = validateIrJson(fixture("invalid-wrong-type.json"));
    expect(wrongType.valid).toBe(false);
    expect(wrongType.diagnostics).toContainEqual({
      code: "ir.wrong_input_type",
      severity: "error",
      blockId: "send-1",
      input: "text",
      expected: "text",
      found: "number",
    });

    const missingInput = validateIrJson(fixture("invalid-missing-input.json"));
    expect(missingInput.valid).toBe(false);
    expect(missingInput.diagnostics).toContainEqual({
      code: "ir.missing_input",
      severity: "error",
      blockId: "send-1",
      input: "text",
      expected: "text",
    });
  });

  it("migrates v0 legacy IR to the expected v1 fixture", () => {
    const migrated = migrateIrJson(fixture("v0-legacy.json"));
    const expected = JSON.parse(fixture("v0-legacy.expected.json")) as ProjectIr;
    expect(migrated).toEqual(expected);
    expect(validateIr(migrated).valid).toBe(true);
  });

  it("rejects future IR versions and malformed JSON with friendly codes", () => {
    expect(() => migrateIrObject({ irVersion: 9, projectId: "p", name: "p", blocks: [] })).toThrow(
      IrError,
    );
    expect(() => migrateIrJson("{ nope")).toThrow(IrError);
    const future = validateIrJson(
      JSON.stringify({ irVersion: 9, projectId: "p", name: "p", blocks: [] }),
    );
    expect(future.valid).toBe(false);
    expect(future.diagnostics[0]).toMatchObject({
      code: "ir.unsupported_version",
      severity: "error",
      expected: "5",
      found: "9",
    });
    expect(validateIrJson("{ nope").diagnostics[0]?.code).toBe("ir.invalid_json");
  });

  it("converts a real v1 editor-only project fixture into stable IR", () => {
    const ir = blocklyStateToIr(legacyProject.editor.workspace, {
      id: "demo-project",
      name: "Welcome bot",
    });
    expect(ir.blocks).toEqual(validWelcome.blocks);
    expect(ir.blocks.map((block) => block.id)).toEqual(["evt-1", "send-1", "txt-1"]);
    const reparsed = validateIr(ir);
    expect(reparsed.valid).toBe(true);
  });

  it("assigns deterministic fallback ids when legacy blocks lack ids", () => {
    const state = {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: "event_command",
            fields: { command: "/start" },
            next: { block: { type: "send_message" } },
          },
        ],
      },
    };
    const ir = blocklyStateToIr(state, { id: "p", name: "Legacy" });
    expect(ir.blocks.map((block) => block.id)).toEqual(["block-1", "block-2"]);
    expect(blocklyStateToIr(state, { id: "p", name: "Legacy" })).toEqual(ir);
  });
});

describe("IR validation rules", () => {
  function mutate(updater: (project: ProjectIr) => void): ProjectIr {
    const project = cloneWelcome();
    updater(project);
    return project;
  }

  function block(project: ProjectIr, id: string): IrBlock {
    const found = project.blocks.find((candidate) => candidate.id === id);
    if (!found) {
      throw new Error(`missing test block ${id}`);
    }
    return found;
  }

  it("reports duplicate ids, unknown types and missing references", () => {
    const project = mutate((draft) => {
      draft.blocks.push({ ...block(draft, "txt-1") });
      draft.blocks.push({ id: "ghost", type: "made_up_block" });
      block(draft, "send-1").inputs = { text: "no-such-block" };
    });
    const report = validateIr(project);
    expect(report.valid).toBe(false);
    expect(codes(report)).toEqual(
      expect.arrayContaining(["ir.duplicate_id", "ir.unknown_type", "ir.missing_block"]),
    );
  });

  it("reports invalid fields with exact reasons", () => {
    const project = mutate((draft) => {
      block(draft, "evt-1").fields = { command: "start" };
      block(draft, "txt-1").fields = { value: "   " };
    });
    const report = validateIr(project);
    expect(codes(report)).toEqual(
      expect.arrayContaining(["ir.field_invalid_command", "ir.field_empty"]),
    );

    const numberProject = mutate((draft) => {
      block(draft, "send-1").inputs = { text: "num-1" };
      draft.blocks.push({
        id: "num-1",
        type: "number_literal",
        fields: { value: "abc" },
      });
      draft.blocks.push({
        id: "bool-1",
        type: "boolean_literal",
        fields: { value: "maybe" },
      });
      draft.blocks.push({
        id: "long-1",
        type: "text_literal",
        fields: { value: "x".repeat(200) },
      });
    });
    const numberReport = validateIr(numberProject);
    expect(codes(numberReport)).toEqual(
      expect.arrayContaining([
        "ir.field_not_number",
        "ir.field_invalid_option",
        "ir.field_too_long",
      ]),
    );
  });

  it("reports wrong shapes, unexpected inputs, cycles and multiple parents", () => {
    const project = mutate((draft) => {
      block(draft, "send-1").next = "send-1";
      block(draft, "txt-1").next = "send-1";
      block(draft, "txt-1").inputs = { extra: "send-1" };
      block(draft, "evt-1").statements = { do: "txt-1" };
    });
    const report = validateIr(project);
    expect(report.valid).toBe(false);
    expect(codes(report)).toEqual(
      expect.arrayContaining([
        "ir.next_not_allowed",
        "ir.unexpected_input",
        "ir.unexpected_statement",
        "ir.cycle",
        "ir.multiple_parents",
      ]),
    );
  });

  it("emits friendly warnings without blocking valid projects", () => {
    const warningProject = validateIr({
      irVersion: 5,
      projectId: "p",
      name: "Warnings",
      blocks: [
        { id: "send", type: "send_message", inputs: { text: "txt" } },
        { id: "txt", type: "text_literal", fields: { value: "Hi" } },
      ],
    });
    expect(warningProject.valid).toBe(true);
    expect(codes(warningProject)).toEqual(
      expect.arrayContaining(["ir.missing_event", "ir.disconnected_stack"]),
    );
    const missingEvent = warningProject.diagnostics.find(
      (diagnostic) => diagnostic.code === "ir.missing_event",
    );
    expect(missingEvent?.severity).toBe("warning");
  });

  it("rejects statement targets and invalid next targets", () => {
    const project = mutate((draft) => {
      draft.blocks.push({
        id: "if-1",
        type: "logic_if",
        inputs: { condition: "bool-1" },
        statements: { do: "num-1" },
      });
      draft.blocks.push({
        id: "bool-1",
        type: "boolean_literal",
        fields: { value: "true" },
      });
      draft.blocks.push({
        id: "num-1",
        type: "number_literal",
        fields: { value: 1 },
      });
      block(draft, "evt-1").next = "if-1";
    });
    const report = validateIr(project);
    expect(codes(report)).toContain("ir.invalid_statement_target");
  });

  it("explains diagnostics in plain English and Persian with location and fix", async () => {
    const report = validateIrJson(fixture("invalid-wrong-type.json"));
    const diagnostic = report.diagnostics.find((item) => item.code === "ir.wrong_input_type");
    if (!diagnostic) {
      throw new Error("Expected diagnostic");
    }
    const enText = describeDiagnostic(diagnostic, validWelcome, en as Messages);
    const faText = describeDiagnostic(diagnostic, validWelcome, fa as Messages);

    expect(enText.message).toContain("needs text");
    expect(enText.message).toContain("number");
    expect(enText.where).toContain("Send message");
    expect(enText.fix.length).toBeGreaterThan(5);
    expect(faText.message).toContain("متن");
    expect(faText.message).toContain("عدد");
    expect(faText.where).toContain("پیام بفرست");
    expect(faText.fix.length).toBeGreaterThan(5);
  });

  it("uses the browser fallback when not running inside Tauri", async () => {
    const report = await validateIrWithCore(validWelcome);
    expect(report.valid).toBe(true);
  });

  it("rejects secrets in headers and non-environment auth names", () => {
    const project = mutate((draft) => {
      draft.blocks.push(
        {
          id: "api-evt",
          type: "event_command",
          fields: { command: "/api" },
          next: "api-adv",
        },
        {
          id: "api-adv",
          type: "http_request_advanced",
          fields: {
            method: "GET",
            headers: "Authorization: Bearer sk-secret",
            auth_env: "sk-live",
          },
          inputs: { url: "url-1", body: "body-1" },
        },
        { id: "url-1", type: "text_literal", fields: { value: "https://example.com" } },
        { id: "body-1", type: "text_literal", fields: { value: "{}" } },
      );
    });
    const report = validateIr(project);
    expect(report.valid).toBe(false);
    expect(codes(report)).toEqual(
      expect.arrayContaining(["ir.secret_in_block", "ir.invalid_env_name"]),
    );
  });
});
