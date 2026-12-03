# @author: ntesterc

from pydantic import BaseModel, Field


class ChartNameValueItem(BaseModel):
    name: str
    value: int = 0


class DashboardTrendKpisSchema(BaseModel):
    cases: float = 0
    reviewed: float = 0
    exec: float = 0
    pass_rate: float = Field(default=0, serialization_alias="pass")
    defects: float = 0


class DashboardKpisSchema(BaseModel):
    total_cases: int = 0
    reviewed_cases: int = 0
    exec_count: int = 0
    pass_rate: float = 0
    total_defects: int = 0
    trends: DashboardTrendKpisSchema = Field(default_factory=DashboardTrendKpisSchema)


class DashboardPassTrendSchema(BaseModel):
    dates: list[str] = Field(default_factory=list)
    rates: list[float] = Field(default_factory=list)


class DashboardProjectRowSchema(BaseModel):
    id: int
    name: str
    case_count: int = 0
    exec_count: int = 0
    pass_rate: float = 0
    defect_count: int = 0
    owner_name: str = "-"


class DashboardTodoCountsSchema(BaseModel):
    review: int = 0
    pending: int = 0
    defect: int = 0
    plan: int = 0


class DashboardActivitySchema(BaseModel):
    id: str
    user_name: str = "系统用户"
    avatar: str | None = None
    action: str
    module: str
    time: str
    time_label: str


class ProjectDashboardOverviewSchema(BaseModel):
    kpis: DashboardKpisSchema = Field(default_factory=DashboardKpisSchema)
    exec_dist: list[ChartNameValueItem] = Field(default_factory=list)
    priority_dist: list[ChartNameValueItem] = Field(default_factory=list)
    defect_dist: list[ChartNameValueItem] = Field(default_factory=list)
    pass_trend: DashboardPassTrendSchema = Field(default_factory=DashboardPassTrendSchema)
    project_rows: list[DashboardProjectRowSchema] = Field(default_factory=list)
    todos: DashboardTodoCountsSchema = Field(default_factory=DashboardTodoCountsSchema)
    activities: list[DashboardActivitySchema] = Field(default_factory=list)
