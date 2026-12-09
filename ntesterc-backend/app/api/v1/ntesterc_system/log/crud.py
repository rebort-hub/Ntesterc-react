# -*- coding: utf-8 -*-
# @author: ntesterc
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
from collections.abc import Sequence
from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_base_crud import CRUDBase
from .model import OperationLogModel
from .schema import OperationLogCreateSchema


class OperationLogCRUD(
    CRUDBase[OperationLogModel, OperationLogCreateSchema, OperationLogCreateSchema]
):
    """
    操作日志数据层。
    """

    def __init__(self, auth: AuthSchema) -> None:
        """
        初始化操作日志数据层。

        参数:
        - auth (AuthSchema): 认证信息模型（含 DB 会话等上下文）。

        返回:
        - None
        """
        self.auth = auth
        super().__init__(model=OperationLogModel, auth=auth)

    async def create_crud(self, data: OperationLogCreateSchema) -> OperationLogModel | None:
        """
        创建操作日志记录。

        参数:
        - data (OperationLogCreateSchema): 操作日志创建模型。

        返回:
        - OperationLogModel | None: 创建后的日志记录。
        """
        return await self.create(data=data)

    async def get_by_id_crud(
        self, id: int, preload: list | None = None
    ) -> OperationLogModel | None:
        """
        根据ID获取操作日志详情。

        参数:
        - id (int): 操作日志ID。
        - preload (list | None): 预加载关系，未提供时使用模型默认项

        返回:
        - OperationLogModel | None: 操作日志记录。
        """
        return await self.get(id=id, preload=preload)

    async def get_list_crud(
        self,
        search: dict | None = None,
        order_by: list | None = None,
        preload: list | None = None,
    ) -> Sequence[OperationLogModel]:
        """
        获取操作日志列表。

        参数:
        - search (dict | None): 搜索条件字典。
        - order_by (list | None): 排序字段列表。
        - preload (list | None): 预加载关系，未提供时使用模型默认项

        返回:
        - Sequence[OperationLogModel]: 操作日志列表。
        """
        return await self.list(search=search, order_by=order_by, preload=preload)
