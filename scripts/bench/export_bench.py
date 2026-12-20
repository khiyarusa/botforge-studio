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
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BINARIES = {
    "python": ROOT / "target/debug/botforge-python-export",
    "typescript": ROOT / "target/debug/botforge-typescript-export",
    "rust": ROOT / "target/debug/botforge-rust-export",
}
OPTIONS = Path("/tmp/opencode/examples/ts-multi-options.json")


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


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--runs", type=int, default=10)
    parser.add_argument("--ir", default=str(ROOT / "fixtures/ir/valid-welcome.json"))
    parser.add_argument("--options", default=str(OPTIONS))
    args = parser.parse_args()
    options_path = Path(args.options)
    if not options_path.exists():
        fallback = ROOT / "fixtures/ir/export-options.json"
        options_path = fallback
    results = {}
    for language, binary in BINARIES.items():
        if not binary.exists():
            results[language] = {"error": f"missing binary: {binary}"}
            continue
        results[language] = measure(binary, Path(args.ir), options_path, max(1, args.runs))
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
