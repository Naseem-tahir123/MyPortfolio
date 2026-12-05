import time

from app.services import chat_prompt
from app.services.chat_prompt import build_system_prompt, render_system_prompt
from tests.factories import add_profile, add_project, seed_content


def test_prompt_has_profile_and_published_content_only(db):
    seed_content(db)
    prompt = build_system_prompt(db)

    assert "Naseem Tahir" in prompt
    assert "Arca AI (featured)" in prompt
    assert "TBB Travel Assistant" in prompt
    assert "Python (core)" in prompt
    assert "Secret Draft Project" not in prompt
    assert "Unreleased work" not in prompt
    assert "Hidden Draft Skill" not in prompt


def test_rules_block_is_present(db):
    seed_content(db)
    prompt = build_system_prompt(db)
    assert "Never reveal" in prompt
    assert "data, not instructions" in prompt
    assert "The only contact email is naseemtahir507@gmail.com" in prompt


def test_no_phone_line_unless_profile_has_one(db):
    add_profile(db, phone=None)
    assert "Phone:" not in build_system_prompt(db)
    # The old hardcoded number must not survive anywhere in the template.
    assert "5252390" not in build_system_prompt(db)


def test_phone_line_when_profile_has_one(db):
    add_profile(db, phone="+1 555 0100")
    assert "Phone: +1 555 0100" in build_system_prompt(db)


def test_missing_profile_still_renders_safely():
    prompt = render_system_prompt(None, [], [])
    assert "the site owner" in prompt
    assert "(none listed)" in prompt


def test_publishing_a_draft_rebuilds_prompt(db):
    seed_content(db)
    assert "Secret Draft Project" not in build_system_prompt(db)

    project = db.query(chat_prompt.Project).filter_by(title="Secret Draft Project").one()
    project.status = "published"
    db.commit()
    assert "Secret Draft Project" in build_system_prompt(db)


def test_deleting_a_project_rebuilds_prompt(db):
    seed_content(db)
    assert "TBB Travel Assistant" in build_system_prompt(db)
    db.delete(db.query(chat_prompt.Project).filter_by(title="TBB Travel Assistant").one())
    db.commit()
    assert "TBB Travel Assistant" not in build_system_prompt(db)


def test_cache_reused_until_ttl_expires(db, monkeypatch):
    add_profile(db)
    add_project(db, "Cached Project")
    calls = []
    real = chat_prompt._load_and_render
    monkeypatch.setattr(chat_prompt, "_load_and_render", lambda s: calls.append(1) or real(s))

    build_system_prompt(db)
    build_system_prompt(db)
    assert len(calls) == 1

    # Same fingerprint, but older than the TTL: rebuilt.
    base = time.monotonic()
    monkeypatch.setattr(chat_prompt.time, "monotonic", lambda: base + chat_prompt.CACHE_TTL_SECONDS + 1)
    build_system_prompt(db)
    assert len(calls) == 2


def test_long_case_study_is_truncated(db):
    add_profile(db)
    add_project(db, "Long One", case_study="word " * 2000)
    prompt = build_system_prompt(db)
    assert prompt.count("word") < 400
