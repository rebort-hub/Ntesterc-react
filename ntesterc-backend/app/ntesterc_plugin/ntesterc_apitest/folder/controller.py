# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Body, Depends, Path, Query
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_base_params import PaginationQueryParam
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_logging import log
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import (
    ApiAutoFolderCreateSchema,
    ApiAutoFolderOutSchema,
    ApiAutoFolderQueryParam,
    ApiAutoFolderTreeNodeSchema,
    ApiAutoFolderUpdateSchema,
)
from .service import ApiAutoFolderService

ApiAutoFolderRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/folder",
    tags=["接口目录"],
)


@ApiAutoFolderRouter.get(
    "/detail/{id}",
    summary="目录详情",
    response_model=ResponseSchema[ApiAutoFolderOutSchema],
)
async def get_api_auto_folder_detail_controller(
    id: Annotated[int, Path(description="目录ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:folder:detail"]))],
) -> JSONResponse:
    result = await ApiAutoFolderService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取目录详情成功")


@ApiAutoFolderRouter.get(
    "/list",
    summary="目录列表",
    response_model=ResponseSchema[list[ApiAutoFolderOutSchema]],
)
async def get_api_auto_folder_list_controller(
    search: Annotated[ApiAutoFolderQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:folder:query"]))],
) -> JSONResponse:
    result = await ApiAutoFolderService.get_list_service(auth=auth, search=search)
    log.info("查询目录列表成功")
    return SuccessResponse(data=result, msg="查询目录列表成功")


@ApiAutoFolderRouter.get(
    "/tree",
    summary="目录树",
    response_model=ResponseSchema[list[ApiAutoFolderTreeNodeSchema]],
)
async def get_api_auto_folder_tree_controller(
    project_id: Annotated[int, Query(description="项目ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:folder:query"]))],
) -> JSONResponse:
    result = await ApiAutoFolderService.get_tree_service(auth=auth, project_id=project_id)
    return SuccessResponse(data=result, msg="查询目录树成功")


@ApiAutoFolderRouter.get(
    "/page",
    summary="目录分页",
    response_model=ResponseSchema[list[ApiAutoFolderOutSchema]],
)
async def get_api_auto_folder_page_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[ApiAutoFolderQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:folder:query"]))],
) -> JSONResponse:
    result = await ApiAutoFolderService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    return SuccessResponse(data=result, msg="查询目录分页成功")


@ApiAutoFolderRouter.post(
    "/create",
    summary="创建目录",
    response_model=ResponseSchema[ApiAutoFolderOutSchema],
)
async def create_api_auto_folder_controller(
    data: ApiAutoFolderCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:folder:create"]))],
) -> JSONResponse:
    result = await ApiAutoFolderService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建目录成功")


@ApiAutoFolderRouter.put(
    "/update/{id}",
    summary="更新目录",
    response_model=ResponseSchema[ApiAutoFolderOutSchema],
)
async def update_api_auto_folder_controller(
    id: Annotated[int, Path(description="目录ID")],
    data: ApiAutoFolderUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:folder:update"]))],
) -> JSONResponse:
    result = await ApiAutoFolderService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新目录成功")


@ApiAutoFolderRouter.delete(
    "/delete",
    summary="删除目录",
    response_model=ResponseSchema[None],
)
async def delete_api_auto_folder_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:folder:delete"]))],
) -> JSONResponse:
    await ApiAutoFolderService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除目录成功")
