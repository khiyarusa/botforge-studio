#!/usr/bin/env node
// Deterministically builds the stage-25 conformance mega-bot: 240 scenario
// programs compiled into one IR, one shared scenario and simulator-expected
// observable results used by Python/TypeScript/Rust parity runners.
import { createServer } from "../../apps/studio/node_modules/vite/dist/node/index.js";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const studioRoot = join(root, "apps/studio");
const PROGRAM_COUNT = 240;

const blocks = [];
function addBlock(block) {
  blocks.push(block);
  return block.id;
}
function text(id, value) {
  return addBlock({ id, type: "text_literal", fields: { value } });
}
function num(id, value) {
  return addBlock({ id, type: "number_literal", fields: { value } });
}
function bool(id, value) {
  return addBlock({ id, type: "boolean_literal", fields: { value } });
}

function pad(n) {
  return String(n).padStart(3, "0");
}

for (let index = 1; index <= PROGRAM_COUNT; index += 1) {
  const n = pad(index);
  const p = `c${n}`;
  const command = `/c${n}`;
  const out = { id: `${p}-evt`, type: "event_command", fields: { command } };
  addBlock(out);
  const family = (index - 1) % 8;

  if (family === 0) {
    const t = text(`${p}-reply`, `Reply ${n}`);
    out.next = addBlock({
      id: `${p}-send`,
      type: "send_message",
      inputs: { text: t },
    });
  } else if (family === 1) {
    out.next = addBlock({
      id: `${p}-set1`,
      type: "number_set",
      fields: { name: `v${n}` },
      inputs: {
        value: addBlock({
          id: `${p}-sum1`,
          type: "math_add",
          inputs: { a: num(`${p}-a`, index), b: num(`${p}-b`, family + 2) },
        }),
      },
      next: `${p}-set2`,
    });
    addBlock({
      id: `${p}-set2`,
      type: "number_set",
      fields: { name: `v${n}` },
      inputs: {
        value: addBlock({
          id: `${p}-sum2`,
          type: "math_add",
          inputs: {
            a: addBlock({ id: `${p}-get`, type: "number_get", fields: { name: `v${n}` } }),
            b: num(`${p}-c`, 3),
          },
        }),
      },
      next: `${p}-send`,
    });
    addBlock({
      id: `${p}-send`,
      type: "send_message",
      inputs: {
        text: addBlock({
          id: `${p}-join`,
          type: "text_join",
          inputs: {
            a: text(`${p}-prefix`, `Value ${n}: `),
            b: addBlock({
              id: `${p}-numtext`,
              type: "number_to_text",
              inputs: {
                number: addBlock({
                  id: `${p}-get2`,
                  type: "number_get",
                  fields: { name: `v${n}` },
                }),
              },
            }),
          },
        }),
      },
    });
  } else if (family === 2) {
    const op = ["<", "=", ">"][index % 3];
    const left = index % 5;
    const right = index % 4;
    const condition = addBlock({
      id: `${p}-cmp`,
      type: "logic_compare_number",
      fields: { operator: op },
      inputs: { a: num(`${p}-left`, left), b: num(`${p}-right`, right) },
    });
    out.next = addBlock({
      id: `${p}-if`,
      type: "logic_if",
      inputs: { condition },
      statements: {
        do: addBlock({
          id: `${p}-true`,
          type: "send_message",
          inputs: { text: text(`${p}-true-txt`, `True ${n}`) },
        }),
      },
      next: `${p}-done`,
    });
    addBlock({
      id: `${p}-done`,
      type: "send_message",
      inputs: { text: text(`${p}-done-txt`, `Done ${n}`) },
    });
  } else if (family === 3) {
    const row = addBlock({
      id: `${p}-row`,
      type: "table_row",
      inputs: {
        key: text(`${p}-key`, `t${n}`),
        value: text(`${p}-val`, `v${n}`),
      },
    });
    out.next = addBlock({
      id: `${p}-save`,
      type: "table_save",
      inputs: { row },
      next: `${p}-send`,
    });
    addBlock({
      id: `${p}-send`,
      type: "send_message",
      inputs: { text: text(`${p}-txt`, `Table ${n}`) },
    });
  } else if (family === 4) {
    const assertBlock = addBlock({
      id: `${p}-assert`,
      type: "assert_condition",
      fields: { label: `check ${n}` },
      inputs: { condition: bool(`${p}-false`, "false") },
    });
    const dead = addBlock({
      id: `${p}-dead`,
      type: "dead_letter",
      inputs: {
        payload: text(`${p}-payload`, `order-${n}`),
        reason: text(`${p}-reason`, `check ${n} failed`),
      },
    });
    const fallback = addBlock({
      id: `${p}-fallback`,
      type: "fallback_reply",
      inputs: { text: text(`${p}-sorry`, `Fallback ${n}`) },
      next: dead,
    });
    addBlock({
      id: `${p}-try`,
      type: "try_catch",
      statements: { try: assertBlock, catch: fallback },
      next: `${p}-after`,
    });
    out.next = `${p}-try`;
    addBlock({
      id: `${p}-after`,
      type: "send_message",
      inputs: { text: text(`${p}-after-txt`, `After ${n}`) },
    });
  } else if (family === 5) {
    const inc = addBlock({
      id: `${p}-inc`,
      type: "number_set",
      fields: { name: `r${n}` },
      inputs: {
        value: addBlock({
          id: `${p}-add`,
          type: "math_add",
          inputs: {
            a: addBlock({ id: `${p}-get`, type: "number_get", fields: { name: `r${n}` } }),
            b: num(`${p}-one`, 1),
          },
        }),
      },
      next: `${p}-assert`,
    });
    void inc;
    addBlock({
      id: `${p}-assert`,
      type: "assert_condition",
      fields: { label: `enough ${n}` },
      inputs: {
        condition: addBlock({
          id: `${p}-cmp`,
          type: "logic_compare_number",
          fields: { operator: ">" },
          inputs: {
            a: addBlock({ id: `${p}-get2`, type: "number_get", fields: { name: `r${n}` } }),
            b: num(`${p}-one2`, 1),
          },
        }),
      },
    });
    const retry = addBlock({
      id: `${p}-retry`,
      type: "retry_backoff",
      fields: { attempts: 2, base_ms: 0 },
      statements: { do: `${p}-inc` },
      next: `${p}-send`,
    });
    out.next = retry;
    addBlock({
      id: `${p}-send`,
      type: "send_message",
      inputs: {
        text: addBlock({
          id: `${p}-join`,
          type: "text_join",
          inputs: {
            a: text(`${p}-prefix`, `Retried ${n}: `),
            b: addBlock({
              id: `${p}-numtext`,
              type: "number_to_text",
              inputs: {
                number: addBlock({
                  id: `${p}-get3`,
                  type: "number_get",
                  fields: { name: `r${n}` },
                }),
              },
            }),
          },
        }),
      },
    });
  } else if (family === 6) {
    const matches = addBlock({
      id: `${p}-match`,
      type: "regex_matches",
      inputs: {
        text: text(`${p}-digits`, `12345${n}`),
        pattern: text(`${p}-pattern`, "^[0-9]+$"),
      },
    });
    const masked = addBlock({
      id: `${p}-mask`,
      type: "text_mask",
      inputs: { text: text(`${p}-email`, `user${n}@example.com`) },
      fields: { mode: "email" },
    });
    const sanitized = addBlock({
      id: `${p}-clean`,
      type: "text_sanitize",
      inputs: { text: text(`${p}-dirty`, ` <b>Hello ${n}</b> `) },
      fields: { mode: "strip_html" },
    });
    const combined = addBlock({
      id: `${p}-combine`,
      type: "text_join",
      inputs: {
        a: masked,
        b: addBlock({
          id: `${p}-join`,
          type: "text_join",
          inputs: { a: text(`${p}-sep`, "|"), b: sanitized },
        }),
      },
    });
    addBlock({
      id: `${p}-if`,
      type: "logic_if",
      inputs: { condition: matches },
      statements: {
        do: addBlock({
          id: `${p}-send`,
          type: "send_message",
          inputs: { text: combined },
        }),
      },
      next: `${p}-checked`,
    });
    out.next = `${p}-if`;
    addBlock({
      id: `${p}-checked`,
      type: "send_message",
      inputs: { text: text(`${p}-checked-txt`, `Checked ${n}`) },
    });
  } else {
    const greeting = addBlock({
      id: `${p}-hi`,
      type: "text_join",
      inputs: {
        a: text(`${p}-hello`, "Hi "),
        b: addBlock({
          id: `${p}-user`,
          type: "user_name",
          inputs: {
            user: addBlock({ id: `${p}-sender`, type: "user_sender" }),
          },
        }),
      },
    });
    out.next = addBlock({
      id: `${p}-buttons`,
      type: "send_buttons",
      inputs: { text: greeting },
      fields: { button1: `Go ${n}`, button2: `Stop ${n}` },
      next: `${p}-bye`,
    });
    addBlock({
      id: `${p}-bye`,
      type: "send_message",
      inputs: { text: text(`${p}-bye-txt`, `Bye ${n}`) },
    });
  }
}

