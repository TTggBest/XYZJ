from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Response, UploadFile, File, Form
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from zhiju.auth_context import Principal, get_current_principal, get_tenant_db
from zhiju.models import WorkOrder
from zhiju.models.v14 import V14Run
from zhiju.schemas.v14 import (V14SettingsWrite, ClaimRequest, AttemptStart, AttemptInput, AttemptSubmission, ClaimIdentity, ResumeRequest, WorkflowRecoveryRequest)
from zhiju.services import v14_runs as service
from zhiju.services.identity import ConflictError
from zhiju.services.channel import NotFoundError
from zhiju.tenant_repository import require_tenant_entity
from zhiju.api.auth import require_same_origin
from zhiju.services.v14_sessions import authorize_executor
from zhiju.permissions import require_platform_permission

router = APIRouter(prefix="/v3", tags=["v14"])


class CommunityRequirement(BaseModel):
    community_count: int = Field(ge=0, le=20)


class BatchCommunityRequirement(CommunityRequirement):
    schedule_ids: list[str] = Field(min_length=1)


class ProductionVersion(BaseModel):
    workflow_version_id: str | None = None


@router.post("/v14/executor-session", dependencies=[Depends(require_same_origin)])
def executor_session(response: Response, s: Session = Depends(get_tenant_db), p=Depends(get_current_principal)):
    operator(p)
    result = call(authorize_executor, s, p)
    response.headers["Cache-Control"] = "no-store"
    return result


def operator(principal: Principal = Depends(get_current_principal)):
    if principal.platform_role != "super_admin" and principal.membership_role not in {"owner", "admin"}:
        raise HTTPException(403, "需要当前公司管理权限")
    return principal


@router.patch("/tasks/{entity_id}/community")
def task_community(entity_id: str, body: CommunityRequirement, s: Session = Depends(get_tenant_db), p=Depends(operator)):
    from zhiju.services.community_requirements import update_community
    return call(update_community, s, "tasks", entity_id, body.community_count)


@router.patch("/schedules/community-batch")
def schedule_community_batch(body: BatchCommunityRequirement, s: Session = Depends(get_tenant_db), p=Depends(operator)):
    from zhiju.services.community_requirements import update_schedule_community_batch
    return call(update_schedule_community_batch, s, body.schedule_ids, body.community_count)


@router.patch("/schedules/{entity_id}/community")
def schedule_community(entity_id: str, body: CommunityRequirement, s: Session = Depends(get_tenant_db), p=Depends(operator)):
    from zhiju.services.community_requirements import update_community
    return call(update_community, s, "schedules", entity_id, body.community_count)


def bound_host(session, principal, host_id):
    setting = service.get_settings(session)
    if principal.tenant_id != session.info["tenant_id"] or not principal.device_id or principal.device_id != host_id or not setting or setting.payload["host_id"] != host_id:
        raise HTTPException(403, "当前会话设备与公司绑定执行主机不一致")


def call(fn, *args, **kwargs):
    try:
        return fn(*args, **kwargs)
    except ConflictError as exc:
        raise HTTPException(409, str(exc)) from exc
    except NotFoundError as exc:
        raise HTTPException(404, str(exc)) from exc


@router.get("/v14/settings")
def read_settings(s: Session = Depends(get_tenant_db), p=Depends(operator)):
    row = service.get_settings(s)
    return row.payload if row else None


@router.put("/v14/settings")
def put_settings(body: V14SettingsWrite, s: Session = Depends(get_tenant_db), p=Depends(operator)):
    return service.save_settings(s, body.model_dump(exclude_unset=True)).payload


@router.post("/work-orders/{work_order_id}/v14-runs")
def create(work_order_id: str, body: ProductionVersion | None = None, s: Session = Depends(get_tenant_db), p=Depends(operator)):
    return service.run_read(s, call(service.create_run, s, work_order_id, workflow_version_id=body.workflow_version_id if body else None))


@router.post("/tasks/{task_id}/start-v14")
def start_task(task_id: str, body: ProductionVersion | None = None, s: Session = Depends(get_tenant_db), p=Depends(operator)):
    return service.run_read(s, call(service.start_task, s, task_id, workflow_version_id=body.workflow_version_id if body else None))


@router.get("/work-orders/{work_order_id}/v14-runs/current")
def current(work_order_id: str, s: Session = Depends(get_tenant_db), p=Depends(operator)):
    require_tenant_entity(s, WorkOrder, work_order_id)
    run = s.scalar(select(V14Run).where(V14Run.work_order_id == work_order_id))
    return service.run_read(s, run) if run else None


def require_shared_queue_protocol(protocol):
    if protocol<5:
        raise HTTPException(status_code=409,detail='本机执行器需要更新：请安装支持全局10个名额的版本后重新唤起；任务仍在排队')


