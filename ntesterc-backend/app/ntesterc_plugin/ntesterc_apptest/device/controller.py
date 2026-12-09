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
    AppDeviceCatalogFiltersSchema,
    AppDeviceCreateSchema,
    AppDeviceDiscoverSchema,
    AppDeviceDriverProbeResultSchema,
    AppDeviceDriverProbeSchema,
    AppDeviceOutSchema,
    AppDeviceQueryParam,
    AppDeviceUpdateSchema,
)
from .service import AppDeviceService

AppDeviceRouter = APIRouter(route_class=OperationLogRoute, prefix="/device", tags=["APP设备管理"])


@AppDeviceRouter.get(
    "/detail/{id}",
    summary="设备详情",
    response_model=ResponseSchema[AppDeviceOutSchema],
)
async def get_device_detail_controller(
    id: Annotated[int, Path(description="设备ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:detail"]))],
) -> JSONResponse:
    result = await AppDeviceService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取设备详情成功")


@AppDeviceRouter.get(
    "/list",
    summary="设备列表",
    response_model=ResponseSchema[list[AppDeviceOutSchema]],
)
async def get_device_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[AppDeviceQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:query"]))],
) -> JSONResponse:
    result = await AppDeviceService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询设备列表成功")
    return SuccessResponse(data=result, msg="查询设备列表成功")


@AppDeviceRouter.post(
    "/create",
    summary="注册设备",
    response_model=ResponseSchema[AppDeviceOutSchema],
)
async def create_device_controller(
    data: AppDeviceCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:create"]))],
) -> JSONResponse:
    result = await AppDeviceService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="注册设备成功")


@AppDeviceRouter.put(
    "/update/{id}",
    summary="更新设备",
    response_model=ResponseSchema[AppDeviceOutSchema],
)
async def update_device_controller(
    id: Annotated[int, Path(description="设备ID")],
    data: AppDeviceUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:update"]))],
) -> JSONResponse:
    result = await AppDeviceService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新设备成功")


@AppDeviceRouter.delete(
    "/delete",
    summary="删除设备",
    response_model=ResponseSchema[None],
)
async def delete_device_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:delete"]))],
) -> JSONResponse:
    await AppDeviceService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除设备成功")


@AppDeviceRouter.post(
    "/discover",
    summary="扫描本机设备",
    description="Android 通过 ADB、HarmonyOS 通过 HDC、iOS 通过 idevice_id + WDA endpoint 扫描",
)
async def discover_device_controller(
    data: AppDeviceDiscoverSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:discover"]))],
) -> JSONResponse:
    result = await AppDeviceService.discover_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="设备扫描完成")


@AppDeviceRouter.post(
    "/refresh/{id}",
    summary="刷新设备状态",
)
async def refresh_device_controller(
    id: Annotated[int, Path(description="设备ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:refresh"]))],
) -> JSONResponse:
    result = await AppDeviceService.refresh_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="设备状态已刷新")


@AppDeviceRouter.post(
    "/release/{id}",
    summary="释放设备占用",
)
async def release_device_controller(
    id: Annotated[int, Path(description="设备ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:release"]))],
) -> JSONResponse:
    result = await AppDeviceService.release_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="设备已释放")


@AppDeviceRouter.post(
    "/driver-probe",
    summary="测试驱动服务连通性",
    description="探测 Appium Server、鸿蒙 AiTest(uitest) 端口或 Hypium 网关，便于云平台连接办公网执行节点",
    response_model=ResponseSchema[AppDeviceDriverProbeResultSchema],
)
async def probe_device_driver_controller(
    data: AppDeviceDriverProbeSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:query"]))],
) -> JSONResponse:
    result = await AppDeviceService.probe_driver_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg=result.get("message") or "探测完成")


@AppDeviceRouter.get(
    "/catalog/filters",
    summary="设备库筛选项",
    response_model=ResponseSchema[AppDeviceCatalogFiltersSchema],
)
async def get_device_catalog_filters_controller(
    project_id: Annotated[int, Query(description="项目ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:query"]))],
) -> JSONResponse:
    result = await AppDeviceService.get_catalog_filters_service(auth=auth, project_id=project_id)
    return SuccessResponse(data=result, msg="获取设备筛选项成功")
