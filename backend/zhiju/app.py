import asyncio
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from zhiju import __version__
from zhiju.api.auth import _cookie_options, router as auth_router
from zhiju.api.platform_admin import router as platform_admin_router, tenant_router as tenant_users_router
from zhiju.api.xiaowu_sync import router as xiaowu_sync_router
from zhiju.api.health import router as health_router
from zhiju.api.settings import router as settings_router
from zhiju.api.history import router as history_router
from zhiju.api.identity import router as identity_router
from zhiju.api.integration import router as integration_router
from zhiju.api.channel import router as channel_router
from zhiju.api.channel_analysis import router as channel_analysis_router
from zhiju.api.operations import router as operations_router
from zhiju.api.drama_library import router as drama_library_router
from zhiju.api.drama_progress import router as drama_progress_router
from zhiju.api.production import router as production_router
from zhiju.api.v14 import router as v14_router
from zhiju.api.youtube import router as youtube_router
from zhiju.api.skill import router as skill_router
from zhiju.api.demo import router as demo_router
from zhiju.api.realtime import router as realtime_router
from zhiju.api.release_comments import router as release_comments_router
from zhiju.config import get_settings
from zhiju.services.release_comments import release_comment_loop
from zhiju.api.feishu_sync import router as feishu_sync_router
from zhiju.api.image_processing import router as image_processing_router
from zhiju.api.youtube_oauth import router as youtube_oauth_router
from zhiju.realtime import build_change_event, publish_change_event
from zhiju.tenant_scope import TENANT_ROUTES
from zhiju.services.youtube_oauth import YouTubeAuthorizationRequired


@asynccontextmanager
async def lifespan(app):
    task = asyncio.create_task(release_comment_loop()) if get_settings().deployment == "cloud" else None
    try:
        yield
    finally:
        if task:
            task.cancel()
            await asyncio.gather(task, return_exceptions=True)


def create_app() -> FastAPI:
    frontend_root = Path(__file__).resolve().parents[2]
    app = FastAPI(title="筱宇智矩 API", version=__version__, lifespan=lifespan)

    @app.exception_handler(YouTubeAuthorizationRequired)
    async def handle_youtube_authorization_error(request, exc):
        return JSONResponse(status_code=409, content={"detail": {
            "code": "youtube_reauthorization_required",
            "channel_id": request.path_params.get("channel_id"),
            "message": str(exc),
        }})

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(request, exc):
        if request.url.path == "/api/v3/auth/login":
            return JSONResponse(status_code=422, content={"detail": "登录信息格式不正确"})
        if request.url.path.startswith(("/api/v3/platform/", "/api/v3/tenant/users")):
            return JSONResponse(status_code=422, content={"detail": "账号管理信息格式不正确"})
        return await request_validation_exception_handler(request, exc)

    app.include_router(auth_router, prefix="/api")
    app.include_router(platform_admin_router, prefix="/api")
    app.include_router(tenant_users_router, prefix="/api")
    app.include_router(health_router, prefix="/api")
    app.include_router(settings_router, prefix="/api")
    app.include_router(history_router, prefix="/api")
    app.include_router(identity_router, prefix="/api")
    app.include_router(integration_router, prefix="/api")
    app.include_router(image_processing_router, prefix="/api")
    app.include_router(youtube_oauth_router, prefix="/api")
    app.include_router(channel_router, prefix="/api")
    app.include_router(channel_analysis_router, prefix="/api")
    from zhiju.api.schedule_planning import router as schedule_planning_router
    app.include_router(schedule_planning_router, prefix="/api")
    app.include_router(drama_progress_router, prefix="/api")
    app.include_router(operations_router, prefix="/api")
    app.include_router(release_comments_router, prefix="/api")
    app.include_router(drama_library_router, prefix="/api")
    app.include_router(production_router, prefix="/api")
    app.include_router(v14_router, prefix="/api")
    from zhiju.api.skill_catalog import router as skill_catalog_router
    app.include_router(skill_catalog_router, prefix="/api")
    from zhiju.api.workflow_versions import router as workflow_versions_router
    app.include_router(workflow_versions_router, prefix="/api")
    app.include_router(youtube_router, prefix="/api")
    app.include_router(skill_router, prefix="/api")
    app.include_router(demo_router, prefix="/api")
    app.include_router(realtime_router, prefix="/api")
    app.include_router(feishu_sync_router, prefix="/api")
    app.include_router(xiaowu_sync_router, prefix="/api")
    app.mount("/assets", StaticFiles(directory=frontend_root / "assets"), name="assets")

    @app.middleware("http")
    async def publish_successful_changes(request, call_next):
        response = await call_next(request)
        route = request.scope.get("route")
        route_path = getattr(route, "path", request.url.path)
        principal = getattr(request.state, "principal", None)
        tenant_id = getattr(principal, "tenant_id", None)
        is_business_write = (
            request.method in {"POST", "PUT", "PATCH", "DELETE"}
            and (request.method, route_path) in TENANT_ROUTES
            and not request.url.path.startswith(("/api/v3/auth/", "/api/v3/platform/", "/api/v3/tenant/users"))
            and response.status_code < 400
            and tenant_id is not None
        )
        if is_business_write:
            await publish_change_event(tenant_id=tenant_id, event=build_change_event(request))
        return response

    @app.middleware("http")
    async def revalidate_frontend_files(request, call_next):
        response = await call_next(request)
        expiry = getattr(request.state, "renewed_session_expiry", None)
        if expiry is not None and response.status_code != 401:
            response.set_cookie(value=request.cookies["zhiju_session"], expires=expiry,
                                **_cookie_options(request, get_settings()))
        if request.url.path in {"/", "/assets/app.js", "/assets/styles.css"}:
            response.headers["Cache-Control"] = "no-cache"
        return response

    @app.get("/", include_in_schema=False)
    def root() -> FileResponse:
        return FileResponse(frontend_root / "index.html")

    @app.get("/privacy", include_in_schema=False)
    def privacy_policy() -> FileResponse:
        return FileResponse(frontend_root / "privacy.html")

    @app.get("/terms", include_in_schema=False)
    def terms_of_service() -> FileResponse:
        return FileResponse(frontend_root / "terms.html")

    return app


app = create_app()
