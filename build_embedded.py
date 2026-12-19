#!/usr/bin/env python3
"""把 data/comps.json 与 data/manual.json 合并并内嵌到 app.js。

用法：
    python3 scripts/build_embedded.py

输出：
    app.js

设计：
- OP.GG 自动数据作为基础；
- manual.json 只覆盖人工确认字段；
- 保留原 app.js 的 UI 逻辑，仅替换内置数据常量。
"""

from __future__ import annotations

import json
import re
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
COMPS_FILE = DATA_DIR / "comps.json"
MANUAL_FILE = DATA_DIR / "manual.json"
APP_FILE = ROOT / "app.js"
CN_TZ = timezone(timedelta(hours=8))

MANUAL_FIELDS = {
    "tier",
    "items",
    "early",
    "mid",
    "late",
    "code",
    "codeNote",
    "hexes",
    "augments",
    "artifacts",
    "tips",
    "counter",
}


def load_json(path: Path) -> dict[str, Any]:
    if not path.exists():
        return {}
    return json.loads(path.read_text(encoding="utf-8"))


def merge_manual(data: dict[str, Any]) -> dict[str, Any]:
    manual = load_json(MANUAL_FILE)
    manual_comps = manual.get("comps", {})
    if not isinstance(manual_comps, dict):
        return data

    merged = json.loads(json.dumps(data, ensure_ascii=False))
    for comp in merged.get("comps", []):
        cid = comp.get("id")
        patch = manual_comps.get(cid)
        if not isinstance(patch, dict):
            continue
        for key in MANUAL_FIELDS:
            value = patch.get(key)
            if value not in (None, "", [], {}):
                comp[key] = value
        if patch.get("manualUpdatedAt"):
            comp["manualUpdatedAt"] = patch["manualUpdatedAt"]
    merged["manual"] = {
        "version": manual.get("version", "manual-v1"),
        "updatedAt": manual.get("updatedAt", ""),
        "note": manual.get("note", ""),
        "count": len(manual_comps),
    }
    return merged


def replace_embedded_constant(app_text: str, payload: dict[str, Any]) -> str:
    json_text = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    replacement = f"const EMBEDDED_DATA = {json_text};"
    pattern = re.compile(r"const EMBEDDED_DATA = \{.*?\};", re.S)
    if pattern.search(app_text):
        return pattern.sub(lambda _: replacement, app_text, count=1)

    marker = "const STORE_KEY"
    if marker not in app_text:
        raise RuntimeError("找不到 STORE_KEY，无法插入 EMBEDDED_DATA")
    return app_text.replace(marker, replacement + "\n\n" + marker, 1)


def main() -> int:
    data = load_json(COMPS_FILE)
    if not isinstance(data, dict) or not isinstance(data.get("comps"), list):
        raise RuntimeError("data/comps.json 缺少 comps 数组")

    data = merge_manual(data)
    data.setdefault("builtAt", datetime.now(CN_TZ).isoformat(timespec="seconds"))

    app_text = APP_FILE.read_text(encoding="utf-8")
    APP_FILE.write_text(replace_embedded_constant(app_text, data), encoding="utf-8")
    print(f"OK: embedded {len(data['comps'])} comps into app.js")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
