#!/usr/bin/env python3
"""Small repeatable export benchmark for BotForge Studio CLI generators.

Usage: python3 scripts/bench/export_bench.py [--runs 10]
Requires debug/release generator binaries in ./target/debug (cargo build -p ... --bins).
"""
import argparse
import json
import shutil
import statistics
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BINARIES = {
    "python": ROOT / "target/debug/botforge-python-export",
    "typescript": ROOT / "target/debug/botforge-typescript-export",
    "rust": ROOT / "target/debug/botforge-rust-export",
}
OPTIONS = ROOT / "scripts/bench/export-options.json"


def measure(binary: Path, ir_path: Path, options_path: Path, runs: int) -> dict:
    times = []
    files = 0
    total_bytes = 0
    for index in range(runs + 1):
        outdir = Path(tempfile.mkdtemp(prefix="botforge-bench-", dir="/tmp"))
        shutil.rmtree(outdir)
        started = time.perf_counter()
        subprocess.run(
            [str(binary), str(ir_path), str(options_path), str(outdir)],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        elapsed = (time.perf_counter() - started) * 1000
        if index > 0:
            times.append(elapsed)
        if index == 0:
            generated = [item for item in outdir.rglob("*") if item.is_file()]
            files = len(generated)
            total_bytes = sum(item.stat().st_size for item in generated)
        shutil.rmtree(outdir)
    return {
        "mean_ms": round(statistics.mean(times), 1),
        "min_ms": round(min(times), 1),
        "max_ms": round(max(times), 1),
        "files": files,
        "bytes": total_bytes,
    }


def make_large_ir(count: int = 1200) -> Path:
    blocks = []
    chains = max(1, count // 3)
    for index in range(chains):
        blocks.extend(
            [
                {
                    "id": f"large-evt-{index}",
                    "type": "event_command",
                    "fields": {"command": f"/start{index}"},
                    "next": f"large-send-{index}",
                },
                {
                    "id": f"large-send-{index}",
                    "type": "send_message",
                    "inputs": {"text": f"large-text-{index}"},
                },
                {
                    "id": f"large-text-{index}",
                    "type": "text_literal",
                    "fields": {"value": f"Hello large {index}"},
                },
            ]
        )
    data = {
        "irVersion": 1,
        "projectId": "bench-large",
        "name": "Large bench bot",
        "blocks": blocks,
    }
    path = Path(tempfile.mkdtemp(prefix="botforge-large-ir-", dir="/tmp")) / "large.json"
    path.write_text(json.dumps(data), encoding="utf-8")
    return path


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--runs", type=int, default=10)
    parser.add_argument("--ir", default=str(ROOT / "fixtures/ir/valid-welcome.json"))
    parser.add_argument("--options", default=str(OPTIONS))
    parser.add_argument("--large", action="store_true", help="also benchmark a 1,201-block project")
    parser.add_argument("--large-blocks", type=int, default=1200)
    parser.add_argument("--assert-budget", action="store_true")
    args = parser.parse_args()
    options_path = Path(args.options)
    if not options_path.exists():
        raise SystemExit(f"missing options file: {options_path}")
    results = {}
    failures = []
    large_ir = None
    try:
        for language, binary in BINARIES.items():
            if not binary.exists():
                results[language] = {"error": f"missing binary: {binary}"}
                if args.assert_budget:
                    failures.append(f"missing binary {binary}")
                continue
            entry = {"welcome": measure(binary, Path(args.ir), options_path, max(1, args.runs))}
            if args.assert_budget and entry["welcome"]["mean_ms"] > 500:
                failures.append(f"{language} welcome export {entry['welcome']['mean_ms']}ms > 500ms")
            if args.large:
                if large_ir is None:
                    large_ir = make_large_ir(args.large_blocks)
                entry["large"] = measure(binary, large_ir, options_path, max(1, min(3, args.runs)))
                if args.assert_budget and entry["large"]["mean_ms"] > 5000:
                    failures.append(f"{language} large export {entry['large']['mean_ms']}ms > 5000ms")
            results[language] = entry
    finally:
        if large_ir is not None:
            shutil.rmtree(large_ir.parent, ignore_errors=True)
    print(json.dumps(results, indent=2))
    if failures:
        print("BUDGET FAILURES: " + "; ".join(failures), file=sys.stderr)
        raise SystemExit(1)


if __name__ == "__main__":
    main()
