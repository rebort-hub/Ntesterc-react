# -*- coding: utf-8 -*-
# @author: ntesterc
"""设备云节点长连接帧协议（与 DeviceNode 兼容）。"""

from __future__ import annotations

import struct

TUNNEL_FRAME_MAGIC = 0xFE
_LEN = struct.Struct(">H")


def pack_tunnel_frame(device_id: str, payload: bytes) -> bytes:
    dev_b = device_id.encode("utf-8")
    if len(dev_b) > 0xFFFF:
        raise ValueError("device_id too long")
    return bytes([TUNNEL_FRAME_MAGIC]) + _LEN.pack(len(dev_b)) + dev_b + payload


def unpack_tunnel_frame(data: bytes) -> tuple[str, bytes] | None:
    if len(data) < 3 or data[0] != TUNNEL_FRAME_MAGIC:
        return None
    dev_len = _LEN.unpack(data[1:3])[0]
    start = 3
    end = start + dev_len
    if end > len(data):
        return None
    device_id = data[start:end].decode("utf-8", errors="replace")
    return device_id, data[end:]
