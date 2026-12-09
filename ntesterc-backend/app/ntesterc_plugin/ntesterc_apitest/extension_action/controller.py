# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Body, Depends, Path
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import (
    ApiAutoExtensionActionCreateSchema,
    ApiAutoExtensionActionOutSchema,
    ApiAutoExtensionActionQueryParam,
    ApiAutoExtensionActionUpdateSchema,
)
from .service import ApiAutoExtensionActionService

ApiAutoExtensionActionRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/extension-action",
    tags=["扩展动作"],
)


@ApiAutoExtensionActionRouter.get("/list", summary="扩展动作列表", response_model=ResponseSchema[list[ApiAutoExtensionActionOutSchema]])
async def list_extension_action(
    search: Annotated[ApiAutoExtensionActionQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:extension_action:query"]))],
) -> JSONResponse:
    return SuccessResponse(
        data=await ApiAutoExtensionActionService.get_list_service(auth, search),
        msg="查询成功",
    )


@ApiAutoExtensionActionRouter.get("/detail/{id}", summary="扩展动作详情", response_model=ResponseSchema[ApiAutoExtensionActionOutSchema])
async def detail_extension_action(
    id: Annotated[int, Path(description="ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:extension_action:detail"]))],
) -> JSONResponse:
    return SuccessResponse(data=await ApiAutoExtensionActionService.get_detail_service(auth, id), msg="获取成功")


@ApiAutoExtensionActionRouter.post("/create", summary="创建扩展动作", response_model=ResponseSchema[ApiAutoExtensionActionOutSchema])
async def create_extension_action(
    data: ApiAutoExtensionActionCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:extension_action:create"]))],
) -> JSONResponse:
    return SuccessResponse(data=await ApiAutoExtensionActionService.create_service(auth, data), msg="创建成功")


@ApiAutoExtensionActionRouter.put("/update/{id}", summary="更新扩展动作", response_model=ResponseSchema[ApiAutoExtensionActionOutSchema])
async def update_extension_action(
    id: Annotated[int, Path(description="ID")],
    data: ApiAutoExtensionActionUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:extension_action:update"]))],
) -> JSONResponse:
    return SuccessResponse(
        data=await ApiAutoExtensionActionService.update_service(auth, id, data),
        msg="更新成功",
    )


@ApiAutoExtensionActionRouter.delete("/delete", summary="删除扩展动作", response_model=ResponseSchema[None])
async def delete_extension_action(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:extension_action:delete"]))],
) -> JSONResponse:
    await ApiAutoExtensionActionService.delete_service(auth, ids)
    return SuccessResponse(msg="删除成功")
