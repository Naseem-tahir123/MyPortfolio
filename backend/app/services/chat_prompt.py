"""Build the chatbot system prompt from the database.

Only the profile, published projects and published skills are used; drafts
never reach the model. The rendered prompt is cached for up to
CACHE_TTL_SECONDS, and rebuilt sooner when the content fingerprint (latest
updated_at and row counts) changes.
"""
import re
import threading
import time
from dataclasses import dataclass
from typing import Iterable, Sequence

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.ai_context import FALLBACK_NAME, SYSTEM_PROMPT_TEMPLATE
from app.core.seed import PROFILE_ID
from app.models.profile import Profile
from app.models.project import Project
from app.models.skill import Skill

CACHE_TTL_SECONDS = 5 * 60

# Keeps the prompt bounded when a case study is long.
CASE_STUDY_MAX_CHARS = 1200

PUBLISHED = "published"


def _clean(text: str | None) -> str:
    """Collapse whitespace so stored text cannot break the prompt layout."""
    return re.sub(r"\s+", " ", text or "").strip()


def _truncate(text: str, limit: int) -> str:
    if len(text) <= limit:
        return text
    return text[:limit].rsplit(" ", 1)[0].rstrip(" ,.;:") + " ..."


def _render_profile(profile: Profile | None) -> str:
    if profile is None:
        return "PROFILE:\n(not available)"
    lines = [
        "PROFILE:",
        f"Name: {_clean(profile.name)}",
        f"Headline: {_clean(profile.headline)}",
        f"Tagline: {_clean(profile.tagline)}",
        f"Location: {_clean(profile.location)}",
        f"Email: {_clean(profile.email)}",
    ]
    # Optional fields appear only when set, so the model cannot quote an empty phone.
    if _clean(profile.phone):
        lines.append(f"Phone: {_clean(profile.phone)}")
    if _clean(profile.linkedin_url):
        lines.append(f"LinkedIn: {_clean(profile.linkedin_url)}")
    if _clean(profile.github_url):
        lines.append(f"GitHub: {_clean(profile.github_url)}")
    if _clean(profile.resume_url):
        lines.append(f"Resume: {_clean(profile.resume_url)}")
    lines.append(
        "Availability: "
        + ("Open to new work" if profile.available_for_work else "Not stated as open to new work")
    )
    paragraphs = [_clean(p) for p in (profile.about or "").split("\n\n") if _clean(p)]
    if paragraphs:
        lines.append("About:")
        lines.extend(f"  {p}" for p in paragraphs)
    return "\n".join(lines)


def _render_projects(projects: Sequence[Project]) -> str:
    if not projects:
        return "PROJECTS:\n(none listed)"
    blocks = ["PROJECTS:"]
    for i, p in enumerate(projects, start=1):
        lines = [f"{i}. {_clean(p.title)}" + (" (featured)" if p.is_featured else "")]
        lines.append(f"   Summary: {_clean(p.description)}")
        stack = [_clean(t) for t in (p.tech_stack or []) if _clean(t)]
        if stack:
            lines.append(f"   Tech stack: {', '.join(stack)}")
        case_study = _clean(p.case_study)
        if case_study:
            lines.append(f"   Details: {_truncate(case_study, CASE_STUDY_MAX_CHARS)}")
        for label, url in (("Code", p.github_url), ("Live", p.live_url)):
            if _clean(url):
                lines.append(f"   {label}: {_clean(url)}")
        blocks.append("\n".join(lines))
    return "\n".join(blocks)


def _render_skills(skills: Iterable[Skill]) -> str:
    # Same grouping as the public site: categories ordered by their lowest sort_order.
    groups: dict[str, list[str]] = {}
    for s in sorted(skills, key=lambda s: (s.sort_order, s.id)):
        category = _clean(s.category) or "Other"
        groups.setdefault(category, []).append(_clean(s.name) + (" (core)" if s.is_core_strength else ""))
    if not groups:
        return "SKILLS:\n(none listed)"
    return "SKILLS:\n" + "\n".join(f"- {cat}: {', '.join(names)}" for cat, names in groups.items())


def render_system_prompt(profile: Profile | None, projects: Sequence[Project], skills: Sequence[Skill]) -> str:
    """Pure render step. Callers must pass published rows only."""
    knowledge = "\n\n".join(
        [_render_profile(profile), _render_projects(projects), _render_skills(skills)]
    )
    name = _clean(profile.name) if profile else ""
    email = _clean(profile.email) if profile else ""
    return SYSTEM_PROMPT_TEMPLATE.format(
        name=name or FALLBACK_NAME,
        email=email or "(not available)",
        knowledge=knowledge,
    )


def _fingerprint(db: Session) -> tuple:
    """Cheap query that changes whenever prompt-relevant content changes.

    Counts catch deletes, which do not move max(updated_at). Publishing or
    unpublishing a row bumps its updated_at.
    """
    profile_ts = db.scalar(select(Profile.updated_at).where(Profile.id == PROFILE_ID))
    project_ts, project_n = db.execute(
        select(func.max(Project.updated_at), func.count(Project.id)).where(Project.status == PUBLISHED)
    ).one()
    skill_ts, skill_n = db.execute(
        select(func.max(Skill.updated_at), func.count(Skill.id)).where(Skill.status == PUBLISHED)
    ).one()
    return (profile_ts, project_ts, project_n, skill_ts, skill_n)


def _load_and_render(db: Session) -> str:
    profile = db.get(Profile, PROFILE_ID)
    projects = db.scalars(
        select(Project).where(Project.status == PUBLISHED).order_by(Project.sort_order, Project.id)
    ).all()
    skills = db.scalars(
        select(Skill).where(Skill.status == PUBLISHED).order_by(Skill.sort_order, Skill.id)
    ).all()
    return render_system_prompt(profile, projects, skills)


@dataclass
class _CacheEntry:
    key: tuple
    built_at: float
    prompt: str


_cache: _CacheEntry | None = None
_lock = threading.Lock()


def build_system_prompt(db: Session) -> str:
    """Return the current system prompt, rebuilding it when stale."""
    global _cache
    key = _fingerprint(db)
    now = time.monotonic()
    with _lock:
        entry = _cache
        if entry and entry.key == key and now - entry.built_at < CACHE_TTL_SECONDS:
            return entry.prompt
    prompt = _load_and_render(db)
    with _lock:
        _cache = _CacheEntry(key=key, built_at=now, prompt=prompt)
    return prompt


def clear_prompt_cache() -> None:
    global _cache
    with _lock:
        _cache = None
