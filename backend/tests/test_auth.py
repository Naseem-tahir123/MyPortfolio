from app.api.deps import ACCESS_COOKIE, CSRF_COOKIE
from app.core.security import ACCESS_TOKEN_TTL, create_access_token
from tests.conftest import ADMIN_EMAIL, ADMIN_PASSWORD

LOGIN = "/api/v1/auth/login"


def login(client, email=ADMIN_EMAIL, password=ADMIN_PASSWORD):
    return client.post(LOGIN, json={"email": email, "password": password})


def test_login_success_sets_cookies_and_returns_csrf(client, admin_user):
    res = login(client)

    assert res.status_code == 200
    body = res.json()
    assert body["email"] == ADMIN_EMAIL
    assert "password" not in body and "password_hash" not in body
    assert client.cookies.get(CSRF_COOKIE) == body["csrf_token"]
    set_cookie = " ".join(res.headers.get_list("set-cookie")).lower()
    assert "httponly" in set_cookie  # access cookie
    assert "samesite=strict" in set_cookie


def test_login_normalizes_email(client, admin_user):
    assert login(client, email="  Admin@Example.COM ").status_code == 200


def test_wrong_password_and_unknown_email_look_identical(client, admin_user):
    wrong_password = login(client, password="not-the-password")
    unknown_email = login(client, email="nobody@example.com")

    assert wrong_password.status_code == unknown_email.status_code == 401
    assert wrong_password.json() == unknown_email.json()
    assert ACCESS_COOKIE not in client.cookies


def test_sixth_failed_login_is_rate_limited(client, admin_user):
    for _ in range(5):
        assert login(client, password="wrong").status_code == 401

    blocked = login(client)  # even the right password is refused while limited
    assert blocked.status_code == 429
    assert int(blocked.headers["Retry-After"]) > 0
    assert blocked.json()["code"] == "rate_limited"


def test_successful_login_resets_the_failure_count(client, admin_user):
    for _ in range(4):
        login(client, password="wrong")
    assert login(client).status_code == 200
    for _ in range(4):
        assert login(client, password="wrong").status_code == 401


def test_me_returns_the_admin(admin_client):
    res = admin_client.get("/api/v1/auth/me")

    assert res.status_code == 200
    assert res.json()["email"] == ADMIN_EMAIL
    assert res.json()["csrf_token"] == admin_client.headers["X-CSRF-Token"]


def test_me_without_session_is_401(client):
    res = client.get("/api/v1/auth/me")
    assert res.status_code == 401
    assert res.json()["code"] == "not_authenticated"


def test_tampered_token_is_401(client, admin_user):
    client.cookies.set(ACCESS_COOKIE, "not.a.jwt")
    assert client.get("/api/v1/auth/me").status_code == 401


def test_expired_token_is_401(client, admin_user):
    from datetime import timedelta

    token = create_access_token(sub=str(admin_user.id), csrf="x", exp=-timedelta(seconds=1))
    client.cookies.set(ACCESS_COOKIE, token)
    assert ACCESS_TOKEN_TTL.total_seconds() > 0
    assert client.get("/api/v1/auth/me").status_code == 401


def test_logout_clears_cookies(admin_client):
    res = admin_client.post("/api/v1/auth/logout")

    assert res.status_code == 204
    assert ACCESS_COOKIE not in admin_client.cookies
    assert admin_client.get("/api/v1/auth/me").status_code == 401


def test_logout_requires_a_session(client):
    assert client.post("/api/v1/auth/logout").status_code == 401


def test_admin_routes_reject_anonymous_requests(client):
    assert client.get("/api/v1/admin/projects").status_code == 401
    assert client.post("/api/v1/admin/skills", json={"name": "x", "category": "y"}).status_code == 401


def test_writes_without_matching_csrf_header_are_403(admin_client):
    body = {"name": "Rust", "category": "Languages"}
    del admin_client.headers["X-CSRF-Token"]
    missing = admin_client.post("/api/v1/admin/skills", json=body)
    wrong = admin_client.post("/api/v1/admin/skills", json=body, headers={"X-CSRF-Token": "forged"})

    assert missing.status_code == wrong.status_code == 403
    assert missing.json()["code"] == "csrf_invalid"
    assert admin_client.get("/api/v1/admin/skills").json() == []  # nothing was written


def test_token_for_a_deleted_admin_is_401(admin_client, db, admin_user):
    db.delete(admin_user)
    db.commit()
    assert admin_client.get("/api/v1/auth/me").status_code == 401
