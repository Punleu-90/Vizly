from fastapi import APIRouter, Depends, HTTPException, status
from app.models.documents import UserDocument
from app.models.schemas import UserProfileUpdate, UserPasswordUpdate, UserProfileResponse
from app.core.security import get_current_user, verify_password, get_password_hash

router = APIRouter()

@router.get("/me", response_model=UserProfileResponse)
async def get_my_profile(current_user: UserDocument = Depends(get_current_user)):
    """Fetch the current user's full profile data"""
    return current_user

@router.patch("/me", response_model=UserProfileResponse)
async def update_my_profile(
    update_data: UserProfileUpdate, 
    current_user: UserDocument = Depends(get_current_user)
):
    """Update profile and preferences"""
    update_dict = update_data.model_dump(exclude_unset=True)
    
    for key, value in update_dict.items():
        setattr(current_user, key, value)
        
    await current_user.save()
    return current_user

@router.post("/me/password")
async def change_password(
    passwords: UserPasswordUpdate, 
    current_user: UserDocument = Depends(get_current_user)
):
    """Securely update the user's password"""
    
    if not verify_password(passwords.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect current password"
        )
        
    if passwords.current_password == passwords.new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password cannot be the same as the old password"
        )
        
    current_user.hashed_password = get_password_hash(passwords.new_password)
    await current_user.save()
    
    return {"message": "Password updated successfully"}