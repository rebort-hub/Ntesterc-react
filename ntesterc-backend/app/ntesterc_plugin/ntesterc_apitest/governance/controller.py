# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_exceptions import CustomException
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import ApiAutoPublishTransitionSchema
from .service import ApiAutoGovernanceService


def _user_has_permission(auth: AuthSchema, permission: str) -> bool:
    if auth.user and auth.user.is_superuser:
        return True
    if not auth.user or not auth.user.roles:
        return False
    user_permissions = {
        menu.permission
        for role in auth.user.roles
        for menu in role.menus
        if role.status == "0" and menu.permission and menu.status == "0"
    }
    return permission in user_permissions

ApiAutoGovernanceRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/governance",
    tags=["发布治理"],
)


@ApiAutoGovernanceRouter.post(
    "/publish-transition",
    summary="发布状态流转",
    response_model=ResponseSchema[dict],
)
async def publish_transition_controller(
    data: ApiAutoPublishTransitionSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:governance:submit"]))],
) -> JSONResponse:
    action = (data.action or "").strip().lower()
    if action in {"approve", "reject"} and not _user_has_permission(
        auth, "ntesterc_apitest:governance:approve"
    ):
        raise CustomException(msg="审核操作需要 governance:approve 权限")
    result = await ApiAutoGovernanceService.transition_publish_service(auth, data)
    return SuccessResponse(data=result, msg="状态已更新")


@ApiAutoGovernanceRouter.get(
    "/publish-status/{resource_type}/{resource_id}",
    summary="查询发布状态",
    response_model=ResponseSchema[dict],
)
async def publish_status_controller(
    resource_type: Annotated[str, Path(description="资源类型")],
    resource_id: Annotated[int, Path(description="资源ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:governance:query"]))],
) -> JSONResponse:
    result = await ApiAutoGovernanceService.get_publish_status_service(auth, resource_type, resource_id)
    return SuccessResponse(data=result, msg="查询成功")
