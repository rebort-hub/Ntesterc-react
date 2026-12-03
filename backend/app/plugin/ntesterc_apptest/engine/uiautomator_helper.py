# -*- coding: utf-8 -*-
# @author: ntesterc

from __future__ import annotations

import re
import xml.etree.ElementTree as ET
from typing import Any

_BOUNDS_RE = re.compile(r"\[(\d+),(\d+)\]\[(\d+),(\d+)\]")


def parse_bounds(bounds: str) -> tuple[int, int, int, int] | None:
    match = _BOUNDS_RE.search(bounds or "")
    if not match:
        return None
    x1, y1, x2, y2 = map(int, match.groups())
    return x1, y1, x2, y2


def bounds_center(bounds: str) -> tuple[int, int] | None:
    parsed = parse_bounds(bounds)
    if not parsed:
        return None
    x1, y1, x2, y2 = parsed
    return (x1 + x2) // 2, (y1 + y2) // 2


def _node_matches(node: ET.Element, locator_type: str, locator_value: str) -> bool:
    value = (locator_value or "").strip()
    if not value:
        return False
    if locator_type in ("id", "resource_id"):
        rid = node.attrib.get("resource-id", "")
        return value in rid or rid.endswith(f"/{value}")
    if locator_type == "text":
        text = node.attrib.get("text", "")
        return value == text or value in text
    if locator_type in ("accessibility_id", "content-desc", "content_desc"):
        desc = node.attrib.get("content-desc", "")
        return value == desc or value in desc
    if locator_type == "class_name":
        return value == node.attrib.get("class", "")
    if locator_type == "xpath":
        # 简化 xpath：仅支持 //node[@attr='value']
        m = re.match(r"//\w+\[@(\w+)='([^']+)'\]", value)
        if m:
            attr, expected = m.group(1), m.group(2)
            return node.attrib.get(attr, "") == expected
    return False


def find_element_in_dump(
    xml_text: str,
    locator_type: str,
    locator_value: str,
) -> dict[str, Any] | None:
    if not xml_text.strip():
        return None
    try:
        root = ET.fromstring(xml_text)
    except ET.ParseError:
        return None
    for node in root.iter():
        if not _node_matches(node, locator_type, locator_value):
            continue
        bounds = node.attrib.get("bounds", "")
        center = bounds_center(bounds)
        if not center:
            continue
        return {
            "bounds": bounds,
            "x": center[0],
            "y": center[1],
            "text": node.attrib.get("text", ""),
            "resource_id": node.attrib.get("resource-id", ""),
            "content_desc": node.attrib.get("content-desc", ""),
        }
    return None


def element_exists_in_dump(xml_text: str, locator_type: str, locator_value: str) -> bool:
    return find_element_in_dump(xml_text, locator_type, locator_value) is not None
