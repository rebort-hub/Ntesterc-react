# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Body, Depends, Path
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_base_params import PaginationQueryParam
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_logging import log
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import (
    ApiAutoCollectionCreateSchema,
    ApiAutoCollectionOutSchema,
    ApiAutoCollectionQueryParam,
    ApiAutoCollectionRunSchema,
    ApiAutoCollectionUpdateSchema,
)
from .service import ApiAutoCollectionService

ApiAutoCollectionRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/collection",
    tags=["场景集合"],
)


@ApiAutoCollectionRouter.get(
    "/detail/{id}",
    summary="场景集合详情",
    response_model=ResponseSchema[ApiAutoCollectionOutSchema],
)
async def get_api_auto_collection_detail_controller(
    id: Annotated[int, Path(description="集合ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:collection:detail"]))],
) -> JSONResponse:
    result = await ApiAutoCollectionService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取场景集合详情成功")


@ApiAutoCollectionRouter.get(
    "/list",
    summary="场景集合列表",
    response_model=ResponseSchema[list[ApiAutoCollectionOutSchema]],
)
async def get_api_auto_collection_list_controller(
    search: Annotated[ApiAutoCollectionQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:collection:query"]))],
) -> JSONResponse:
    result = await ApiAutoCollectionService.get_list_service(auth=auth, search=search)
    log.info("查询场景集合列表成功")
    return SuccessResponse(data=result, msg="查询场景集合列表成功")


@ApiAutoCollectionRouter.get(
    "/page",
    summary="场景集合分页",
    response_model=ResponseSchema[list[ApiAutoCollectionOutSchema]],
)
async def get_api_auto_collection_page_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[ApiAutoCollectionQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:collection:query"]))],
) -> JSONResponse:
    result = await ApiAutoCollectionService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    return SuccessResponse(data=result, msg="查询场景集合分页成功")


@ApiAutoCollectionRouter.post(
    "/create",
    summary="创建场景集合",
    response_model=ResponseSchema[ApiAutoCollectionOutSchema],
)
async def create_api_auto_collection_controller(
    data: ApiAutoCollectionCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:collection:create"]))],
) -> JSONResponse:
    result = await ApiAutoCollectionService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建场景集合成功")


@ApiAutoCollectionRouter.put(
    "/update/{id}",
    summary="更新场景集合",
    response_model=ResponseSchema[ApiAutoCollectionOutSchema],
)
async def update_api_auto_collection_controller(
    id: Annotated[int, Path(description="集合ID")],
    data: ApiAutoCollectionUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:collection:update"]))],
) -> JSONResponse:
    result = await ApiAutoCollectionService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新场景集合成功")


@ApiAutoCollectionRouter.post(
    "/run/{id}",
    summary="执行场景集合",
    response_model=ResponseSchema[dict],
)
async def run_api_auto_collection_controller(
    id: Annotated[int, Path(description="集合ID")],
    data: ApiAutoCollectionRunSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:collection:run"]))],
) -> JSONResponse:
    result = await ApiAutoCollectionService.run_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="执行场景集合成功")


@ApiAutoCollectionRouter.delete(
    "/delete",
    summary="删除场景集合",
    response_model=ResponseSchema[None],
)
async def delete_api_auto_collection_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:collection:delete"]))],
) -> JSONResponse:
    await ApiAutoCollectionService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除场景集合成功")