const ir = {
  irVersion: 1,
  projectId: "conformance-suite",
  name: "Conformance Bot",
  blocks,
};
const scenario = {
  name: "Stage 25 conformance suite — 240 programs",
  steps: Array.from({ length: PROGRAM_COUNT }, (_value, index) => ({
    input: `/c${pad(index + 1)}`,
    expect: null,
  })),
};

const server = await createServer({
  root: studioRoot,
  configFile: false,
  logLevel: "error",
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true },
  appType: "custom",
});
let expected;
try {
  const engine = await server.ssrLoadModule("/src/simulator/engine.ts");
  const validator = await server.ssrLoadModule("/src/ir/validate.ts");
  const report = validator.validateIr(ir);
  if (!report.valid || report.diagnostics.length > 0) {
    throw new Error(`conformance IR not clean: ${JSON.stringify(report.diagnostics.slice(0, 5))}`);
  }
  let state = engine.createSimulatorState();
  expected = [];
  for (const step of scenario.steps) {
    const result = engine.runSimulation(
      ir,
      { text: step.input },
      { previousState: state, fakeUserName: "Mina" },
    );
    state = result.finalState;
    const botMessages = result.newMessages.filter((message) => message.sender === "bot");
    const sortObject = (object) =>
      Object.fromEntries(
        Object.keys(object)
          .sort()
          .map((key) => [key, object[key]]),
      );
    expected.push({
      input: step.input,
      replies: botMessages.map((message) => message.text),
      buttons: botMessages.map((message) => (message.buttons ?? []).map((button) => button.text)),
      variables: sortObject(state.variables),
      tables: sortObject(state.tables),
    });
  }
} finally {
  await server.close();
}

mkdirSync(join(root, "fixtures/behavior"), { recursive: true });
writeFileSync(join(root, "fixtures/ir/conformance-suite.json"), `${JSON.stringify(ir, null, 2)}\n`);
writeFileSync(
  join(root, "fixtures/behavior/conformance-scenario.json"),
  `${JSON.stringify(scenario, null, 2)}\n`,
);
writeFileSync(
  join(root, "fixtures/behavior/conformance-expected.json"),
  `${JSON.stringify(expected, null, 2)}\n`,
);
console.log(`Built ${PROGRAM_COUNT} conformance programs (${blocks.length} blocks).`);
