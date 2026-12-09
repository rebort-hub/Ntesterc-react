# -*- coding: utf-8 -*-
# @author: ntesterc
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
from collections.abc import Sequence
from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_base_crud import CRUDBase
from .model import SystemFileModel


class FileCRUD(CRUDBase[SystemFileModel, None, None]):
    """文件数据层"""

    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=SystemFileModel, auth=auth)

    async def get_by_id_crud(self, id: int, preload: list | None = None) -> SystemFileModel | None:
        return await self.get(id=id, preload=preload)

    async def get_list_crud(
        self,
        search: dict | None = None,
        order_by: list[dict] | None = None,
        preload: list | None = None,
    ) -> Sequence[SystemFileModel]:
        return await self.list(search=search, order_by=order_by, preload=preload)

    async def create_record_crud(self, data: dict) -> SystemFileModel | None:
        return await self.create(data=data)

    async def update_record_crud(self, id: int, data: dict) -> SystemFileModel | None:
        return await self.update(id=id, data=data)

    async def delete_crud(self, ids: list[int]) -> None:
        return await self.delete(ids=ids)
