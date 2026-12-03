# -*- coding: utf-8 -*-
# @author: ntesterc
#
# 注意：勿在此包 __init__ 中 import registry / drivers。
# discover 加载 controller 时，service 会 from ..engine.constants 等子模块；
# 若此处 eagerly import registry，会导致 device/monkey/execution 等路由注册失败，仅 case/project 可用。
