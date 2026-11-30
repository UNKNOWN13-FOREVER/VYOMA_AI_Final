from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.database import get_db
from app.models.user import User, UserPreference
from app.schemas.auth import UserOut, UserPreferenceOut
from app.schemas.user import UserPreferenceUpdate, UserProfileUpdate

router = APIRouter(prefix="/api/users", tags=["Users"])


@router.get("/profile", response_model=UserOut)
async def get_profile(current_user: User = Depends(get_current_user)) -> UserOut:
    return UserOut.model_validate(current_user)


@router.patch("/profile", response_model=UserOut)
async def update_profile(
    payload: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserOut:
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()
    if payload.avatar_color is not None:
        current_user.avatar_color = payload.avatar_color
    await db.commit()
    await db.refresh(current_user)
    return UserOut.model_validate(current_user)


@router.get("/preferences", response_model=UserPreferenceOut)
async def get_preferences(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserPreferenceOut:
    prefs = (
        await db.execute(
            select(UserPreference).where(UserPreference.user_id == current_user.id)
        )
    ).scalar_one_or_none()
    if not prefs:
        prefs = UserPreference(
            user_id=current_user.id,
            preferred_model=get_settings().OPENROUTER_DEFAULT_MODEL,
        )
        db.add(prefs)
        await db.commit()
        await db.refresh(prefs)
    return UserPreferenceOut.model_validate(prefs)


@router.patch("/preferences", response_model=UserPreferenceOut)
async def update_preferences(
    payload: UserPreferenceUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserPreferenceOut:
    prefs = (
        await db.execute(
            select(UserPreference).where(UserPreference.user_id == current_user.id)
        )
    ).scalar_one_or_none()
    if not prefs:
        prefs = UserPreference(
            user_id=current_user.id,
            preferred_model=get_settings().OPENROUTER_DEFAULT_MODEL,
        )
        db.add(prefs)

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(prefs, field, value)

    await db.commit()
    await db.refresh(prefs)
    return UserPreferenceOut.model_validate(prefs)
