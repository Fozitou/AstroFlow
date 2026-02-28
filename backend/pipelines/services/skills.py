from pathlib import Path

from django.conf import settings

SKILL_FILES = [
    "galaxy-integration/mcp-reference/SKILL.md",
    "galaxy-integration/mcp-reference/gotchas.md",
    "galaxy-integration/mcp-reference/history-access.md",
]


def load_skills() -> str:
    parts: list[str] = []
    skills_dir: Path = settings.SKILLS_DIR
    for rel in SKILL_FILES:
        path = skills_dir / rel
        if path.exists():
            parts.append(f"### {rel}\n\n{path.read_text(encoding='utf-8')}")
    return "\n\n---\n\n".join(parts)
