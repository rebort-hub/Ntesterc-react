# -*- coding: utf-8 -*-
# @author: ntesterc
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
from typing import Annotated
from fastapi import APIRouter, Depends, File, Path, Query, UploadFile
from fastapi.responses import JSONResponse, RedirectResponse
from redis.asyncio.client import Redis
from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, StreamResponse, SuccessResponse, UploadFileResponse
from app.ntesterc_core.ntesterc_base_params import PaginationQueryParam
from app.ntesterc_core.ntesterc_deps import AuthPermission, redis_getter
from app.ntesterc_core.ntesterc_logging import log
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute
from app.ntesterc_utils.common_util import bytes2file_response

from .schema import (
    BatchUploadOutSchema,
    FileCreateDirSchema,
    FileDeleteBatchSchema,
    FileMoveSchema,
    FileOutSchema,
    FileQueryParam,
    FileStatisticsSchema,
    FileUploadOutSchema,
    StorageConfigOutSchema,
    StorageConfigUpdateSchema,
)
from .service import FileService

FileRouter = APIRouter(route_class=OperationLogRoute, prefix="/file", tags=["文件管理"])


@FileRouter.get(
    "/detail/{id}",
    summary="获取文件详情",
    description="获取文件详情",
    response_model=ResponseSchema[FileOutSchema],
)
async def get_file_detail_controller(
    id: Annotated[int, Path(description="文件 ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_monitor:resource:query"]))],
) -> JSONResponse:
    result_dict = await FileService.get_file_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result_dict, msg="获取文件详情成功")


@FileRouter.get(
    "/list",
    summary="查询文件列表",
    description="分页查询文件列表",
    response_model=ResponseSchema[list[FileOutSchema]],
)
async def get_file_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[FileQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_monitor:resource:query"]))],
) -> JSONResponse:
    result_dict = await FileService.get_file_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询文件列表成功")
    return SuccessResponse(data=result_dict, msg="查询文件列表成功")


@FileRouter.post(
    "/upload",
    summary="上传文件",
    description="上传单个文件",
    response_model=ResponseSchema[FileUploadOutSchema],
)
async def upload_file_controller(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_monitor:resource:upload"]))],
    redis: Annotated[Redis, Depends(redis_getter)],
    file: UploadFile = File(..., description="上传的文件"),
    folder: Annotated[str, Query(description="文件夹路径")] = "",
) -> JSONResponse:
    result_dict = await FileService.upload_service(
        auth=auth, redis=redis, file=file, folder=folder
    )
    log.info(f"上传文件成功 {result_dict.get('id')}")
    return SuccessResponse(data=result_dict, msg="上传文件成功")


@FileRouter.post(
    "/upload/batch",
    summary="批量上传文件",
    description="批量上传文件",
    response_model=ResponseSchema[BatchUploadOutSchema],
)
async def batch_upload_file_controller(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_monitor:resource:upload"]))],
    redis: Annotated[Redis, Depends(redis_getter)],
    files: list[UploadFile] = File(..., description="上传的文件列表"),
    folder: Annotated[str, Query(description="文件夹路径")] = "",
) -> JSONResponse:
    result_dict = await FileService.batch_upload_service(
        auth=auth, redis=redis, files=files, folder=folder
    )
    return SuccessResponse(data=result_dict, msg="批量上传完成")


@FileRouter.delete(
    "/delete/{id}",
    summary="删除文件",
    description="删除单个文件",
    response_model=ResponseSchema[None],
)
async def delete_file_controller(
    id: Annotated[int, Path(description="文件 ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_monitor:resource:delete"]))],
    redis: Annotated[Redis, Depends(redis_getter)],
) -> JSONResponse:
    await FileService.delete_service(auth=auth, redis=redis, id=id)
    log.info(f"删除文件成功 {id}")
    return SuccessResponse(msg="删除文件成功")


@FileRouter.post(
    "/delete/batch",
    summary="批量删除文件",
    description="批量删除文件",
    response_model=ResponseSchema[None],
)
async def batch_delete_file_controller(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_monitor:resource:delete"]))],
    redis: Annotated[Redis, Depends(redis_getter)],
    data: FileDeleteBatchSchema,
) -> JSONResponse:
    await FileService.batch_delete_service(auth=auth, redis=redis, ids=data.ids)
    return SuccessResponse(msg="批量删除文件成功")


