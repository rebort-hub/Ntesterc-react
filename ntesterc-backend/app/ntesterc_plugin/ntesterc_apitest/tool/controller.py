# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import (
    ApiAutoToolHttpPreviewSchema,
    ApiAutoToolImportCurlSchema,
    ApiAutoToolImportDubboLogSchema,
    ApiAutoToolImportGenericSchema,
    ApiAutoToolImportHarSchema,
    ApiAutoToolImportHttpLogSchema,
    ApiAutoToolImportOpenApiSchema,
    ApiAutoToolImportPostmanSchema,
    ApiAutoToolImportSwaggerUrlSchema,
    ApiAutoToolJsonPathSchema,
    ApiAutoToolProtocolPreviewSchema,
)
from .service import ApiAutoToolService

ApiAutoToolRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/tool",
    tags=["调试工具"],
)


@ApiAutoToolRouter.get(
    "/ping",
    summary="连通性检查",
    response_model=ResponseSchema[dict],
)
async def api_auto_tool_ping_controller(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:tool:query"]))],
) -> JSONResponse:
    result = await ApiAutoToolService.ping_service()
    return SuccessResponse(data=result, msg="连通性检查成功")


@ApiAutoToolRouter.get(
    "/builtins",
    summary="内置函数列表",
    response_model=ResponseSchema[list[dict]],
)
async def api_auto_tool_builtins_controller(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:tool:query"]))],
) -> JSONResponse:
    result = await ApiAutoToolService.get_builtins_service()
    return SuccessResponse(data=result, msg="获取内置函数列表成功")


@ApiAutoToolRouter.post(
    "/json-path",
    summary="JSONPath 试算",
    response_model=ResponseSchema[dict],
)
async def api_auto_tool_json_path_controller(
    data: ApiAutoToolJsonPathSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:tool:query"]))],
) -> JSONResponse:
    result = await ApiAutoToolService.json_path_service(data=data)
    return SuccessResponse(data=result, msg="JSONPath 试算成功")


@ApiAutoToolRouter.post(
    "/http-preview",
    summary="HTTP 预览请求",
    response_model=ResponseSchema[dict],
)
async def api_auto_tool_http_preview_controller(
    data: ApiAutoToolHttpPreviewSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:tool:query"]))],
) -> JSONResponse:
    result = await ApiAutoToolService.http_preview_service(data=data)
    return SuccessResponse(data=result, msg="HTTP 预览成功")


@ApiAutoToolRouter.post(
    "/protocol-preview",
    summary="多协议预览请求",
    response_model=ResponseSchema[dict],
)
async def api_auto_tool_protocol_preview_controller(
    data: ApiAutoToolProtocolPreviewSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:tool:query"]))],
) -> JSONResponse:
    result = await ApiAutoToolService.protocol_preview_service(data=data)
    return SuccessResponse(data=result, msg="协议预览成功")


@ApiAutoToolRouter.post(
    "/import/openapi",
    summary="OpenAPI 导入",
    response_model=ResponseSchema[dict],
)
async def api_auto_tool_import_openapi_controller(
    data: ApiAutoToolImportOpenApiSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:tool:import"]))],
) -> JSONResponse:
    result = await ApiAutoToolService.import_openapi_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="OpenAPI 导入成功")


@ApiAutoToolRouter.post(
    "/import/postman",
    summary="Postman 导入",
    response_model=ResponseSchema[dict],
)
async def api_auto_tool_import_postman_controller(
    data: ApiAutoToolImportPostmanSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:tool:import"]))],
) -> JSONResponse:
    result = await ApiAutoToolService.import_postman_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="Postman 导入成功")


@ApiAutoToolRouter.post(
    "/import/swagger-url",
    summary="Swagger URL 导入",
    response_model=ResponseSchema[dict],
)
async def api_auto_tool_import_swagger_url_controller(
    data: ApiAutoToolImportSwaggerUrlSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:tool:import"]))],
) -> JSONResponse:
    result = await ApiAutoToolService.import_swagger_url_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="Swagger URL 导入成功")


@ApiAutoToolRouter.post(
    "/import/generic",
    summary="通用 JSON 导入",
    response_model=ResponseSchema[dict],
)
async def api_auto_tool_import_generic_controller(
    data: ApiAutoToolImportGenericSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:tool:import"]))],
) -> JSONResponse:
    result = await ApiAutoToolService.import_generic_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="通用导入成功")


@ApiAutoToolRouter.post(
    "/import/curl",
    summary="Curl 命令导入",
    response_model=ResponseSchema[dict],
)
async def api_auto_tool_import_curl_controller(
    data: ApiAutoToolImportCurlSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:tool:import"]))],
) -> JSONResponse:
    result = await ApiAutoToolService.import_curl_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="Curl 导入成功")


@ApiAutoToolRouter.post(
    "/import/har",
    summary="HAR 导入",
    response_model=ResponseSchema[dict],
)
async def api_auto_tool_import_har_controller(
    data: ApiAutoToolImportHarSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:tool:import"]))],
) -> JSONResponse:
    result = await ApiAutoToolService.import_har_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="HAR 导入成功")


@ApiAutoToolRouter.post(
    "/import/http-log",
    summary="HTTP 日志导入",
    response_model=ResponseSchema[dict],
)
async def api_auto_tool_import_http_log_controller(
    data: ApiAutoToolImportHttpLogSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:tool:import"]))],
) -> JSONResponse:
    result = await ApiAutoToolService.import_http_log_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="HTTP 日志导入成功")


@ApiAutoToolRouter.post(
    "/import/dubbo-log",
    summary="Dubbo 日志导入",
    response_model=ResponseSchema[dict],
)
async def api_auto_tool_import_dubbo_log_controller(
    data: ApiAutoToolImportDubboLogSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:tool:import"]))],
) -> JSONResponse:
    result = await ApiAutoToolService.import_dubbo_log_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="Dubbo 日志导入成功")
