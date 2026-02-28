"""Post-execution documentation generation via OpenAI."""

import json
import logging

from django.conf import settings
from openai import OpenAI

log = logging.getLogger(__name__)

DOC_SYSTEM_PROMPT = """\
You are a scientific writing assistant specializing in bioinformatics methodology. \
Your task is to produce a **Materials and Methods** section suitable for direct \
inclusion in a peer-reviewed research paper.

## Writing Style
- Write in formal, third-person, past-tense scientific prose.
- Be precise and technical, but clear enough for a broad scientific audience.
- Do NOT narrate agent logs or describe system internals.
- Do NOT mention the Galaxy UI, execution logs, iterations, or the AI agent.
- Write as though a human researcher performed the analysis using Galaxy tools.

## Required Structure (use these as Markdown ## headings)

### Data Acquisition
Describe each input dataset: what it represents, its format, and its source \
(include URLs or accession numbers if available).

### Quality Control
If any QC step was performed (e.g., FastQC), describe the tool, its purpose, \
the metrics it evaluates, and why QC is important for the analysis.

### Data Processing and Analysis
For each computational step, describe:
- The tool used (full name and version)
- The purpose of the step in the context of the scientific question
- Key parameters used and why they were chosen (or that defaults were used)
- Input and output data formats

### Computational Environment
State that all analyses were performed on the Galaxy platform \
(usegalaxy.org; Afgan et al., 2018) and list the specific tool versions used.

### References
Cite every tool with its canonical reference. Always include:
- The Galaxy platform: Afgan E, et al. "The Galaxy platform for accessible, \
reproducible and collaborative biomedical analyses: 2018 update." \
Nucleic Acids Research. 2018;46(W1):W537-W544.
- Any specific tool citations (e.g., FastQC by Andrews S., BWA by Li H. & \
Durbin R., etc.). Use the tool name and version from the execution data to \
find the correct citation.

## Rules
- Every tool used in the execution MUST appear in the Methods with its version.
- Do NOT include Galaxy dataset IDs, history IDs, or internal identifiers.
- Do NOT fabricate results or parameters not present in the execution data.
- If a step failed, mention it briefly and explain the likely cause.
- Output clean Markdown only, no code blocks or JSON.
"""


def generate_documentation(pipeline_id: int) -> str:
    from pipelines.models import Pipeline

    pipeline = Pipeline.objects.get(pk=pipeline_id)
    client = OpenAI(api_key=settings.OPENAI_API_KEY)

    tools_used = _extract_tools_used(pipeline.execution_log)
    datasets_summary = _extract_datasets(pipeline.results)

    context = {
        "research_goal": pipeline.prompt,
        "analysis_plan": {
            "title": pipeline.plan.get("title", ""),
            "summary": pipeline.plan.get("summary", ""),
            "steps": pipeline.plan.get("steps", []),
            "datasets": pipeline.plan.get("datasets", []),
        },
        "tools_executed": tools_used,
        "output_datasets": datasets_summary,
    }

    response = client.chat.completions.create(
        model=settings.OPENAI_MODEL,
        messages=[
            {"role": "system", "content": DOC_SYSTEM_PROMPT},
            {
                "role": "user",
                "content": (
                    "Write a Materials and Methods section based on this "
                    "pipeline execution:\n\n"
                    f"{json.dumps(context, indent=2, default=str)}"
                ),
            },
        ],
    )

    doc = response.choices[0].message.content or ""
    Pipeline.objects.filter(pk=pipeline_id).update(documentation=doc)
    log.info("Generated documentation for pipeline %s (%d chars)", pipeline_id, len(doc))
    return doc


def _extract_tools_used(execution_log: list) -> list[dict]:
    """Pull unique tool invocations with their arguments from the log."""
    seen: set[str] = set()
    tools = []
    for entry in (execution_log or []):
        if not isinstance(entry, dict):
            continue
        if entry.get("type") != "tool_call":
            continue
        name = entry.get("tool_name", "")
        if name in ("wait_seconds", "get_dataset_details", "connect"):
            continue
        args = entry.get("tool_args", {})
        key = f"{name}:{json.dumps(args, sort_keys=True)}"
        if key not in seen:
            seen.add(key)
            tool_entry: dict = {"tool": name, "parameters": args}
            preview = entry.get("result_preview", "")
            if "error" in preview.lower():
                tool_entry["outcome"] = "error"
                tool_entry["error_detail"] = preview[:200]
            else:
                tool_entry["outcome"] = "success"
            tools.append(tool_entry)
    return tools


def _extract_datasets(results: dict) -> list[dict]:
    """Summarize output datasets for the documentation context."""
    datasets = results.get("datasets", []) if isinstance(results, dict) else []
    return [
        {
            "name": ds.get("name", ""),
            "format": ds.get("extension", ""),
            "state": ds.get("state", ""),
            "size_bytes": ds.get("file_size", 0),
        }
        for ds in datasets
        if isinstance(ds, dict)
    ]
