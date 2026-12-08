BASE = "/api/v1/admin/skills"


def make(client, name, category="Backend", **extra):
    res = client.post(BASE, json={"name": name, "category": category, **extra})
    assert res.status_code == 201, res.text
    return res.json()


def test_create_defaults_to_draft_and_end_of_list(admin_client):
    first = make(admin_client, "Python")
    second = make(admin_client, "FastAPI")

    assert first["status"] == "draft"
    assert (first["sort_order"], second["sort_order"]) == (0, 1)


def test_list_includes_drafts_but_public_list_does_not(admin_client):
    make(admin_client, "Python", status="published")
    make(admin_client, "Hidden")

    assert {s["name"] for s in admin_client.get(BASE).json()} == {"Python", "Hidden"}
    assert [s["name"] for s in admin_client.get("/api/v1/skills").json()] == ["Python"]


def test_duplicate_name_is_409_case_insensitively(admin_client):
    make(admin_client, "Python")
    res = admin_client.post(BASE, json={"name": "python", "category": "Languages"})

    assert res.status_code == 409
    assert res.json()["code"] == "skill_name_taken"


def test_update_changes_only_sent_fields(admin_client):
    skill = make(admin_client, "Python", "Languages")
    res = admin_client.patch(f"{BASE}/{skill['id']}", json={"is_core_strength": True, "status": "published"})

    assert res.status_code == 200
    assert res.json()["name"] == "Python"
    assert res.json()["is_core_strength"] is True
    assert res.json()["status"] == "published"


def test_rename_to_an_existing_name_is_409_but_own_name_is_fine(admin_client):
    make(admin_client, "Python")
    other = make(admin_client, "Go")

    assert admin_client.patch(f"{BASE}/{other['id']}", json={"name": "PYTHON"}).status_code == 409
    assert admin_client.patch(f"{BASE}/{other['id']}", json={"name": "GO"}).status_code == 200


def test_null_for_required_field_is_422(admin_client):
    skill = make(admin_client, "Python")
    assert admin_client.patch(f"{BASE}/{skill['id']}", json={"name": None}).status_code == 422


def test_unknown_field_is_422(admin_client):
    res = admin_client.post(BASE, json={"name": "Rust", "category": "Languages", "nope": 1})
    assert res.status_code == 422


def test_delete_then_404(admin_client):
    skill = make(admin_client, "Python")

    assert admin_client.delete(f"{BASE}/{skill['id']}").status_code == 204
    assert admin_client.delete(f"{BASE}/{skill['id']}").status_code == 404
    assert admin_client.patch(f"{BASE}/{skill['id']}", json={"name": "x"}).status_code == 404


def test_reorder(admin_client):
    ids = [make(admin_client, name)["id"] for name in ("A", "B", "C")]

    res = admin_client.post(f"{BASE}/reorder", json={"ids": list(reversed(ids))})

    assert res.status_code == 204
    assert [s["id"] for s in admin_client.get(BASE).json()] == list(reversed(ids))


def test_reorder_rejects_unknown_or_duplicate_ids(admin_client):
    ids = [make(admin_client, name)["id"] for name in ("A", "B")]

    unknown = admin_client.post(f"{BASE}/reorder", json={"ids": [*ids, 9999]})
    duplicate = admin_client.post(f"{BASE}/reorder", json={"ids": [ids[0], ids[0]]})

    assert unknown.status_code == duplicate.status_code == 422
    assert unknown.json()["code"] == "invalid_reorder"
