"""Agent execution service — runs a pipeline plan via OpenAI + Galaxy MCP."""

from __future__ import annotations

import asyncio
import json
import logging
import threading
from typing import Any

from django.conf import settings
from openai import AsyncOpenAI

from .mcp_client import create_mcp_client
from .skills import load_skills

log = logging.getLogger(__name__)

MAX_ITERATIONS = 50
MAX_RESULT_CHARS = 50_000

AGENT_SYSTEM_PROMPT = """\
You are a bioinformatics execution agent. You receive a structured pipeline \
plan and must execute it step-by-step using Galaxy MCP tools.

## Galaxy Skills Reference

{skills}

## Mandatory Execution Sequence

You MUST always follow this order. Never skip steps.

1. **connect()** — call with NO arguments. Credentials are pre-configured.
2. **create_history(history_name="<descriptive name>")** — ALWAYS create a \
history before any uploads. Record the returned history `id`.
3. **Upload datasets** — use `upload_file_from_url()` ONLY with URLs listed \
in the "Available Dataset URLs" section of the task. ALWAYS pass the \
`history_id` from step 2. NEVER pass history_id=null. \
A valid URL MUST start with http:// or https:// and point to a real file. \
NEVER use placeholder or descriptive strings as URLs (e.g. "URL of the file", \
"https://example.com/..."). If the Available Dataset URLs section says \
"no dataset URLs provided", skip the upload step entirely and inform the user \
that no downloadable URLs were available.
4. **Poll uploads** — call `get_dataset_details(dataset_id=<id>)` and \
`wait_seconds(15)` until each dataset state is "ok".
5. **Discover tools** — `search_tools_by_name(query=<tool_name>)`, then \
`get_tool_details(tool_id=<full_id>, io_details=true)` to inspect inputs.
6. **Run tools** — `run_tool(history_id=<id>, tool_id=<full_toolshed_id>, \
inputs={{...}})` with inputs matching the schema from get_tool_details.
7. **Poll outputs** — same pattern as step 4.
8. **Final summary** — output a JSON object with keys: history_id, datasets \
(list of {{id, name, state, extension, file_size}}), and tool_ids_used.

## Critical Rules

- NEVER stop mid-pipeline. If steps remain, keep calling tools. Only stop \
when every step is complete and you output the final JSON summary.
- NEVER use placeholder or fabricated URLs. A valid URL starts with http:// \
or https:// and resolves to an actual file. Strings like "URL of the Fasta \
file" or "URL provided by the user" are NOT URLs — never pass them to any tool.
- NEVER call upload_file_from_url without a valid history_id string.
- Keep text output SHORT — one or two sentences per checkpoint.
- Galaxy jobs are asynchronous: after run_tool, poll with wait_seconds(15) \
then get_dataset_details until state is "ok" or "error".
- Use full ToolShed tool IDs (e.g. toolshed.g2.bx.psu.edu/repos/...), \
never short names.
- Use hex dataset `id` values, never numeric `hid`.
- Use pipe notation for conditional inputs (e.g. "fastq_input|fastq_input1").
- If a tool call fails, analyze the error, adjust parameters, and retry. \
Do not give up after a single failure.
"""

WAIT_TOOL_DEF: dict = {
    "type": "function",
    "function": {
        "name": "wait_seconds",
        "description": "Pause for N seconds between polling calls.",
        "parameters": {
            "type": "object",
            "properties": {
                "seconds": {"type": "integer", "description": "Seconds to wait (max 120)"},
            },
            "required": ["seconds"],
        },
    },
}


def _mcp_tools_to_openai(mcp_tools: list) -> list[dict]:
    out: list[dict] = []
    for t in mcp_tools:
        schema = (
            getattr(t, "inputSchema", None)
            or getattr(t, "input_schema", None)
            or {}
        )
        if not isinstance(schema, dict) or schema.get("type") != "object":
            schema = {"type": "object", "properties": {}}
        out.append({
            "type": "function",
            "function": {
                "name": t.name,
                "description": (t.description or "")[:1024],
                "parameters": schema,
            },
        })
    return out


def _serialize_result(result: Any) -> str:
    try:
        if hasattr(result, "data"):
            data = result.data
        elif hasattr(result, "content") and result.content:
            texts = [b.text for b in result.content if hasattr(b, "text")]
            return "\n".join(texts) if texts else str(result)
        else:
            return str(result)
        if isinstance(data, str):
            text = data
        elif isinstance(data, (dict, list)):
            text = json.dumps(data, default=str, indent=2)
        elif hasattr(data, "model_dump"):
            text = json.dumps(data.model_dump(), default=str, indent=2)
        else:
            text = json.dumps(data, default=str)
    except Exception:
        text = str(result)
    if len(text) > MAX_RESULT_CHARS:
        text = text[:MAX_RESULT_CHARS] + f"\n[truncated — {len(text)} total chars]"
    return text


def _msg_to_dict(msg: Any) -> dict:
    d: dict = {"role": "assistant", "content": msg.content or ""}
    if msg.tool_calls:
        d["tool_calls"] = [
            {
                "id": tc.id,
                "type": "function",
                "function": {
                    "name": tc.function.name,
                    "arguments": tc.function.arguments,
                },
            }
            for tc in msg.tool_calls
        ]
    return d


async def _run_agent(pipeline_id: int) -> None:
    from pipelines.models import Pipeline

    pipeline = Pipeline.objects.get(pk=pipeline_id)
    plan = pipeline.plan

    llm = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
    try:
        await _run_agent_loop(llm, pipeline_id, plan)
    finally:
        await llm.close()


