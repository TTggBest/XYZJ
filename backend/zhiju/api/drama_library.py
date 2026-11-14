from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from zhiju.auth_context import get_tenant_db
from zhiju.schemas.drama_library import (
    DramaLibraryBulkRequest,
    DramaLibraryBulkResult,
    DramaLibraryCsvRequest,
    DramaLibraryDetail,
    DramaLibraryPage,
    DramaLibraryUpdate,
    DramaLanguageCoverage,
    DramaLanguageCoverageUpdate,
)
from zhiju.services.channel import NotFoundError
from zhiju.services.drama_library import (
    bulk_upsert_dramas,
    delete_drama_language,
    get_drama_library_detail,
    list_drama_library,
    parse_drama_csv,
    upsert_drama_language,
    update_drama_library_item,
)
from zhiju.services.identity import ConflictError

from zhiju.schemas.drama_packages import DramaPackageHistory,DramaPackageDetail
from zhiju.services import drama_packages
from zhiju.schemas.operations import DramaKind

router = APIRouter(prefix="/v3", tags=["drama-library"])


def _raise(exc: Exception) -> HTTPException:
    return HTTPException(status_code=404 if isinstance(exc, NotFoundError) else 409, detail=str(exc))


@router.get("/dramas/library", response_model=DramaLibraryPage)
def get_library(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=10, le=150),
    sort_by: Literal["drama_number", "comprehensive_score"] = "drama_number",
    sort_order: Literal["asc", "desc"] = "asc",
    search: str | None = None,
    drama_status: str | None = Query(default=None, alias="status"),
    batch_name: str | None = None,
    expires_from: datetime | None = None,
    expires_to: datetime | None = None,
    drama_kind: DramaKind | None = None,
    session: Session = Depends(get_tenant_db),
) -> DramaLibraryPage:
    return list_drama_library(
        session,
        page=page,
        page_size=page_size,
        sort_by=sort_by,
        sort_order=sort_order,
        search=search,
        status=drama_status,
        batch_name=batch_name,
        expires_from=expires_from,
        expires_to=expires_to,
        drama_kind=drama_kind,
    )


@router.get("/dramas/{drama_id}", response_model=DramaLibraryDetail)
def get_library_item(drama_id: str, session: Session = Depends(get_tenant_db)) -> DramaLibraryDetail:
    try:
        return get_drama_library_detail(session, drama_id)
    except NotFoundError as exc:
        raise _raise(exc) from exc


@router.patch("/dramas/{drama_id}", response_model=DramaLibraryDetail)
def patch_library_item(
    drama_id: str,
    payload: DramaLibraryUpdate,
    session: Session = Depends(get_tenant_db),
) -> DramaLibraryDetail:
    try:
        return update_drama_library_item(session, drama_id, payload)
    except (NotFoundError, ConflictError) as exc:
        raise _raise(exc) from exc


@router.put(
    "/dramas/{drama_id}/languages/{language_id}",
    response_model=DramaLanguageCoverage,
)
def put_drama_language(
    drama_id: str,
    language_id: str,
    payload: DramaLanguageCoverageUpdate,
    session: Session = Depends(get_tenant_db),
) -> DramaLanguageCoverage:
    try:
        return upsert_drama_language(session, drama_id, language_id, payload)
    except NotFoundError as exc:
        raise _raise(exc) from exc


@router.delete(
    "/dramas/{drama_id}/languages/{language_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def remove_drama_language(
    drama_id: str,
    language_id: str,
    session: Session = Depends(get_tenant_db),
) -> None:
    try:
        delete_drama_language(session, drama_id, language_id)
    except (NotFoundError, ConflictError) as exc:
        raise _raise(exc) from exc


@router.post("/dramas/bulk", response_model=DramaLibraryBulkResult, status_code=status.HTTP_201_CREATED)
def post_library_bulk(
    payload: DramaLibraryBulkRequest,
    session: Session = Depends(get_tenant_db),
) -> DramaLibraryBulkResult:
    try:
        return bulk_upsert_dramas(session, payload)
    except ConflictError as exc:
        raise _raise(exc) from exc


@router.post("/dramas/bulk-csv", response_model=DramaLibraryBulkResult, status_code=status.HTTP_201_CREATED)
def post_library_bulk_csv(
    payload: DramaLibraryCsvRequest,
    session: Session = Depends(get_tenant_db),
) -> DramaLibraryBulkResult:
    try:
        return bulk_upsert_dramas(session, parse_drama_csv(payload.content),default_drama_kind=payload.drama_kind)
    except ConflictError as exc:
        raise _raise(exc) from exc


@router.get('/dramas/{drama_id}/packages',response_model=DramaPackageHistory)
def package_history(drama_id: str, session: Session = Depends(get_tenant_db)):
    try:
        return drama_packages.list_for_drama(session, drama_id)
    except (NotFoundError, ConflictError) as exc:
        raise _raise(exc) from exc


@router.get('/dramas/{drama_id}/packages/{package_id}',response_model=DramaPackageDetail)
def package_detail(drama_id: str, package_id: str, session: Session = Depends(get_tenant_db)):
    try:
        return drama_packages.detail(session, drama_id, package_id)
    except (NotFoundError, ConflictError) as exc:
        raise _raise(exc) from exc
