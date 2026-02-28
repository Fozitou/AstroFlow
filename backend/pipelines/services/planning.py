import base64
import json
import logging
from pathlib import Path

from django.conf import settings
from openai import OpenAI

from .skills import load_skills

log = logging.getLogger(__name__)

PLANNING_SYSTEM_PROMPT = """\
You are a bioinformatics pipeline planner. Given a user's research goal, \
uploaded documents, and knowledge of Galaxy tools, produce a structured \
execution plan.

## Galaxy Skills Reference (available tools and patterns)

{skills}

## Output Format

Return ONLY valid JSON with this structure:
{{
  "title": "Short pipeline title",
  "summary": "One-paragraph summary of the approach",
  "steps": [
    {{
      "step_number": 1,
      "name": "Step name",
      "description": "What this step does and why",
      "galaxy_tool": "Expected Galaxy tool name or category",
      "inputs": ["Description of inputs"],
      "outputs": ["Description of outputs"]
    }}
  ],
  "datasets": [
    {{
      "name": "Dataset name",
      "url": "URL if known, otherwise empty string",
      "description": "What this dataset is"
    }}
  ]
}}

## Rules
- Map every processing step to a real Galaxy tool or tool category.
- Include data upload steps if URLs are provided by the user.
- The `datasets` array MUST include every file the pipeline needs.
- The `url` field MUST be either a real HTTP/HTTPS URL copied verbatim from \
the user's input, or an empty string "" if the user did not provide a URL.
- NEVER put descriptions, placeholders, or prose in the `url` field. Only \
real URLs starting with http:// or https:// are valid. Everything else MUST \
be an empty string "".
- Keep the plan minimal and actionable.
- Do NOT invent Galaxy tools that don't exist.
"""


def _extract_pdf_text(file_path: str) -> str:
    try:
        import fitz
        doc = fitz.open(file_path)
        text = "\n".join(page.get_text() for page in doc)
        doc.close()
        return text[:20_000]
    except Exception:
        return "(PDF extraction failed)"


def _file_to_content(pf) -> dict | None:
    path = pf.file.path
    if pf.file_type == "pdf":
        text = _extract_pdf_text(path)
        return {
            "type": "text",
            "text": f"[Uploaded PDF: {pf.original_name}]\n{text}",
        }
    elif pf.file_type == "image":
        try:
            with open(path, "rb") as f:
                b64 = base64.b64encode(f.read()).decode()
            ext = pf.original_name.rsplit(".", 1)[-1].lower()
            mime = {"png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg",
                    "gif": "image/gif", "webp": "image/webp"}.get(ext, "image/png")
            return {
                "type": "image_url",
                "image_url": {"url": f"data:{mime};base64,{b64}"},
            }
        except Exception:
            return None
    else:
        try:
            text = Path(path).read_text(encoding="utf-8", errors="replace")[:10_000]
            return {
                "type": "text",
                "text": f"[Uploaded note: {pf.original_name}]\n{text}",
            }
        except Exception:
            return None


def generate_plan(pipeline) -> dict:
    client = OpenAI(api_key=settings.OPENAI_API_KEY)
    skills_text = load_skills()
    system = PLANNING_SYSTEM_PROMPT.format(skills=skills_text)

    user_content: list[dict] = [
        {"type": "text", "text": f"User request:\n{pipeline.prompt}"}
    ]
    for pf in pipeline.files.all():
        content = _file_to_content(pf)
        if content:
            user_content.append(content)

    response = client.chat.completions.create(
        model=settings.OPENAI_MODEL,
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": user_content},
        ],
        response_format={"type": "json_object"},
    )

    raw = response.choices[0].message.content or "{}"
    plan = json.loads(raw)
    log.info("Generated plan for pipeline %s: %s steps", pipeline.pk, len(plan.get("steps", [])))
    return plan