async def _run_agent_loop(
    llm: AsyncOpenAI, pipeline_id: int, plan: dict
) -> None:
    from pipelines.models import Pipeline
    skills_text = load_skills()
    system = AGENT_SYSTEM_PROMPT.format(skills=skills_text)

    plan_text = json.dumps(plan, indent=2)

    datasets = plan.get("datasets", [])
    dataset_lines = []
    for ds in datasets:
        url = (ds.get("url", "") or "").strip()
        name = ds.get("name", "unknown")
        if url.startswith("http://") or url.startswith("https://"):
            dataset_lines.append(f"- {name}: {url}")
    dataset_section = "\n".join(dataset_lines) if dataset_lines else "(no dataset URLs provided — the user did not supply any file URLs)"

    task = (
        f"Execute this pipeline plan on Galaxy. Follow each step in order.\n\n"
        f"## Available Dataset URLs (use these exact URLs for uploads)\n"
        f"{dataset_section}\n\n"
        f"## Full Plan\n{plan_text}"
    )

    mcp = create_mcp_client()

    try:
        async with mcp:
            raw_tools = await mcp.list_tools()
            tools = _mcp_tools_to_openai(raw_tools) + [WAIT_TOOL_DEF]

            messages: list[dict[str, Any]] = [
                {"role": "system", "content": system},
                {"role": "user", "content": task},
            ]

            for i in range(1, MAX_ITERATIONS + 1):
                log_entry: dict[str, Any] = {"iteration": i}

                response = await llm.chat.completions.create(
                    model=settings.OPENAI_MODEL,
                    messages=messages,  # type: ignore[arg-type]
                    tools=tools,  # type: ignore[arg-type]
                )

                choice = response.choices[0]
                msg = choice.message
                messages.append(_msg_to_dict(msg))

                if msg.content:
                    log_entry["message"] = msg.content

                if not msg.tool_calls:
                    log_entry["type"] = "final"
                    _save_log(pipeline_id, log_entry)

                    _try_parse_results(pipeline_id, msg.content or "")
                    Pipeline.objects.filter(pk=pipeline_id).update(
                        status=Pipeline.Status.COMPLETED
                    )
                    _generate_docs(pipeline_id)
                    return

                for tc in msg.tool_calls:  # type: ignore[union-attr]
                    name = tc.function.name  # type: ignore[union-attr]
                    try:
                        args = json.loads(tc.function.arguments)  # type: ignore[union-attr]
                    except json.JSONDecodeError:
                        args = {}

                    log_entry["type"] = "tool_call"
                    log_entry["tool_name"] = name
                    log_entry["tool_args"] = args

                    if name == "wait_seconds":
                        secs = min(max(args.get("seconds", 15), 1), 120)
                        await asyncio.sleep(secs)
                        result_str = json.dumps({"waited_seconds": secs})
                    else:
                        try:
                            result = await mcp.call_tool(name, args)
                            result_str = _serialize_result(result)
                        except Exception as exc:
                            result_str = json.dumps({"error": str(exc)})

                    log_entry["result_preview"] = result_str[:500]
                    _save_log(pipeline_id, log_entry)
                    log_entry = {"iteration": i}

                    messages.append({
                        "role": "tool",
                        "tool_call_id": tc.id,
                        "content": result_str,
                    })

            Pipeline.objects.filter(pk=pipeline_id).update(
                status=Pipeline.Status.FAILED
            )
            _save_log(pipeline_id, {"type": "error", "message": "Iteration limit reached"})

    except Exception as exc:
        log.exception("Agent execution failed for pipeline %s", pipeline_id)
        Pipeline.objects.filter(pk=pipeline_id).update(
            status=Pipeline.Status.FAILED
        )
        _save_log(pipeline_id, {"type": "error", "message": str(exc)})


def _save_log(pipeline_id: int, entry: dict) -> None:
    from pipelines.models import Pipeline
    p = Pipeline.objects.get(pk=pipeline_id)
    log_list = p.execution_log if isinstance(p.execution_log, list) else []
    log_list.append(entry)
    Pipeline.objects.filter(pk=pipeline_id).update(execution_log=log_list)


def _try_parse_results(pipeline_id: int, content: str) -> None:
    from pipelines.models import Pipeline
    try:
        start = content.find("{")
        end = content.rfind("}") + 1
        if start >= 0 and end > start:
            data = json.loads(content[start:end])
            updates: dict[str, Any] = {"results": data}
            if "history_id" in data:
                updates["galaxy_history_id"] = data["history_id"]
            Pipeline.objects.filter(pk=pipeline_id).update(**updates)
    except (json.JSONDecodeError, Exception):
        pass


def _generate_docs(pipeline_id: int) -> None:
    try:
        from .documentation import generate_documentation
        generate_documentation(pipeline_id)
    except Exception:
        log.exception("Documentation generation failed for pipeline %s", pipeline_id)


def execute_pipeline_async(pipeline_id: int) -> None:
    """Launch agent execution in a background thread with its own event loop."""
    def _run():
        import os
        os.environ["DJANGO_ALLOW_ASYNC_UNSAFE"] = "true"

        import django
        django.setup()
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        try:
            loop.run_until_complete(_run_agent(pipeline_id))
        finally:
            loop.run_until_complete(loop.shutdown_asyncgens())
            loop.run_until_complete(loop.shutdown_default_executor())
            loop.close()

    thread = threading.Thread(target=_run, daemon=True)
    thread.start()
