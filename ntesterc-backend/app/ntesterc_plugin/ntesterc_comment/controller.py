# @author: ntesterc

from typing import Annotated
from fastapi import APIRouter, Body, Depends, File, Path, Query, Request, UploadFile
from fastapi.responses import JSONResponse
from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_logging import log
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import (
    CommentCreateSchema,
    CommentOutSchema,
    CommentTreeOutSchema,
    CommentUpdateSchema,
    CommentUploadOutSchema,
)
from .service import CommentService

CommentRouter = APIRouter(route_class=OperationLogRoute, prefix="", tags=["平台评论"])


@CommentRouter.get(
    "/tree",
    summary="按业务实体获取评论树",
    response_model=ResponseSchema[CommentTreeOutSchema],
)
async def get_comment_tree_controller(
    entity_type: Annotated[str, Query(description="业务实体类型，如 defect")],
    entity_id: Annotated[int, Query(description="业务实体ID", ge=1)],
    auth: Annotated[AuthSchema, Depends(AuthPermission(check_data_scope=False))],
) -> JSONResponse:
    result = await CommentService.get_tree_service(
        auth=auth, entity_type=entity_type, entity_id=entity_id
    )
    log.info(f"查询评论树成功 entity={entity_type}:{entity_id}")
    return SuccessResponse(data=result, msg="查询评论成功")


@CommentRouter.get(
    "/detail/{id}",
    summary="评论详情",
    response_model=ResponseSchema[CommentOutSchema],
)
async def get_comment_detail_controller(
    id: Annotated[int, Path(description="评论ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(check_data_scope=False))],
) -> JSONResponse:
    result = await CommentService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取评论详情成功")


@CommentRouter.post(
    "/create",
    summary="发表评论或回复",
    response_model=ResponseSchema[CommentOutSchema],
)
async def create_comment_controller(
    data: CommentCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(check_data_scope=False))],
) -> JSONResponse:
    result = await CommentService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="发表评论成功")


@CommentRouter.put(
    "/update/{id}",
    summary="编辑评论",
    response_model=ResponseSchema[CommentOutSchema],
)
async def update_comment_controller(
    id: Annotated[int, Path(description="评论ID")],
    data: CommentUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(check_data_scope=False))],
) -> JSONResponse:
    result = await CommentService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新评论成功")


@CommentRouter.delete(
    "/delete",
    summary="删除评论（级联子回复）",
    response_model=ResponseSchema[None],
)
async def delete_comment_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(check_data_scope=False))],
) -> JSONResponse:
    await CommentService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除评论成功")


@CommentRouter.post(
    "/upload",
    summary="上传评论附件",
    response_model=ResponseSchema[CommentUploadOutSchema],
)
async def upload_comment_attachment_controller(
    request: Request,
    auth: Annotated[AuthSchema, Depends(AuthPermission(check_data_scope=False))],
    file: UploadFile = File(...),
) -> JSONResponse:
    result = await CommentService.upload_service(
        auth=auth, base_url=str(request.base_url), file=file
    )
    return SuccessResponse(data=result, msg="附件上传成功")
