from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from zhiju.schemas.operations import DramaKind


class V14SettingsWrite(BaseModel):
    model_config = ConfigDict(extra="forbid")
    host_id: str = Field(min_length=1, max_length=36)
    account_profile: str = Field(default="current", min_length=1, max_length=120)
    default_model: str = Field(min_length=1, max_length=120)
    available_models: list[str] = Field(default_factory=list)
    rules: dict = Field(default_factory=dict)
    channel_inputs: dict[str, dict] = Field(default_factory=dict)
    workflow_version_id: str = 'builtin-v14'
    analysis_skill_version_id: str = 'builtin-xy-yt-report-v2'
    scheduling_skill_version_id: str = 'builtin-channel-scheduling-v1'
    default_schedule_drama_kind: DramaKind = 'ai_live_action'


class ClaimRequest(BaseModel):
    host_id: str
    executor_protocol: int = 1
    claim_id: str | None = Field(default=None, min_length=36, max_length=36)


class AttemptStart(BaseModel):
    claim_id: str
    node_type: Literal["search", "title", "cover_scene", "cover", "description", "community_scene", "community", "merge"]
    executor_protocol: int = 1


class AttemptInput(BaseModel):
    claim_id: str
    external_evidence: dict | None = None


class AttemptSubmission(BaseModel):
    claim_id: str
    outcome: Literal["accepted", "content_error", "system_error"]
    result: dict | None = None
    error: str | None = Field(default=None, max_length=4000)


class ResumeRequest(BaseModel):
    stopped_confirmed: bool = False
    retry_content: bool = False


class WorkflowRecoveryRequest(BaseModel):
    workflow_version_id: str
    stopped_confirmed: bool = False
    reason: str = Field(min_length=1, max_length=500)


class ClaimIdentity(BaseModel):
    claim_id: str
