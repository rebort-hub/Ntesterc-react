# @author: ntesterc
"""批量作业发布门禁：仅已发布资源可入批/执行。"""

from __future__ import annotations

from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..collection.crud import ApiAutoCollectionCRUD
from ..request.crud import ApiAutoRequestCRUD
from ..test_case.crud import ApiAutoTestCaseCRUD
from .publish import batch_item_type_label, is_published_active, publish_status_label


async def validate_batch_publish_gate(
    auth: AuthSchema,
    *,
    project_id: int,
    items: list | None,
    batch_status: str | None,
    publish_gate: bool,
    from_invoke: bool = False,
) -> None:
    if not is_published_active(batch_status):
        hint = f"批量作业未发布（需为{publish_status_label('active')}状态）"
        if from_invoke:
            raise CustomException(msg=f"CI 门禁：{hint}")
        raise CustomException(msg=hint)

    if not publish_gate:
        return

    if not isinstance(items, list):
        return

    for index, item in enumerate(items):
        if not isinstance(item, dict) or item.get("enabled", True) is False:
            continue
        item_type = str(item.get("type") or "").lower()
        target_id = item.get("target_id")
        if target_id is None:
            continue
        tid = int(target_id)
        label = await _check_item_active(auth, project_id, item_type, tid)
        if label:
            type_label = batch_item_type_label(item_type)
            raise CustomException(
                msg=(
                    f"发布门禁：作业项 #{index + 1}（{type_label}）「{label}」"
                    f"未处于{publish_status_label('active')}状态"
                )
            )


async def _check_item_active(
    auth: AuthSchema, project_id: int, item_type: str, target_id: int
) -> str | None:
    if item_type == "request":
        row = await ApiAutoRequestCRUD(auth).get_obj_by_id_crud(id=target_id)
        if not row or row.project_id != project_id:
            raise CustomException(msg=f"接口 #{target_id} 不存在")
        if not is_published_active(row.request_status):
            return row.name
        return None
    if item_type in {"test_case", "testcase"}:
        row = await ApiAutoTestCaseCRUD(auth).get_obj_by_id_crud(id=target_id)
        if not row or row.project_id != project_id:
            raise CustomException(msg=f"用例 #{target_id} 不存在")
        if not is_published_active(row.case_status):
            return row.name
        return None
    if item_type == "collection":
        row = await ApiAutoCollectionCRUD(auth).get_obj_by_id_crud(id=target_id)
        if not row or row.project_id != project_id:
            raise CustomException(msg=f"集合 #{target_id} 不存在")
        if not is_published_active(row.collection_status):
            return row.name
        return None
    raise CustomException(msg=f"不支持的作业项类型：{batch_item_type_label(item_type)}")
