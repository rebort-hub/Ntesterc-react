# @author: ntesterc
"""HTML 报告生成与对比。"""

from __future__ import annotations

import html
import json
from datetime import datetime
from typing import Any


def _esc(value: Any) -> str:
    return html.escape("" if value is None else str(value))


def build_batch_report_html(
    *,
    title: str,
    batch_name: str,
    project_id: int,
    execution_id: int,
    run_status: str,
    summary: dict[str, Any],
    started_at: str | None = None,
    finished_at: str | None = None,
) -> str:
    items = summary.get("items") if isinstance(summary.get("items"), list) else []
    passed = int(summary.get("passed_items") or summary.get("passed", 0) or 0)
    failed = int(summary.get("failed_items") or 0)
    total = int(summary.get("total_items") or len(items) or 0)
    rows_html = []
    for row in items:
        if not isinstance(row, dict):
            continue
        ok = row.get("passed")
        mark = "✓" if ok else "✗"
        color = "#16a34a" if ok else "#dc2626"
        rows_html.append(
            "<tr>"
            f"<td>{_esc(row.get('index'))}</td>"
            f"<td>{_esc(row.get('type'))}</td>"
            f"<td>{_esc(row.get('name') or row.get('target_id'))}</td>"
            f'<td style="color:{color};font-weight:600">{mark}</td>'
            f"<td>{_esc(row.get('duration_ms'))}</td>"
            f"<td>{_esc(row.get('error') or '')}</td>"
            "</tr>"
        )
    body_rows = "\n".join(rows_html) or '<tr><td colspan="6">无明细</td></tr>'
    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <title>{_esc(title)}</title>
  <style>
    body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; margin: 24px; color: #1f2937; }}
    h1 {{ font-size: 22px; margin-bottom: 8px; }}
    .meta {{ color: #6b7280; font-size: 13px; margin-bottom: 20px; }}
    .cards {{ display: flex; gap: 12px; margin-bottom: 20px; }}
    .card {{ flex: 1; background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px; }}
    .card strong {{ display: block; font-size: 24px; }}
    table {{ width: 100%; border-collapse: collapse; font-size: 13px; }}
    th, td {{ border: 1px solid #e5e7eb; padding: 8px; text-align: left; }}
    th {{ background: #f3f4f6; }}
    .status {{ font-weight: 700; color: {'#16a34a' if run_status == 'passed' else '#dc2626'}; }}
  </style>
</head>
<body>
  <h1>{_esc(title)}</h1>
  <div class="meta">
    项目 #{project_id} · 作业 {_esc(batch_name)} · 执行 #{execution_id}<br/>
    状态 <span class="status">{_esc(run_status)}</span>
    · 开始 {_esc(started_at or '-')} · 结束 {_esc(finished_at or '-')}
  </div>
  <div class="cards">
    <div class="card"><span>总项</span><strong>{total}</strong></div>
    <div class="card"><span>通过</span><strong style="color:#16a34a">{passed}</strong></div>
    <div class="card"><span>失败</span><strong style="color:#dc2626">{failed}</strong></div>
  </div>
  <table>
    <thead><tr><th>#</th><th>类型</th><th>名称</th><th>结果</th><th>耗时(ms)</th><th>错误</th></tr></thead>
    <tbody>{body_rows}</tbody>
  </table>
  <p class="meta">生成时间 {datetime.now().strftime('%Y-%m-%d %H:%M:%S')} · ntesterc api automation</p>
</body>
</html>"""


def compare_execution_summaries(left: dict[str, Any], right: dict[str, Any]) -> dict[str, Any]:
    left_items = {
        f"{x.get('type')}:{x.get('target_id')}": x
        for x in (left.get("items") or [])
        if isinstance(x, dict)
    }
    right_items = {
        f"{x.get('type')}:{x.get('target_id')}": x
        for x in (right.get("items") or [])
        if isinstance(x, dict)
    }
    keys = sorted(set(left_items) | set(right_items))
    diffs: list[dict[str, Any]] = []
    for key in keys:
        l_item = left_items.get(key)
        r_item = right_items.get(key)
        l_pass = bool((l_item or {}).get("passed"))
        r_pass = bool((r_item or {}).get("passed"))
        if l_pass != r_pass:
            diffs.append(
                {
                    "key": key,
                    "left_passed": l_pass,
                    "right_passed": r_pass,
                    "left": l_item,
                    "right": r_item,
                    "change": "fixed" if not l_pass and r_pass else "regressed" if l_pass and not r_pass else "changed",
                }
            )
    return {
        "left_passed": left.get("passed"),
        "right_passed": right.get("passed"),
        "diff_count": len(diffs),
        "diffs": diffs,
    }


def summary_to_json_text(summary: dict[str, Any] | None) -> str | None:
    if not summary:
        return None
    return json.dumps(summary, ensure_ascii=False)