@FileRouter.get(
    "/statistics",
    summary="获取文件统计",
    description="获取文件统计信息",
    response_model=ResponseSchema[FileStatisticsSchema],
)
async def get_file_statistics_controller(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_monitor:resource:query"]))],
) -> JSONResponse:
    result_dict = await FileService.get_statistics_service(auth=auth)
    return SuccessResponse(data=result_dict, msg="获取文件统计成功")


@FileRouter.get(
    "/storage-config",
    summary="获取存储配置",
    description="获取当前存储配置摘要",
    response_model=ResponseSchema[StorageConfigOutSchema],
)
async def get_storage_config_controller(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_monitor:resource:query"]))],
    redis: Annotated[Redis, Depends(redis_getter)],
) -> JSONResponse:
    result_dict = await FileService.get_storage_config_service(redis=redis)
    return SuccessResponse(data=result_dict, msg="获取存储配置成功")


@FileRouter.get(
    "/storage-config/detail",
    summary="获取存储配置详情",
    description="获取完整存储配置（含云存储凭证字段）",
    response_model=ResponseSchema[dict],
)
async def get_storage_config_detail_controller(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_monitor:resource:config"]))],
    redis: Annotated[Redis, Depends(redis_getter)],
) -> JSONResponse:
    result_dict = await FileService.get_storage_config_detail_service(redis=redis)
    return SuccessResponse(data=result_dict, msg="获取存储配置详情成功")


@FileRouter.put(
    "/storage-config",
    summary="更新存储配置",
    description="更新存储类型及云存储相关配置",
    response_model=ResponseSchema[dict],
)
async def update_storage_config_controller(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_monitor:resource:config"]))],
    redis: Annotated[Redis, Depends(redis_getter)],
    data: StorageConfigUpdateSchema,
) -> JSONResponse:
    result_dict = await FileService.update_storage_config_service(
        auth=auth, redis=redis, data=data
    )
    return SuccessResponse(data=result_dict, msg="更新存储配置成功")


@FileRouter.get(
    "/download/{id}",
    summary="下载文件",
    description="下载指定文件",
)
async def download_file_controller(
    id: Annotated[int, Path(description="文件 ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_monitor:resource:download"]))],
    redis: Annotated[Redis, Depends(redis_getter)],
):
    result = await FileService.download_file_service(auth=auth, redis=redis, id=id)
    if result["mode"] == "file":
        log.info(f"下载文件成功 {id}")
        return UploadFileResponse(
            file_path=result["path"],
            filename=result["filename"],
            media_type="application/octet-stream",
        )
    log.info(f"重定向下载文件 {id}")
    return RedirectResponse(url=result["url"])


@FileRouter.post(
    "/export",
    summary="导出文件列表",
    description="导出文件列表为 Excel",
    response_model=ResponseSchema[None],
)
async def export_file_list_controller(
    search: Annotated[FileQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_monitor:resource:export"]))],
) -> StreamResponse:
    result_dict_list = await FileService.get_file_list_service(auth=auth, search=search)
    export_result = await FileService.export_file_service(file_list=result_dict_list)
    log.info("导出文件列表成功")
    return StreamResponse(
        data=bytes2file_response(export_result),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=file_list.xlsx"},
    )


@FileRouter.post(
    "/create-dir",
    summary="创建文件夹",
    description="在本地存储中创建文件夹",
    response_model=ResponseSchema[None],
)
async def create_directory_controller(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_monitor:resource:create_dir"]))],
    redis: Annotated[Redis, Depends(redis_getter)],
    data: FileCreateDirSchema,
) -> JSONResponse:
    await FileService.create_directory_service(redis=redis, data=data)
    log.info(f"创建文件夹成功: {data.parent_path}/{data.dir_name}")
    return SuccessResponse(msg="创建文件夹成功")


@FileRouter.post(
    "/move",
    summary="移动文件",
    description="移动本地存储中的文件",
    response_model=ResponseSchema[None],
)
async def move_file_controller(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_monitor:resource:move"]))],
    redis: Annotated[Redis, Depends(redis_getter)],
    data: FileMoveSchema,
) -> JSONResponse:
    await FileService.move_file_service(auth=auth, redis=redis, data=data)
    log.info(f"移动文件成功: {data.id} -> {data.target_folder}")
    return SuccessResponse(msg="移动文件成功")