@router.post("/v14/claims")
def claim(body: ClaimRequest, s: Session = Depends(get_tenant_db), p=Depends(operator)):
    bound_host(s, p, body.host_id)
    require_shared_queue_protocol(body.executor_protocol)
    result = call(service.claim_run, s, body.host_id, executor_protocol=body.executor_protocol, claim_id=body.claim_id)
    return result if result else Response(status_code=204)


@router.post('/executor/claims')
def executor_claim(body:ClaimRequest,s:Session=Depends(get_tenant_db),p=Depends(operator)):
    bound_host(s,p,body.host_id)
    require_shared_queue_protocol(body.executor_protocol)
    from zhiju.services.executor_queue import claim_next
    result=call(claim_next,s,body.host_id,body.claim_id,body.executor_protocol)
    return result if result else Response(status_code=204)


@router.post('/executor/releases')
def executor_release(body:ClaimIdentity,s:Session=Depends(get_tenant_db),p=Depends(operator)):
    from zhiju.services.executor_queue import release
    return release(s,p.device_id,body.claim_id)


@router.get('/executor/queue')
def executor_queue(s:Session=Depends(get_tenant_db)):
    from zhiju.services.executor_queue import counts
    return counts(s)


def execution_run(s, p, run_id):
    run = service.get_run(s, run_id)
    bound_host(s, p, run.host_id)
    return run


@router.post("/v14/runs/{run_id}/attempts")
def begin(run_id: str, body: AttemptStart, s: Session = Depends(get_tenant_db), p=Depends(operator)):
    execution_run(s, p, run_id)
    attempt = call(service.begin_attempt, s, run_id, body.claim_id, body.node_type,
                   reuse_running=body.executor_protocol >= 4)
    result = {"attempt_id": attempt.id}
    if body.executor_protocol < 4 and body.node_type in {'cover_scene', 'community_scene'}:
        current = service.envelope(s, service.get_run(s, run_id))
        result['planning_context'] = {key: current[key] for key in ('creative_history', 'planning_history_ids')}
    return result


@router.post('/v14/runs/{run_id}/attempts/{attempt_id}/input')
def attempt_input(run_id: str, attempt_id: str, body: AttemptInput,
                  s: Session = Depends(get_tenant_db), p=Depends(operator)):
    run = execution_run(s, p, run_id)
    return call(service.attempt_input, s, run, attempt_id, body.claim_id, body.external_evidence)


@router.put("/v14/runs/{run_id}/attempts/{attempt_id}")
def submit(run_id: str, attempt_id: str, body: AttemptSubmission, s: Session = Depends(get_tenant_db), p=Depends(operator)):
    execution_run(s, p, run_id)
    return call(service.submit_attempt, s, run_id, attempt_id, body)


@router.post("/v14/runs/{run_id}/heartbeat")
def heartbeat(run_id: str, body: ClaimIdentity, s: Session = Depends(get_tenant_db), p=Depends(operator)):
    run = execution_run(s, p, run_id)
    call(service.check_claim, run, body.claim_id)
    run.heartbeat_at = datetime.now(timezone.utc)
    s.commit()
    return service.run_read(s, run)


@router.post("/v14/runs/{run_id}/cancel")
def cancel(run_id: str, s: Session = Depends(get_tenant_db), p=Depends(operator)):
    return call(service.cancel_run, s, run_id)


@router.post("/v14/runs/{run_id}/resume")
def resume(run_id: str, body: ResumeRequest, s: Session = Depends(get_tenant_db), p=Depends(operator)):
    return call(service.resume_run, s, run_id, body.stopped_confirmed, retry_content=body.retry_content)


@router.post("/v14/runs/{run_id}/workflow-recovery", dependencies=[Depends(require_platform_permission)])
def workflow_recovery(run_id: str, body: WorkflowRecoveryRequest,
                      s: Session = Depends(get_tenant_db), p=Depends(operator)):
    return call(service.correct_workflow, s, run_id, body.workflow_version_id,
                body.stopped_confirmed, body.reason)


@router.post("/v14/runs/{run_id}/workflow-upgrade", dependencies=[Depends(require_platform_permission)])
def workflow_upgrade(run_id: str, body: WorkflowRecoveryRequest,
                     s: Session = Depends(get_tenant_db), p=Depends(operator)):
    return call(service.upgrade_workflow, s, run_id, body.workflow_version_id,
                body.stopped_confirmed, body.reason)


class ConnectionCheck(BaseModel):
    claim_id: str
    local_state: Literal['active','stopped','unknown']


@router.post('/v14/runs/{run_id}/connection-check')
def connection_check(run_id:str,body:ConnectionCheck,s:Session=Depends(get_tenant_db),p=Depends(operator)):
    execution_run(s,p,run_id)
    return call(service.check_connection,s,run_id,body.claim_id,body.local_state)
