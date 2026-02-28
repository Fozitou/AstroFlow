# AstroFlow

**AI-driven bioinformatics pipeline prototyping on Galaxy.**

AstroFlow is a full-stack web application that enables researchers to rapidly prototype, test, and iterate on bioinformatics pipelines by combining natural language intent with the Galaxy platform's computational infrastructure. Users describe their analysis goals in plain English, and AstroFlow's AI agent plans, constructs, executes, monitors, and documents the entire pipeline — producing publication-ready methodology alongside the scientific results.

---

## Why AstroFlow?

Bioinformatics pipelines require deep knowledge of tool ecosystems, parameter tuning, data formats, and execution environments. Galaxy already democratized access to these tools through its web interface, but assembling a pipeline still demands familiarity with hundreds of available tools and their interdependencies.

AstroFlow bridges this gap by introducing an **AI agent layer** on top of Galaxy:

- **Natural language to pipeline**: Describe what you want to analyze, upload your data or reference papers, and the system translates intent into an executable Galaxy pipeline.
- **Transparent planning**: The AI generates a structured execution plan that the user reviews and approves before anything runs — no black-box automation.
- **Real-time execution visibility**: Every tool invocation, parameter choice, and intermediate result is streamed live to the user interface.
- **Automatic documentation**: After execution, AstroFlow generates a Materials and Methods section suitable for inclusion in a research paper, with proper tool citations.

---

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                    Frontend (React)                 │
│          Vite · Tailwind CSS v4 · shadcn/ui         │
│                                                     │
│  Landing → Plan Review → Execution → Results        │
└────────────────────────┬────────────────────────────┘
                         │ REST API + SSE
┌────────────────────────┴─────────────────────────────┐
│                  Backend (Django)                    │
│       Django REST Framework · Token Auth · ASGI      │
│                                                      │
│  Planning Service ─── OpenAI (structured planning)   │
│  Agent Service ────── OpenAI (function calling)      │
│  Monitor Service ──── Galaxy API (dataset download)  │
│  Documentation ────── OpenAI (methods generation)    │
└────────────────────────┬─────────────────────────────┘
                         │ Galaxy MCP (Model Context Protocol)
┌────────────────────────┴─────────────────────────────┐
│                   Galaxy Platform                    │
│           usegalaxy.org (or any Galaxy instance)     │
│                                                      │
│  Tool execution · Dataset management · Histories     │
│  FastQC · BWA · SAMtools · 1000+ bioinformatics tools│
└──────────────────────────────────────────────────────┘
```

### Built on Galaxy

[Galaxy](https://galaxyproject.org/) is an open-source, web-based platform for accessible, reproducible, and transparent computational biomedical research. AstroFlow does not replace Galaxy — it provides an AI-powered conversational interface that orchestrates Galaxy's existing tools, datasets, and execution infrastructure.

### Galaxy MCP Integration

AstroFlow communicates with Galaxy through the [Galaxy MCP (Model Context Protocol)](https://github.com/galaxyproject/galaxy-mcp) server, which exposes Galaxy's capabilities as structured tool definitions that LLMs can invoke. This includes:

- **Connecting** to a Galaxy instance with API credentials
- **Creating histories** for organizing analysis runs
- **Uploading datasets** from URLs into Galaxy
- **Searching and discovering tools** in the Galaxy ToolShed
- **Running tools** with specific parameters and inputs
- **Monitoring job status** and retrieving outputs

The MCP layer is launched as a subprocess via `uvx` (UvxStdioTransport from FastMCP), with Galaxy credentials injected from environment variables — no credentials are ever passed to the LLM.

### Galaxy Skills

[Galaxy Skills](https://github.com/galaxyproject/galaxy-skills) provide high-level knowledge bases as markdown documents that are included in the LLM's context. These skills teach the AI agent about Galaxy-specific patterns, tool naming conventions, input formats, and best practices — enabling it to make informed decisions about tool selection and parameterization.

---

## How It Works

### 1. Prompt & Upload

The user describes their analysis goal in natural language and optionally uploads reference documents (PDFs, images, notes). Everything is submitted in a single action.

### 2. AI Planning

An LLM (OpenAI) receives the user's intent along with Galaxy Skills context, extracts the scientific goal, identifies required datasets and processing steps, maps them to Galaxy tools, and produces a structured execution plan with clear steps, inputs, and outputs.

### 3. Plan Review

The plan is displayed for the user to review. They can approve it to proceed to execution, or decline it to return to the prompt and refine their request.

### 4. Agent Execution

Once approved, an AI agent takes the structured plan and executes it step-by-step on Galaxy through MCP tool calls:

- Connects to Galaxy
- Creates a dedicated analysis history
- Uploads datasets from provided URLs
- Discovers and configures the right tools
- Runs each tool with appropriate parameters
- Polls for job completion

Every action is streamed in real time to the UI.

### 5. Results & Visualization

After execution completes, output datasets are displayed with:

- Download links for all produced files
- In-browser previews for HTML reports (e.g., FastQC), images, and text-based formats (FASTA, VCF, BED, CSV, etc.)
- Direct link to the Galaxy history for full inspection

### 6. Documentation Generation

AstroFlow automatically generates a **Materials and Methods** section written in formal scientific prose, structured with:

- Data Acquisition
- Quality Control
- Data Processing and Analysis
- Computational Environment
- References (with proper tool citations)

The documentation is viewable as rendered markdown or raw text, and downloadable as a `.md` file.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 18, Vite, Tailwind CSS v4, shadcn/ui, Lucide icons, react-markdown |
| **Backend** | Django 5, Django REST Framework, ASGI (uvicorn), Token authentication |
| **AI** | OpenAI API (gpt-4o-mini), function calling for tool invocation |
| **Galaxy Integration** | Galaxy MCP (FastMCP client, UvxStdioTransport), Galaxy REST API |
| **Knowledge** | Galaxy Skills (markdown-based tool knowledge for LLM context) |
| **Real-time** | Server-Sent Events (SSE) for live execution streaming |
| **Database** | SQLite (prototyping) |

---

## Getting Started

### Prerequisites

- Python 3.11+
- Node.js 18+
- npm or pnpm
- A Galaxy account with an API key (get one at [usegalaxy.org](https://usegalaxy.org/) → User → Preferences → Manage API Key)
- An OpenAI API key

### 1. Clone the repository

```bash
git clone <repo-url>
cd Galaxy
```

### 2. Configure environment

Copy the example environment file and fill in your credentials:

```bash
cp .env.example .env
```

Edit `.env` with your API keys:

```
GALAXY_URL=https://usegalaxy.org/
GALAXY_API_KEY=your_galaxy_api_key
OPENAI_API_KEY=your_openai_api_key
OPENAI_MODEL=gpt-4o-mini
```

### 3. Backend setup

```bash
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

