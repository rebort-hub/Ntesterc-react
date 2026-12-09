# -*- coding: utf-8 -*-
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
    UiElementCreateSchema,
    UiElementOutSchema,
    UiElementPageCreateSchema,
    UiElementPageOutSchema,
    UiElementPageTreeNodeSchema,
    UiElementPageUpdateSchema,
    UiElementQueryParam,
    UiElementUpdateSchema,
)
from .service import UiElementService

UiElementRouter = APIRouter(route_class=OperationLogRoute, prefix="/element", tags=["UI元素库"])


@UiElementRouter.get(
    "/page/tree",
    summary="元素页面目录树",
    response_model=ResponseSchema[list[UiElementPageTreeNodeSchema]],
)
async def get_element_page_tree_controller(
    project_id: Annotated[int, Query(description="项目ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:element:query"]))],
) -> JSONResponse:
    result = await UiElementService.get_page_tree_service(auth=auth, project_id=project_id)
    return SuccessResponse(data=result, msg="查询页面目录成功")


@UiElementRouter.post(
    "/page/create",
    summary="创建页面目录",
    response_model=ResponseSchema[UiElementPageOutSchema],
)
async def create_element_page_controller(
    data: UiElementPageCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:element:create"]))],
) -> JSONResponse:
    result = await UiElementService.create_page_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建页面目录成功")


@UiElementRouter.put(
    "/page/update/{id}",
    summary="更新页面目录",
    response_model=ResponseSchema[UiElementPageOutSchema],
)
async def update_element_page_controller(
    id: Annotated[int, Path(description="页面ID")],
    data: UiElementPageUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:element:update"]))],
) -> JSONResponse:
    result = await UiElementService.update_page_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新页面目录成功")


@UiElementRouter.delete(
    "/page/delete",
    summary="删除页面目录",
    response_model=ResponseSchema[None],
)
async def delete_element_page_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:element:delete"]))],
) -> JSONResponse:
    await UiElementService.delete_page_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除页面目录成功")


@UiElementRouter.get(
    "/options",
    summary="元素下拉选项",
    response_model=ResponseSchema[list[dict]],
)
async def get_element_options_controller(
    project_id: Annotated[int, Query(description="项目ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:element:query"]))],
) -> JSONResponse:
    result = await UiElementService.list_options_service(auth=auth, project_id=project_id)
    return SuccessResponse(data=result, msg="查询元素选项成功")


@UiElementRouter.get(
    "/detail/{id}",
    summary="元素详情",
    response_model=ResponseSchema[UiElementOutSchema],
)
async def get_element_detail_controller(
    id: Annotated[int, Path(description="元素ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:element:detail"]))],
) -> JSONResponse:
    result = await UiElementService.get_element_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取元素详情成功")


@UiElementRouter.get(
    "/list",
    summary="元素列表",
    response_model=ResponseSchema[list[UiElementOutSchema]],
)
async def get_element_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[UiElementQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:element:query"]))],
) -> JSONResponse:
    result = await UiElementService.get_element_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询元素列表成功")
    return SuccessResponse(data=result, msg="查询元素列表成功")


@UiElementRouter.post(
    "/create",
    summary="创建元素",
    response_model=ResponseSchema[UiElementOutSchema],
)
async def create_element_controller(
    data: UiElementCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:element:create"]))],
) -> JSONResponse:
    result = await UiElementService.create_element_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建元素成功")


@UiElementRouter.put(
    "/update/{id}",
    summary="更新元素",
    response_model=ResponseSchema[UiElementOutSchema],
)
async def update_element_controller(
    id: Annotated[int, Path(description="元素ID")],
    data: UiElementUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:element:update"]))],
) -> JSONResponse:
    result = await UiElementService.update_element_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新元素成功")


@UiElementRouter.post(
    "/restore/{id}",
    summary="恢复元素",
    response_model=ResponseSchema[UiElementOutSchema],
)
async def restore_element_controller(
    id: Annotated[int, Path(description="元素ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:element:update"]))],
) -> JSONResponse:
    result = await UiElementService.restore_element_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="恢复元素成功")


@UiElementRouter.delete(
    "/delete",
    summary="删除元素",
    response_model=ResponseSchema[None],
)
async def delete_element_controller(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:element:delete"]))],
    ids: Annotated[list[int], Body(description="ID列表")],
    permanent: Annotated[bool, Query(description="是否永久删除")] = False,
) -> JSONResponse:
    await UiElementService.delete_element_service(auth=auth, ids=ids, permanent=permanent)
    return SuccessResponse(msg="删除元素成功" if permanent else "元素已移入回收站")
