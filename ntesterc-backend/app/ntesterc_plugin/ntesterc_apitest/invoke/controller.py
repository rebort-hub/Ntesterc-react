# @author: ntesterc

from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission, db_getter
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from app.api.v1.ntesterc_auth.schema import AuthSchema

from .service import ApiAutoInvokeService

ApiAutoInvokeRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/invoke",
    tags=["CI Invoke"],
)


@ApiAutoInvokeRouter.get(
    "",
    summary="CI Invoke 对外执行入口（Token 鉴权）",
    response_model=ResponseSchema[dict],
)
async def api_auto_invoke_controller(
    db: Annotated[AsyncSession, Depends(db_getter)],
    project_id: Annotated[int, Query(description="项目ID")],
    token: Annotated[str, Query(description="Invoke Token")],
    opt: Annotated[str, Query(description="操作: runrequest|runcollection|runtestcase|ping")],
    target_id: Annotated[int | None, Query(description="目标ID")] = None,
    environment_id: Annotated[int | None, Query(description="环境ID")] = None,
) -> JSONResponse:
    result = await ApiAutoInvokeService.handle_invoke_service(
        db,
        project_id=project_id,
        token=token,
        opt=opt,
        target_id=target_id,
        environment_id=environment_id,
        extra_vars=None,
    )
    return SuccessResponse(data=result, msg="ok")


@ApiAutoInvokeRouter.post(
    "/token/rotate",
    summary="轮换项目 Invoke Token",
    response_model=ResponseSchema[dict],
)
async def rotate_api_auto_invoke_token_controller(
    project_id: Annotated[int, Query(description="项目ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:invoke:update"]))],
) -> JSONResponse:
    result = await ApiAutoInvokeService.rotate_token_service(auth=auth, project_id=project_id)
    return SuccessResponse(data=result, msg="已生成 Invoke Token")
