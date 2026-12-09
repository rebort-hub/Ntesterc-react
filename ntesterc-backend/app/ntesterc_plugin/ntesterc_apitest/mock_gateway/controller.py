# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query, Request
from fastapi.responses import JSONResponse, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission, db_getter
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import ApiAutoMockRuleQueryParam, ApiAutoMockSyncSchema
from .service import ApiAutoMockGatewayService

ApiAutoMockGatewayRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/mock_gateway",
    tags=["Mock 网关"],
)


@ApiAutoMockGatewayRouter.get(
    "/rule/list",
    summary="Mock 规则列表",
    response_model=ResponseSchema[list[dict]],
)
async def list_api_auto_mock_rule_controller(
    search: Annotated[ApiAutoMockRuleQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:mock:query"]))],
) -> JSONResponse:
    result = await ApiAutoMockGatewayService.get_rules_service(auth=auth, search=search)
    return SuccessResponse(data=result, msg="查询 Mock 规则成功")


@ApiAutoMockGatewayRouter.post(
    "/rule/sync",
    summary="同步集合 Mock 配置与规则",
    response_model=ResponseSchema[dict],
)
async def sync_api_auto_mock_rule_controller(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:mock:update"]))],
    project_id: Annotated[int, Query(description="项目ID")],
    data: ApiAutoMockSyncSchema,
) -> JSONResponse:
    result = await ApiAutoMockGatewayService.sync_rules_service(auth=auth, project_id=project_id, data=data)
    return SuccessResponse(data=result, msg="同步 Mock 规则成功")


@ApiAutoMockGatewayRouter.get(
    "/preview",
    summary="Mock 访问地址预览",
    response_model=ResponseSchema[dict],
)
async def preview_api_auto_mock_controller(
    request: Request,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:mock:query"]))],
    project_id: Annotated[int, Query(description="项目ID")],
    collection_id: Annotated[int, Query(description="集合ID")],
) -> JSONResponse:
    result = await ApiAutoMockGatewayService.preview_service(
        auth=auth, project_id=project_id, collection_id=collection_id, request=request
    )
    return SuccessResponse(data=result, msg="获取 Mock 地址成功")


ApiAutoMockServeRouter = APIRouter(
    prefix="/mock_gateway/serve",
    tags=["Mock 网关公开服务"],
)


@ApiAutoMockServeRouter.api_route(
    "/{project_id}/{tag}/{path:path}",
    methods=["GET", "POST", "PUT", "DELETE", "PATCH", "HEAD", "OPTIONS"],
    summary="Mock 网关响应（公开）",
    include_in_schema=True,
)
async def serve_api_auto_mock_controller(
    request: Request,
    db: Annotated[AsyncSession, Depends(db_getter)],
    project_id: Annotated[int, Path(description="项目ID")],
    tag: Annotated[str, Path(description="Mock 标签")],
    path: Annotated[str, Path(description="请求路径")],
) -> Response:
    return await ApiAutoMockGatewayService.serve_mock_request(
        db,
        project_id=project_id,
        tag=tag,
        path=path,
        method=request.method,
        request=request,
    )
