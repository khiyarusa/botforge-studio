import { describe, expect, it } from "vitest";

import {
  EXPORT_FRAMEWORKS,
  importOtherBuilderWorkflow,
  instantiateEscapeHatch,
  parseAutomationCommand,
  renderCustomBlockTemplate,
  validateCustomBlock,
  validateEscapeHatch,
  validateFrameworkTarget,
} from "./engine";

describe("stage 37 flexibility engine", () => {
  it("validates custom blocks v3 and renders safe templates", () => {
    const valid = validateCustomBlock({
      id: "custom_welcome_tag",
      name: "Welcome tag",
      description: "Adds a friendly tag",
      category: "text-numbers",
      parts: [{ name: "who", socket: "text" }],
      output: "text",
      template: "Welcome {{who}}!",
    });
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    expect(renderCustomBlockTemplate(valid.block, { who: "Mina" })).toBe("Welcome Mina!");
    expect(validateCustomBlock({ ...valid.block, id: "wrong" })).toMatchObject({ ok: false });
    expect(validateCustomBlock({ ...valid.block, template: "{{missing}}" })).toMatchObject({
      ok: false,
    });
    expect(validateCustomBlock({ ...valid.block, template: "token=supersecret" })).toMatchObject({
      ok: false,
    });
    expect(
      validateCustomBlock({ ...valid.block, template: "<script>alert(1)</script>" }),
    ).toMatchObject({ ok: false });
  });

  it("validates typed escape hatches and instantiates safe bindings", () => {
    const hatch = validateEscapeHatch({
      id: "escape_double",
      name: "Double number",
      language: "python",
      imports: ["math"],
      sockets: [{ name: "value", socket: "number" }],
      output: "number",
      body: "return {{value}} * 2",
    });
    expect(hatch.ok).toBe(true);
    if (!hatch.ok) return;
    expect(instantiateEscapeHatch(hatch.hatch, { value: "21" })).toContain("return 21 * 2");
    expect(validateEscapeHatch({ ...hatch.hatch, imports: ["os"] })).toMatchObject({ ok: false });
    expect(validateEscapeHatch({ ...hatch.hatch, body: "eval('1+1')" })).toMatchObject({
      ok: false,
    });
    expect(
      validateEscapeHatch({ ...hatch.hatch, body: "import os; os.environ['X']" }),
    ).toMatchObject({ ok: false });
  });

  it("validates framework targets and maps other builder workflows", () => {
    expect(EXPORT_FRAMEWORKS.length).toBeGreaterThanOrEqual(5);
    expect(validateFrameworkTarget("python-aiogram")?.supportsWebhook).toBe(true);
    expect(validateFrameworkTarget("hono-worker")?.runtime).toBe("node");
    expect(validateFrameworkTarget("unknown")).toBeNull();
    const imported = importOtherBuilderWorkflow({
      steps: [
        { id: "t", type: "webhook_trigger", label: "New order" },
        { id: "m", type: "send_message" },
        { id: "x", type: "mystery" },
      ],
    });
    expect(imported.ok).toBe(true);
    expect(imported.steps.map((step) => step.kind)).toEqual(["trigger", "message", "unknown"]);
    expect(imported.warnings).toEqual(["unknown-step:mystery"]);
    expect(importOtherBuilderWorkflow("not json")).toEqual({
      ok: false,
      steps: [],
      warnings: ["invalid-json"],
    });
    expect(importOtherBuilderWorkflow({})).toEqual({
      ok: false,
      steps: [],
      warnings: ["missing-steps"],
    });
  });

  it("parses studio automation commands safely and rejects traversal/injection", () => {
    const parsed = parseAutomationCommand(
      "export projects/demo.botforge --language python --out out/demo",
    );
    expect(parsed).toMatchObject({
      ok: true,
      request: {
        command: "export",
        source: "projects/demo.botforge",
        language: "python",
        output: "out/demo",
      },
    });
    expect(parseAutomationCommand("simulate demo.botforge --input /start")).toMatchObject({
      ok: true,
      request: { input: "/start" },
    });
    expect(parseAutomationCommand("validate ../secret")).toEqual({
      ok: false,
      error: "unsafe path",
    });
    expect(parseAutomationCommand("validate demo.botforge; rm -rf /")).toEqual({
      ok: false,
      error: "unsafe path",
    });
    expect(parseAutomationCommand("export demo.botforge --language cobol --out out")).toEqual({
      ok: false,
      error: "unsupported language",
    });
    expect(parseAutomationCommand("export demo.botforge --language python")).toEqual({
      ok: false,
      error: "export requires --language and --out",
    });
    expect(parseAutomationCommand("backup --unknown x")).toMatchObject({ ok: false });
    expect(parseAutomationCommand("")).toEqual({ ok: false, error: "empty command" });
  });
});
