# -*- coding: utf-8 -*-
# @author: ntesterc
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator
from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class ParamsCreateSchema(BaseModel):
    """配置创建模型"""

    config_name: str = Field(..., max_length=64, description="参数名称")
    config_key: str = Field(..., max_length=500, description="参数键名")
    config_value: str | None = Field(default=None, description="参数键值")
    config_type: bool = Field(default=False, description="系统内置(True:是 False:否)")
    status: str = Field(default="0", description="状态(True:正常 False:停用)")
    description: str | None = Field(default=None, max_length=500, description="描述")

    @field_validator("config_key")
    @classmethod
    def _validate_config_key(cls, v: str) -> str:
        v = v.strip().lower()
        import re

        if not re.match(r"^[a-z][a-z0-9_.-]*$", v):
            raise ValueError("参数键名必须以小写字母开头，仅包含小写字母/数字/_.-")
        return v


class ParamsUpdateSchema(ParamsCreateSchema):
    """配置更新模型"""


class ParamsOutSchema(ParamsCreateSchema, BaseSchema):
    """配置响应模型"""

    model_config = ConfigDict(from_attributes=True)


class ParamsQueryParam:
    """配置管理查询参数"""

    def __init__(
        self,
        config_name: str | None = Query(None, description="配置名称"),
        config_key: str | None = Query(None, description="配置键名"),
        config_type: bool | None = Query(None, description="系统内置((True:是 False:否))"),
        description: str | None = Query(None, description="描述"),
        status: str | None = Query(None, description="是否启用"),
        created_time: list[DateTimeStr] | None = Query(
            None,
            description="创建时间范围",
            examples=["2025-01-01 00:00:00", "2025-12-31 23:59:59"],
        ),
        updated_time: list[DateTimeStr] | None = Query(
            None,
            description="更新时间范围",
            examples=["2025-01-01 00:00:00", "2025-12-31 23:59:59"],
        ),
    ) -> None:
        # 模糊查询字段
        # 模糊查询字段
        self.config_name = (QueueEnum.like.value, config_name)
        self.config_key = (QueueEnum.like.value, config_key)
        # 精确查询字段
        self.config_type = config_type
        if description:
            self.description = (QueueEnum.like.value, description)

        # 精确查询字段
        if status:
            self.status = (QueueEnum.eq.value, status)

        # 时间范围查询
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
        if updated_time and len(updated_time) == 2:
            self.updated_time = (QueueEnum.between.value, (updated_time[0], updated_time[1]))
