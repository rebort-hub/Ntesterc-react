# -*- coding: utf-8 -*-
# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Body, Depends, Path
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import (
    UiTestDataDatasetCreateSchema,
    UiTestDataDatasetQueryParam,
    UiTestDataDatasetUpdateSchema,
    UiTestDataParamCreateSchema,
    UiTestDataParamQueryParam,
    UiTestDataParamUpdateSchema,
)
from .service import UiTestDataService

UiTestDataRouter = APIRouter(route_class=OperationLogRoute, prefix="/test-data", tags=["UI测试数据"])


@UiTestDataRouter.get("/builtin-params", summary="内置参数模板")
async def list_builtin_params_controller(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:case:query"]))],
) -> JSONResponse:
    result = await UiTestDataService.list_builtin_params()
    return SuccessResponse(data=result, msg="获取成功")


@UiTestDataRouter.get("/dataset/list", summary="数据集列表")
async def list_datasets_controller(
    search: Annotated[UiTestDataDatasetQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:case:query"]))],
) -> JSONResponse:
    result = await UiTestDataService.list_datasets(
        auth=auth,
        project_id=search.project_id,
        keyword=search.keyword,
    )
    return SuccessResponse(data=result, msg="获取成功")


@UiTestDataRouter.get("/dataset/detail/{dataset_id}", summary="数据集详情")
async def get_dataset_detail_controller(
    dataset_id: Annotated[int, Path(description="数据集ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:case:query"]))],
) -> JSONResponse:
    result = await UiTestDataService.get_dataset_detail(auth=auth, dataset_id=dataset_id)
    return SuccessResponse(data=result, msg="获取成功")


@UiTestDataRouter.post("/dataset/create", summary="创建数据集")
async def create_dataset_controller(
    data: Annotated[UiTestDataDatasetCreateSchema, Body()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:case:create"]))],
) -> JSONResponse:
    result = await UiTestDataService.create_dataset(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建成功")


@UiTestDataRouter.put("/dataset/update/{dataset_id}", summary="更新数据集")
async def update_dataset_controller(
    dataset_id: Annotated[int, Path(description="数据集ID")],
    data: Annotated[UiTestDataDatasetUpdateSchema, Body()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:case:update"]))],
) -> JSONResponse:
    result = await UiTestDataService.update_dataset(auth=auth, dataset_id=dataset_id, data=data)
    return SuccessResponse(data=result, msg="更新成功")


@UiTestDataRouter.delete("/dataset/delete/{dataset_id}", summary="删除数据集")
async def delete_dataset_controller(
    dataset_id: Annotated[int, Path(description="数据集ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:case:delete"]))],
) -> JSONResponse:
    await UiTestDataService.delete_dataset(auth=auth, dataset_id=dataset_id)
    return SuccessResponse(data=None, msg="删除成功")


@UiTestDataRouter.get("/param/list", summary="参数列表")
async def list_params_controller(
    search: Annotated[UiTestDataParamQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:case:query"]))],
) -> JSONResponse:
    result = await UiTestDataService.list_params(
        auth=auth,
        project_id=search.project_id,
        keyword=search.keyword,
    )
    return SuccessResponse(data=result, msg="获取成功")


@UiTestDataRouter.post("/param/create", summary="创建参数")
async def create_param_controller(
    data: Annotated[UiTestDataParamCreateSchema, Body()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:case:create"]))],
) -> JSONResponse:
    result = await UiTestDataService.create_param(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建成功")


@UiTestDataRouter.put("/param/update/{param_id}", summary="更新参数")
async def update_param_controller(
    param_id: Annotated[int, Path(description="参数ID")],
    data: Annotated[UiTestDataParamUpdateSchema, Body()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:case:update"]))],
) -> JSONResponse:
    result = await UiTestDataService.update_param(auth=auth, param_id=param_id, data=data)
    return SuccessResponse(data=result, msg="更新成功")


@UiTestDataRouter.delete("/param/delete/{param_id}", summary="删除参数")
async def delete_param_controller(
    param_id: Annotated[int, Path(description="参数ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:case:delete"]))],
) -> JSONResponse:
    await UiTestDataService.delete_param(auth=auth, param_id=param_id)
    return SuccessResponse(data=None, msg="删除成功")


@UiTestDataRouter.post("/param/seed-builtin/{project_id}", summary="导入内置参数")
async def seed_builtin_params_controller(
    project_id: Annotated[int, Path(description="项目ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:case:create"]))],
) -> JSONResponse:
    result = await UiTestDataService.seed_builtin_params(auth=auth, project_id=project_id)
    return SuccessResponse(data=result, msg="导入成功")
