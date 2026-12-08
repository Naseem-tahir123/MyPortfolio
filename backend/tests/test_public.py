from tests.factories import seed_content


def test_profile_is_public(client, db):
    seed_content(db)
    res = client.get("/api/v1/profile")

    assert res.status_code == 200
    assert res.json()["name"] == "Naseem Tahir"


def test_profile_404_when_missing(client):
    res = client.get("/api/v1/profile")
    assert res.status_code == 404
    assert res.json()["code"] == "not_found"


def test_projects_list_is_published_only_and_ordered(client, db):
    seed_content(db)
    titles = [p["title"] for p in client.get("/api/v1/projects").json()]

    assert titles == ["Arca AI", "TBB Travel Assistant"]


def test_project_by_slug(client, db):
    seed_content(db)

    assert client.get("/api/v1/projects/arca-ai").json()["title"] == "Arca AI"
    assert client.get("/api/v1/projects/secret-draft-project").status_code == 404
    assert client.get("/api/v1/projects/does-not-exist").status_code == 404


def test_skills_list_is_published_only_and_ordered(client, db):
    seed_content(db)
    names = [s["name"] for s in client.get("/api/v1/skills").json()]

    assert names == ["Python", "FastAPI", "pgvector"]


def test_legacy_public_writes_are_gone(client):
    assert client.post("/api/v1/projects", json={}).status_code in (404, 405)
    assert client.post("/api/v1/skills", json={}).status_code in (404, 405)


def test_health(client):
    assert client.get("/api/v1/health").status_code == 200
