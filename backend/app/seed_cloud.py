"""Load the demo users and dictionary into Supabase. Safe to run more than once."""

from app.core.supabase_api import SupabaseError
from app.dependencies import get_repo, get_supabase_api
from app.repositories.supabase_store import SupabaseRepository
from app.seed import _SEED_USERS_RAW, build_seed_slangs


def load_seed_content() -> dict[str, int]:
    """Create missing demo accounts and slang rows. Existing slugs are left alone."""
    repo = get_repo()
    if not isinstance(repo, SupabaseRepository):
        return {"users": 0, "slangs": 0}
    api = get_supabase_api()
    created_users = 0
    for _user_id, username, email, role, _age in _SEED_USERS_RAW:
        if role == "admin":
            continue
        if repo.get_user_by_email(email):
            continue
        try:
            api.create_user(email, "demo1234", username)
            created_users += 1
        except SupabaseError:
            continue
        repo._emails = None

    repo._emails = None
    by_email = {user.email.lower(): user.id for user in repo.list_users()}
    old_to_new = {
        user_id: by_email[email.lower()]
        for user_id, _username, email, _role, _age in _SEED_USERS_RAW
        if email.lower() in by_email
    }
    existing = {slang.slug for slang in repo.list_slangs()}
    created_slangs = 0
    inserted_ids: list[str] = []
    for slang in build_seed_slangs():
        if slang.slug in existing:
            continue
        author_id = old_to_new.get(slang.author_id)
        if not author_id:
            continue
        reviewer = old_to_new.get(slang.reviewed_by) if slang.reviewed_by else None
        saved = repo.add_slang(slang.model_copy(update={"author_id": author_id, "reviewed_by": reviewer}))
        inserted_ids.append(saved.id)
        created_slangs += 1
    if inserted_ids:
        api.rest("DELETE", "notifications", params={"slang_id": f"in.({','.join(inserted_ids)})"})
    return {"users": created_users, "slangs": created_slangs}
