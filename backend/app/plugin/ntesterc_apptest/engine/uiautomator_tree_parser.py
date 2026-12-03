# -*- coding: utf-8 -*-
# @author: ntesterc

from __future__ import annotations

import xml.etree.ElementTree as ET
from typing import Any

from .uiautomator_helper import bounds_center, parse_bounds


def flatten_ui_tree(xml_text: str, limit: int = 300) -> list[dict[str, Any]]:
    if not xml_text.strip():
        return []
    try:
        root = ET.fromstring(xml_text)
    except ET.ParseError:
        return []
    items: list[dict[str, Any]] = []
    for node in root.iter():
        bounds = node.attrib.get("bounds", "")
        center = bounds_center(bounds)
        if not center:
            continue
        rid = node.attrib.get("resource-id", "").strip()
        text = node.attrib.get("text", "").strip()
        desc = node.attrib.get("content-desc", "").strip()
        clazz = node.attrib.get("class", "").strip()
        if not any([rid, text, desc]):
            continue
        clickable = node.attrib.get("clickable", "false") == "true"
        items.append(
            {
                "resource_id": rid,
                "text": text,
                "content_desc": desc,
                "class": clazz,
                "bounds": bounds,
                "x": center[0],
                "y": center[1],
                "clickable": clickable,
            }
        )
        if len(items) >= limit:
            break
    return items


def find_element_at_point(
    elements: list[dict[str, Any]], x: int, y: int
) -> dict[str, Any] | None:
    best: dict[str, Any] | None = None
    best_area = None
    for el in elements:
        parsed = parse_bounds(str(el.get("bounds") or ""))
        if not parsed:
            continue
        x1, y1, x2, y2 = parsed
        if x1 <= x <= x2 and y1 <= y <= y2:
            area = (x2 - x1) * (y2 - y1)
            if best is None or (best_area is not None and area < best_area):
                best = el
                best_area = area
    return best
