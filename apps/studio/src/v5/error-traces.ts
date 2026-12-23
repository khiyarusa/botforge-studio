import { getBlockDefinition } from "@botforge/blocks";
import type { IrBlock, ProjectIr } from "../ir/types";

export interface RuntimeErrorTrace {
  blockId: string | null;
  blockType: string | null;
  title: { en: string; fa: string };
  explanation: { en: string; fa: string };
  fixIt: { en: string; fa: string };
  stepIndex: number;
}

function findErrorBlock(
  ir: ProjectIr,
  message: string,
  blockId?: string,
): { block: IrBlock | null; stepIndex: number } {
  if (blockId) {
    const index = ir.blocks.findIndex((block) => block.id === blockId);
    if (index >= 0) return { block: ir.blocks[index]!, stepIndex: index };
  }
  const lower = message.toLowerCase();
  const foundIndex = ir.blocks.findIndex((block) => {
    const definition = getBlockDefinition(block.type);
    if (block.type === "assert_condition" && lower.includes("assert")) return true;
    if (block.type === "retry_backoff" && lower.includes("retry")) return true;
    if (block.type.includes("http") && (lower.includes("http") || lower.includes("timeout")))
      return true;
    if (definition?.category === "shop-payments" && lower.includes("payment")) return true;
    return false;
  });
  return { block: foundIndex >= 0 ? ir.blocks[foundIndex]! : null, stepIndex: foundIndex };
}

export function traceRuntimeError(
  ir: ProjectIr,
  message: string,
  blockId?: string,
): RuntimeErrorTrace {
  const { block, stepIndex } = findErrorBlock(ir, message, blockId);
  const lower = message.toLowerCase();
  if (lower.includes("assert") || block?.type === "assert_condition") {
    return {
      blockId: block?.id ?? null,
      blockType: block?.type ?? null,
      stepIndex,
      title: { en: "A check did not pass", fa: "یک بررسی رد شد" },
      explanation: {
        en: `The bot stopped because a safety check failed: ${message}`,
        fa: `ربات متوقف شد چون یک بررسی ایمنی رد شد: ${message}`,
      },
      fixIt: {
        en: "Open the check block and fix the value or message it compares.",
        fa: "بلوک بررسی را باز کن و مقدار یا پیامی که مقایسه می‌کند درست کن.",
      },
    };
  }
  if (lower.includes("retry") || lower.includes("failed")) {
    return {
      blockId: block?.id ?? null,
      blockType: block?.type ?? null,
      stepIndex,
      title: { en: "A slow step gave up", fa: "یک قدم کند تسلیم شد" },
      explanation: {
        en: `A retry or network step still failed after trying again: ${message}`,
        fa: `یک قدم تلاش دوباره یا شبکه بعد از تلاش دوباره هم شکست: ${message}`,
      },
      fixIt: {
        en: "Add a fallback reply or check that the web address and env name are right.",
        fa: "یک پاسخ جایگزین اضافه کن یا آدرس وب و اسم متغیر محیطی را بررسی کن.",
      },
    };
  }
  if (block) {
    const definition = getBlockDefinition(block.type);
    return {
      blockId: block.id,
      blockType: block.type,
      stepIndex,
      title: {
        en: `Problem in ${definition?.type ?? block.type}`,
        fa: `مشکل در ${definition?.type ?? block.type}`,
      },
      explanation: {
        en: `This block stopped the bot: ${message}`,
        fa: `این بلوک ربات را متوقف کرد: ${message}`,
      },
      fixIt: {
        en: "Open this block, fill its empty fields and connect the missing inputs.",
        fa: "این بلوک را باز کن، فیلدهای خالی را پر کن و ورودی‌های گم‌شده را وصل کن.",
      },
    };
  }
  return {
    blockId: null,
    blockType: null,
    stepIndex: -1,
    title: { en: "The bot hit an unexpected problem", fa: "ربات به مشکل پیش‌بینی‌نشده خورد" },
    explanation: {
      en: `The bot could not finish this step: ${message}`,
      fa: `ربات نتوانست این قدم را تمام کند: ${message}`,
    },
    fixIt: {
      en: "Open the simulator, run /start again and check the last highlighted block.",
      fa: "شبیه‌ساز را باز کن، دوباره /start را اجرا کن و آخرین بلوک مشخص‌شده را ببین.",
    },
  };
}

export function errorTraceFromSimulation(
  ir: ProjectIr,
  result: { steps: ReadonlyArray<{ blockId: string; error?: string }>; errors: readonly string[] },
): RuntimeErrorTrace | null {
  const failedStep = result.steps.find((step) => step.error);
  if (!failedStep?.error && result.errors.length === 0) return null;
  const message = failedStep?.error ?? result.errors[result.errors.length - 1] ?? "unknown error";
  return traceRuntimeError(ir, message, failedStep?.blockId);
}
