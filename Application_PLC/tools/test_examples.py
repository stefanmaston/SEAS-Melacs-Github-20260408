#!/usr/bin/env python3
"""Kontrollerar att alla exempel i docs/exempel/micro går att kompilera."""

import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import compile_local
import compile_protect

ROOT = Path(__file__).resolve().parent.parent / "docs" / "exempel" / "micro"


def compile_one(path):
    text = path.read_text(encoding="utf-8")
    with tempfile.TemporaryDirectory() as tmp:
        pous = Path(tmp) / "pous"
        pous.mkdir()
        (pous / path.name).write_text(text, encoding="utf-8")
        if "@MELACS SAFETY" in text:
            return compile_protect.compile_project(tmp)
        return compile_local.compile_project(tmp)


def main():
    files = sorted(ROOT.glob("*.st"))
    if not files:
        print("inga exempel hittades")
        return 1
    bad = 0
    for path in files:
        try:
            image = compile_one(path)
            print(f"ok   {path.name:32} {len(image)} byte")
        except Exception as exc:  # noqa: BLE001
            bad += 1
            print(f"FEL  {path.name}: {exc}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
