from app.models.documents import UserDocument

async def get_or_create_oauth_user(email: str, name: str, provider: str, provider_id: str):
    """
    Skeptical check: Logic to ensure we don't create duplicate accounts 
    for the same email address.
    """
    # 1. Look for user by email
    user = await UserDocument.find_one(UserDocument.email == email)
    
    if user:
        # Link provider ID if not already linked
        update_data = {}
        if provider == "google" and not user.google_id:
            update_data["google_id"] = provider_id
        elif provider == "microsoft" and not user.microsoft_id:
            update_data["microsoft_id"] = provider_id
            
        if provider not in user.auth_providers:
            user.auth_providers.append(provider)
            update_data["auth_providers"] = user.auth_providers
            
        if update_data:
            await user.set(update_data)
        return user

    # 2. If no user exists, create a new one
    new_user = UserDocument(
        email=email,
        name=name,
        auth_providers=[provider],
        google_id=provider_id if provider == "google" else None,
        microsoft_id=provider_id if provider == "microsoft" else None
    )
    await new_user.insert()
    return new_user