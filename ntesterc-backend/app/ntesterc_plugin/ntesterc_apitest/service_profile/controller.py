# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Body, Depends, Path
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import (
    ApiAutoServiceProfileCreateSchema,
    ApiAutoServiceProfileOutSchema,
    ApiAutoServiceProfileQueryParam,
    ApiAutoServiceProfileUpdateSchema,
)
from .service import ApiAutoServiceProfileService

ApiAutoServiceProfileRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/service-profile",
    tags=["服务环境"],
)


@ApiAutoServiceProfileRouter.get("/list", summary="服务环境列表", response_model=ResponseSchema[list[ApiAutoServiceProfileOutSchema]])
async def list_service_profile(
    search: Annotated[ApiAutoServiceProfileQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:service_profile:query"]))],
) -> JSONResponse:
    return SuccessResponse(
        data=await ApiAutoServiceProfileService.get_list_service(auth, search),
        msg="查询成功",
    )


@ApiAutoServiceProfileRouter.get("/detail/{id}", summary="服务环境详情", response_model=ResponseSchema[ApiAutoServiceProfileOutSchema])
async def detail_service_profile(
    id: Annotated[int, Path(description="ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:service_profile:detail"]))],
) -> JSONResponse:
    return SuccessResponse(data=await ApiAutoServiceProfileService.get_detail_service(auth, id), msg="获取成功")


@ApiAutoServiceProfileRouter.post("/create", summary="创建服务环境", response_model=ResponseSchema[ApiAutoServiceProfileOutSchema])
async def create_service_profile(
    data: ApiAutoServiceProfileCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:service_profile:create"]))],
) -> JSONResponse:
    return SuccessResponse(data=await ApiAutoServiceProfileService.create_service(auth, data), msg="创建成功")


@ApiAutoServiceProfileRouter.put("/update/{id}", summary="更新服务环境", response_model=ResponseSchema[ApiAutoServiceProfileOutSchema])
async def update_service_profile(
    id: Annotated[int, Path(description="ID")],
    data: ApiAutoServiceProfileUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:service_profile:update"]))],
) -> JSONResponse:
    return SuccessResponse(
        data=await ApiAutoServiceProfileService.update_service(auth, id, data),
        msg="更新成功",
    )


@ApiAutoServiceProfileRouter.post("/test/{id}", summary="测试连接", response_model=ResponseSchema[dict])
async def test_service_profile(
    id: Annotated[int, Path(description="ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:service_profile:query"]))],
) -> JSONResponse:
    return SuccessResponse(data=await ApiAutoServiceProfileService.test_connection_service(auth, id), msg="测试完成")


@ApiAutoServiceProfileRouter.delete("/delete", summary="删除服务环境", response_model=ResponseSchema[None])
async def delete_service_profile(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:service_profile:delete"]))],
) -> JSONResponse:
    await ApiAutoServiceProfileService.delete_service(auth, ids)
    return SuccessResponse(msg="删除成功")
