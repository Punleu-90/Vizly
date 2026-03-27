from fastapi import APIRouter, HTTPException, status, Depends, Request, BackgroundTasks
from authlib.integrations.starlette_client import OAuth
from fastapi.responses import RedirectResponse
from app.models.schemas import TokenResponse, UserResponse, UserSignUp, UserLogin
from app.models.documents import UserDocument
from app.core.security import (
    create_reset_token,
    verify_password,
    get_password_hash,
    create_access_token,
    create_refresh_token,
    get_current_user,
    create_verification_token,
    verify_email_token,
    verify_reset_token
)
from app.core.config import settings
from datetime import datetime
from app.utils.helper import send_reset_email, send_verification_email

router = APIRouter()

# --- OAuth Setup ---
oauth = OAuth()

oauth.register(
    name='google',
    client_id=settings.GOOGLE_CLIENT_ID,
    client_secret=settings.GOOGLE_CLIENT_SECRET,
    server_metadata_url='https://accounts.google.com/.well-known/openid-configuration',
    client_kwargs={'scope': 'openid email profile'}
)

oauth.register(
    name='microsoft',
    client_id=settings.MS_CLIENT_ID,
    client_secret=settings.MS_CLIENT_SECRET,
    server_metadata_url=f'https://login.microsoftonline.com/{settings.MS_TENANT_ID}/v2.0/.well-known/openid-configuration',
    client_kwargs={'scope': 'openid email profile User.Read'}
)

# --- Helper for OAuth Persistence ---
async def get_or_create_user(email: str, name: str, provider: str, provider_id: str):
    user = await UserDocument.find_one(UserDocument.email == email)

    if user:
        update_fields = {}
        if provider == "google" and not user.google_id:
            update_fields["google_id"] = provider_id
        if provider == "microsoft" and not user.microsoft_id:
            update_fields["microsoft_id"] = provider_id
        if not user.is_verified:
            await user.set({UserDocument.is_verified: True})
        if provider not in user.auth_providers:
            user.auth_providers.append(provider)
            update_fields["auth_providers"] = user.auth_providers

        if update_fields:
            await user.set(update_fields)
        return user

    new_user = UserDocument(
        email=email,
        name=name,
        is_verified=True,
        auth_providers=[provider],
        google_id=provider_id if provider == "google" else None,
        microsoft_id=provider_id if provider == "microsoft" else None
    )
    await new_user.insert()
    return new_user

# --- OAuth Routes ---

@router.get("/{provider}/login")
async def login_via_provider(provider: str, request: Request):
    if provider not in ["google", "microsoft"]:
        raise HTTPException(status_code=400, detail="Invalid provider")

    # FIX: Use hardcoded BACKEND_URL instead of request.url_for()
    # Behind Cloud Run's proxy, url_for() generates http:// which mismatches
    # the https:// URI registered in Google/Microsoft consoles.
    redirect_uri = f"{settings.BACKEND_URL}/api/auth/{provider}/callback"

    client = oauth.create_client(provider)
    return await client.authorize_redirect(
        request,
        redirect_uri,
        prompt="select_account"
    )

@router.get("/{provider}/callback")
async def auth_callback(provider: str, request: Request):
    client = oauth.create_client(provider)
    try:
        token = await client.authorize_access_token(request)
    except Exception as e:
        print(f"Auth Error: {e}")
        raise HTTPException(status_code=401, detail="Could not validate credentials")

    user_info = token.get('userinfo')
    if not user_info:
        raise HTTPException(status_code=400, detail="Failed to fetch user info")

    user = await get_or_create_user(
        email=user_info['email'],
        name=user_info['name'],
        provider=provider,
        provider_id=user_info['sub']
    )

    token_data = {"sub": str(user.id), "email": user.email, "name": user.name}
    access_token = create_access_token(token_data)

    base_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
    frontend_url = f"{base_url}/?token={access_token}"

    return RedirectResponse(url=frontend_url)

@router.post("/signup", response_model=TokenResponse)
async def sign_up(user_data: UserSignUp, background_tasks: BackgroundTasks):
    """Register a new user in MongoDB Atlas"""

    existing_user = await UserDocument.find_one(UserDocument.email == user_data.email)
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )

    password_hash = get_password_hash(user_data.password)

    new_user = UserDocument(
        name=user_data.name,
        email=user_data.email,
        hashed_password=password_hash,
        is_verified=False
    )

    await new_user.insert()

    token_data = {
        "sub": str(new_user.id),
        "email": new_user.email,
        "name": new_user.name,
        "is_verified": new_user.is_verified
    }
    access_token = create_access_token(token_data)
    refresh_token = create_refresh_token(token_data)

    verification_token = create_verification_token(new_user.email)
    send_verification_email(new_user.email, verification_token)

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=UserResponse(
            id=str(new_user.id),
            email=new_user.email,
            name=new_user.name,
            is_verified=new_user.is_verified,
            created_at=new_user.created_at
        )
    )

@router.post("/forgot-password")
async def forgot_password(email_data: dict, background_tasks: BackgroundTasks):
    email = email_data.get("email")
    user = await UserDocument.find_one(UserDocument.email == email)

    if user:
        token = create_reset_token(email)
        send_reset_email(email, token)

    return {"message": "If an account exists, a reset link has been sent."}

@router.post("/reset-password")
async def reset_password(reset_data: dict):
    token = reset_data.get("token")
    new_password = reset_data.get("password")

    email = verify_reset_token(token)
    if not email:
        raise HTTPException(status_code=400, detail="Invalid or expired token")

    user = await UserDocument.find_one(UserDocument.email == email)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    hashed_pw = get_password_hash(new_password)
    await user.set({UserDocument.hashed_password: hashed_pw})

    return {"message": "Password updated successfully"}

@router.post("/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    """Authenticate user from MongoDB"""
    user = await UserDocument.find_one(UserDocument.email == credentials.email)

    if not user or not verify_password(credentials.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )

    token_data = {"sub": str(user.id), "email": user.email, "name": user.name}
    return TokenResponse(
        access_token=create_access_token(token_data),
        refresh_token=create_refresh_token(token_data),
        user=UserResponse(
            id=str(user.id),
            email=user.email,
            name=user.name,
            is_verified=user.is_verified,
            created_at=user.created_at
        )
    )

@router.get("/me", response_model=UserResponse)
async def get_me(current_user: UserDocument = Depends(get_current_user)):
    """Get current user information."""
    return current_user

@router.post("/logout")
async def logout(current_user: UserDocument = Depends(get_current_user)):
    """Frontend should delete the token from local storage."""
    return {"message": f"Successfully logged out user: {current_user.email}"}

@router.get("/verify-email")
async def verify_email(token: str):
    """Handles the link click from the user's email."""
    email = verify_email_token(token)

    if not email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired verification link."
        )

    user = await UserDocument.find_one(UserDocument.email == email)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    base_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')

    if getattr(user, "is_verified", False):
        return RedirectResponse(url=f"{base_url}/login?already_verified=true")

    await user.set({UserDocument.is_verified: True})

    return RedirectResponse(url=f"{base_url}/login?verified=true")