pip install -r backend/requirements.txt

cd backend
python manage.py migrate
cd ..
```

### 4. Frontend setup

```bash
cd frontend
npm install
cd ..
```

### 5. Run the application

Start both servers (in separate terminals):

```bash
# Terminal 1 — Backend (ASGI)
cd backend
python -m uvicorn backend.asgi:application --host 0.0.0.0 --port 8000 --reload

# Terminal 2 — Frontend (Vite dev server)
cd frontend
npx vite --port 5173
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

### 6. Create an account and start prototyping

Register a new account through the UI, then describe a bioinformatics analysis (e.g., "Run FastQC quality control on this FASTA file: https://...") and follow the guided workflow.

---

## Project Structure

```
├── .env.example           # Environment variable template
├── .gitignore
├── README.md
├── backend/               # Django backend
│   ├── accounts/          # User authentication (register, login, token)
│   ├── backend/           # Django project settings, ASGI config, URLs
│   ├── pipelines/         # Core app
│   │   ├── models.py      # Pipeline and PipelineFile models
│   │   ├── views.py       # REST endpoints, SSE streaming, dataset download
│   │   ├── serializers.py # DRF serializers
│   │   ├── urls.py        # API routing
│   │   └── services/      # Business logic
│   │       ├── planning.py       # LLM-driven plan generation
│   │       ├── agent.py          # MCP agent execution engine
│   │       ├── monitor.py        # Galaxy dataset download
│   │       ├── documentation.py  # Methods section generation
│   │       ├── skills.py         # Galaxy Skills loader
│   │       └── mcp_client.py     # FastMCP client factory
│   ├── requirements.txt
│   └── manage.py
├── frontend/              # React frontend
│   ├── src/app/
│   │   ├── pages/         # Landing, Login, PlanReview, Execution, Results
│   │   ├── api/client.ts  # API client
│   │   ├── store/auth.tsx # Auth context
│   │   ├── routes.ts      # React Router config
│   │   └── App.tsx        # Root component
│   ├── index.html
│   ├── vite.config.ts
│   └── package.json
└── skills/                # Galaxy Skills (markdown knowledge bases)
```

---

## How AI Improves Bioinformatics Research

Traditional bioinformatics workflows require researchers to:

1. **Know which tools exist** among thousands in the Galaxy ToolShed
2. **Understand parameter semantics** for each tool's inputs
3. **Handle data format conversions** between pipeline steps
4. **Monitor asynchronous jobs** and diagnose failures
5. **Document their methodology** with proper citations

AstroFlow automates all of these through AI:

- **Tool discovery**: The agent searches Galaxy's tool registry and reads tool schemas to understand input requirements, eliminating the need for manual tool hunting.
- **Intelligent parameterization**: By combining the user's scientific intent with Galaxy Skills knowledge, the agent selects appropriate parameters rather than blindly using defaults.
- **Error recovery**: When a tool call fails, the agent analyzes the error, adjusts parameters, and retries — mimicking how an experienced bioinformatician would debug a pipeline.
- **Automated documentation**: Instead of manually writing methods sections, the AI generates publication-ready prose with accurate tool versions and citations, reducing post-analysis labor.

This approach does not replace scientific judgment — the user reviews and approves every plan before execution. The AI handles the mechanical complexity of pipeline construction while the researcher retains control over the scientific direction.

---

## License

This project is for research and educational purposes. Galaxy is licensed under the [Academic Free License](https://github.com/galaxyproject/galaxy/blob/dev/LICENSE.txt). Galaxy MCP and Galaxy Skills are part of the [Galaxy Project](https://galaxyproject.org/).
