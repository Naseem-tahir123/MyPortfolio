BASE = "/api/v1/admin/projects"


def payload(title="Arca AI", **extra):
    return {"title": title, "description": f"{title} summary.", "case_study": f"{title} case study.", **extra}


def make(client, title="Arca AI", **extra):
    res = client.post(BASE, json=payload(title, **extra))
    assert res.status_code == 201, res.text
    return res.json()


def test_create_generates_slug_draft_status_and_order(admin_client):
    first = make(admin_client, "Arca AI: Hybrid RAG!")
    second = make(admin_client, "Second")

    assert first["slug"] == "arca-ai-hybrid-rag"
    assert first["status"] == "draft"
    assert (first["sort_order"], second["sort_order"]) == (0, 1)


def test_tech_stack_is_cleaned(admin_client):
    project = make(admin_client, tech_stack=[" Python ", "python", "", "FastAPI"])
    assert project["tech_stack"] == ["Python", "FastAPI"]


def test_title_collision_is_409(admin_client):
    make(admin_client)
    res = admin_client.post(BASE, json=payload())

    assert res.status_code == 409
    assert res.json()["code"] == "title_taken"


def test_generated_slug_gets_a_suffix_on_collision(admin_client):
    make(admin_client, "Arca AI")
    other = make(admin_client, "Arca-AI")  # different title, same slug

    assert other["slug"] == "arca-ai-2"


def test_explicit_slug_collision_is_409(admin_client):
    make(admin_client, "Arca AI")
    res = admin_client.post(BASE, json=payload("Other", slug="arca-ai"))

    assert res.status_code == 409
    assert res.json()["code"] == "slug_taken"


def test_urls_must_be_https(admin_client):
    for field in ("github_url", "live_url", "demo_video_url", "cover_image_url"):
        for bad in ("javascript:alert(1)", "http://example.com", "data:text/html,x", "https://exa mple.com"):
            res = admin_client.post(BASE, json=payload(**{field: bad}))
            assert res.status_code == 422, (field, bad)


def test_empty_url_is_stored_as_null(admin_client):
    project = make(admin_client, github_url="  ", live_url="https://example.com")
    assert project["github_url"] is None
    assert project["live_url"] == "https://example.com"


def test_draft_visibility(admin_client):
    draft = make(admin_client, "Draft One")
    live = make(admin_client, "Live One", status="published")

    assert {p["title"] for p in admin_client.get(BASE).json()} == {"Draft One", "Live One"}
    assert [p["title"] for p in admin_client.get("/api/v1/projects").json()] == ["Live One"]
    assert admin_client.get(f"/api/v1/projects/{draft['slug']}").status_code == 404
    assert admin_client.get(f"/api/v1/projects/{live['slug']}").status_code == 200


def test_publishing_makes_a_draft_public(admin_client):
    draft = make(admin_client, "Draft One")
    admin_client.patch(f"{BASE}/{draft['id']}", json={"status": "published"})

    assert admin_client.get(f"/api/v1/projects/{draft['slug']}").status_code == 200


def test_retitle_regenerates_slug_unless_one_is_sent(admin_client):
    project = make(admin_client, "Old Title")

    renamed = admin_client.patch(f"{BASE}/{project['id']}", json={"title": "New Title"}).json()
    pinned = admin_client.patch(f"{BASE}/{project['id']}", json={"title": "Third", "slug": "keep-me"}).json()

    assert renamed["slug"] == "new-title"
    assert pinned["slug"] == "keep-me"


def test_update_keeping_own_title_and_slug_is_fine(admin_client):
    project = make(admin_client, "Arca AI")
    res = admin_client.patch(f"{BASE}/{project['id']}", json={"title": "Arca AI", "slug": "arca-ai"})
    assert res.status_code == 200


def test_update_title_to_another_projects_title_is_409(admin_client):
    make(admin_client, "One")
    two = make(admin_client, "Two")
    assert admin_client.patch(f"{BASE}/{two['id']}", json={"title": "One"}).status_code == 409


def test_null_for_required_field_is_422(admin_client):
    project = make(admin_client)
    assert admin_client.patch(f"{BASE}/{project['id']}", json={"case_study": None}).status_code == 422


def test_delete_then_404(admin_client):
    project = make(admin_client)

    assert admin_client.delete(f"{BASE}/{project['id']}").status_code == 204
    assert admin_client.delete(f"{BASE}/{project['id']}").status_code == 404
    assert admin_client.get(BASE).json() == []


def test_reorder(admin_client):
    ids = [make(admin_client, title)["id"] for title in ("A", "B", "C")]

    assert admin_client.post(f"{BASE}/reorder", json={"ids": [ids[2], ids[0], ids[1]]}).status_code == 204
    assert [p["id"] for p in admin_client.get(BASE).json()] == [ids[2], ids[0], ids[1]]


def test_reorder_partial_list_puts_listed_first_and_keeps_the_rest(admin_client):
    ids = [make(admin_client, title)["id"] for title in ("A", "B", "C")]

    assert admin_client.post(f"{BASE}/reorder", json={"ids": [ids[2]]}).status_code == 204
    assert [p["id"] for p in admin_client.get(BASE).json()] == [ids[2], ids[0], ids[1]]


def test_reorder_rejects_unknown_or_duplicate_ids(admin_client):
    ids = [make(admin_client, title)["id"] for title in ("A", "B")]

    unknown = admin_client.post(f"{BASE}/reorder", json={"ids": [*ids, 9999]})
    duplicate = admin_client.post(f"{BASE}/reorder", json={"ids": [ids[0], ids[0]]})

    assert unknown.status_code == duplicate.status_code == 422
    assert unknown.json()["code"] == "invalid_reorder"


def test_profile_get_and_partial_update(admin_client, db):
    from tests.factories import add_profile

    add_profile(db)
    res = admin_client.put("/api/v1/admin/profile", json={"headline": "Staff Engineer", "phone": ""})

    assert res.status_code == 200
    assert res.json()["headline"] == "Staff Engineer"
    assert res.json()["phone"] is None
    assert res.json()["name"] == "Naseem Tahir"  # untouched
    assert admin_client.get("/api/v1/profile").json()["headline"] == "Staff Engineer"


def test_profile_rejects_bad_email_and_non_https_links(admin_client, db):
    from tests.factories import add_profile

    add_profile(db)
    assert admin_client.put("/api/v1/admin/profile", json={"email": "nope"}).status_code == 422
    assert admin_client.put("/api/v1/admin/profile", json={"github_url": "http://x.com"}).status_code == 422
