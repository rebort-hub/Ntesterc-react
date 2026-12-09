# @author: ntesterc

from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..collection.crud import ApiAutoCollectionCRUD
from ..request.crud import ApiAutoRequestCRUD
from ..run_batch.crud import ApiAutoRunBatchCRUD
from ..test_case.crud import ApiAutoTestCaseCRUD
from .publish import RESOURCE_STATUS_FIELD, get_status_value, resolve_transition
from .schema import ApiAutoPublishTransitionSchema


class ApiAutoGovernanceService:
    _LOADERS: dict[str, Any] = {
        "request": (ApiAutoRequestCRUD, "get_obj_by_id_crud"),
        "test_case": (ApiAutoTestCaseCRUD, "get_obj_by_id_crud"),
        "collection": (ApiAutoCollectionCRUD, "get_obj_by_id_crud"),
        "run_batch": (ApiAutoRunBatchCRUD, "get_obj_by_id_crud"),
    }

    @classmethod
    async def transition_publish_service(cls, auth: AuthSchema, data: ApiAutoPublishTransitionSchema) -> dict:
        resource_type = str(data.resource_type or "").strip().lower()
        if resource_type == "testcase":
            resource_type = "test_case"
        loader = cls._LOADERS.get(resource_type)
        if not loader:
            raise CustomException(msg=f"不支持的资源类型: {data.resource_type}")

        crud_cls, method_name = loader
        crud = crud_cls(auth)
        obj = await getattr(crud, method_name)(data.resource_id)
        if not obj:
            raise CustomException(msg="资源不存在")

        current = get_status_value(obj, resource_type)
        action = str(data.action or "").strip().lower()
        if action in {"approve", "reject"} and action == "approve":
            # 审核通过需 governance:approve 权限（在 controller 层校验）
            pass

        new_status = resolve_transition(current, action)
        field = RESOURCE_STATUS_FIELD[resource_type]
        setattr(obj, field, new_status)
        await auth.db.flush()

        return {
            "resource_type": resource_type,
            "resource_id": data.resource_id,
            "previous_status": current,
            "status": new_status,
            "action": action,
            "remark": data.remark,
        }

    @classmethod
    async def get_publish_status_service(
        cls, auth: AuthSchema, resource_type: str, resource_id: int
    ) -> dict:
        resource_type = resource_type.strip().lower()
        if resource_type == "testcase":
            resource_type = "test_case"
        loader = cls._LOADERS.get(resource_type)
        if not loader:
            raise CustomException(msg=f"不支持的资源类型: {resource_type}")
        crud_cls, method_name = loader
        obj = await getattr(crud_cls(auth), method_name)(resource_id)
        if not obj:
            raise CustomException(msg="资源不存在")
        status = get_status_value(obj, resource_type)
        return {
            "resource_type": resource_type,
            "resource_id": resource_id,
            "status": status,
            "allowed_actions": cls._allowed_actions(status),
        }

    @staticmethod
    def _allowed_actions(status: str) -> list[str]:
        from .publish import TRANSITIONS

        return list(TRANSITIONS.get(status, {}).keys())
