#!/usr/bin/env python3
import json
import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REGISTRY_PATH = ROOT / "agent-registry.json"
DIVISIONS_PATH = ROOT / "divisions.json"
WORKFLOW_REGISTRY_PATH = ROOT / "workflow-registry.json"
CAREER_OS_PATH = ROOT / "career-agents.json"
README_PATH = ROOT / "README.md"

BUNDLES_DIR = ROOT / "bundles"
COMPANIES_DIR = ROOT / "companies"
PATHS_DIR = ROOT / "career-paths"
INTELLIGENCE_DIR = ROOT / "intelligence"

SEARCH_INDEX_PATH = ROOT / "search-index.json"
KNOWLEDGE_GRAPH_PATH = ROOT / "knowledge-graph.json"
LLMS_TXT_PATH = ROOT / "llms.txt"
LLMS_FULL_TXT_PATH = ROOT / "llms-full.txt"
CAREER_AGENTS_INDEX_PATH = ROOT / "career-agents-index.json"

# Discoverability Map Paths
AGENT_MAP_PATH = ROOT / "agent-map.json"
WORKFLOW_MAP_PATH = ROOT / "workflow-map.json"
COMPANY_MAP_PATH = ROOT / "company-map.json"
CAREER_PATH_MAP_PATH = ROOT / "career-path-map.json"

def load_json(path):
    if not path.exists():
        return {}
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)

def load_dir_jsons(directory):
    items = []
    if directory.exists():
        for path in sorted(directory.glob("*.json")):
            try:
                with open(path, "r", encoding="utf-8") as f:
                    items.append(json.load(f))
            except Exception as e:
                print(f"Error reading {path}: {e}")
    return items

def compile_career_os(agents, divisions, workflows, bundles, companies, paths, integrations):
    print("Compiling career-agents.json core configuration...")
    
    stats = {
        "agent_count": len(agents),
        "division_count": len(divisions.get("divisions", [])),
        "workflow_count": len(workflows.get("workflows", [])),
        "company_count": len(companies),
        "career_path_count": len(paths),
        "bundle_count": len(bundles),
        "integration_count": len(integrations.get("supported_platforms", []))
    }
    
    career_os_data = {
        "repository": "Career-Agents",
        "name": "Career Agents",
        "version": load_json(ROOT / "package.json")["version"],
        "statistics": stats,
        "agents": agents,
        "divisions": divisions.get("divisions", []),
        "workflows": workflows.get("workflows", []),
        "bundles": bundles,
        "companies": companies,
        "career_paths": paths,
        "integrations": integrations.get("supported_platforms", [])
    }
    
    with open(CAREER_OS_PATH, "w", encoding="utf-8") as f:
        json.dump(career_os_data, f, indent=2)
    print("Compiled and wrote career-agents.json successfully.")

def generate_search_index(agents, divisions, workflows, bundles, companies, paths):
    print("Generating search index...")
    items = []
    
    # 1. Agents
    for a in agents:
        items.append({
            "id": a.get("id"),
            "name": a.get("name"),
            "type": "agent",
            "description": a.get("description"),
            "division": a.get("division"),
            "tags": a.get("tags", []),
            "skills": a.get("skills", []),
            "companies": a.get("companies", [])
        })
        
    # 2. Divisions
    for d in divisions.get("divisions", []):
        items.append({
            "id": d.get("division"),
            "name": d.get("name"),
            "type": "division",
            "description": d.get("description"),
            "tags": [],
            "skills": [],
            "companies": []
        })
        
    # 3. Workflows
    for w in workflows.get("workflows", []):
        items.append({
            "id": w.get("id"),
            "name": w.get("name"),
            "type": "workflow",
            "description": w.get("description"),
            "division": w.get("category"),
            "tags": [],
            "skills": [],
            "companies": []
        })
        
    # 4. Bundles
    for b in bundles:
        items.append({
            "id": b.get("id"),
            "name": b.get("name"),
            "type": "bundle",
            "description": b.get("description"),
            "tags": [],
            "skills": b.get("skills", []),
            "companies": b.get("companies", [])
        })

    # 5. Career Paths
    for p in paths:
        items.append({
            "id": p.get("id"),
            "name": p.get("name"),
            "type": "career-path",
            "description": p.get("description"),
            "tags": [],
            "skills": p.get("core_skills", []),
            "companies": []
        })
        
    # 6. Companies
    for c in companies:
        items.append({
            "id": c.get("id"),
            "name": c.get("name"),
            "type": "company",
            "description": c.get("name") + " interview preparation track.",
            "tags": [],
            "skills": c.get("skills", []),
            "companies": []
        })
        
    with open(SEARCH_INDEX_PATH, "w", encoding="utf-8") as f:
        json.dump({"items": items, "version": "1.0.0", "total": len(items)}, f, indent=2)
    print(f"Generated search-index.json with {len(items)} items.")

def validate_agents(agents):
    """Pre-flight check: fail fast with actionable errors if any agent has a missing division."""
    errors = []
    for a in agents:
        aid = a.get("id", "<missing-id>")
        div = a.get("division")
        if div is None:
            errors.append(f'  ERROR: Agent "{aid}" has a null division assignment.')
        elif not isinstance(div, str):
            errors.append(f'  ERROR: Agent "{aid}" has a non-string division value: {repr(div)}')
        elif div.strip() == "":
            errors.append(f'  ERROR: Agent "{aid}" has an empty division assignment.')
    if errors:
        print("\n[generate-data.py] DIVISION INTEGRITY FAILURES DETECTED:")
        for e in errors:
            print(e)
        print(f"\nTotal failures: {len(errors)}")
        print("Fix the division field in agent-registry.json for the agents listed above, then re-run.\n")
        raise SystemExit(1)
    print(f"Division integrity check passed: all {len(agents)} agents have valid division assignments.")

def generate_knowledge_graph(agents, divisions, workflows, bundles, companies, paths):
    print("Generating expanded knowledge graph...")
    nodes = []
    edges = []
    
    node_ids = set()
    
    def add_node(nid, name, ntype):
        if nid not in node_ids:
            nodes.append({"id": nid, "name": name, "type": ntype})
            node_ids.add(nid)
            
    def add_edge(src, tgt, rel):
        edges.append({"source": src, "target": tgt, "relation": rel})

    # Add divisions nodes
    for d in divisions.get("divisions", []):
        div_id = d.get("division")
        div_name = d.get("name")
        if div_id and isinstance(div_id, str) and div_id.strip():
            add_node(div_id, div_name or div_id.capitalize(), "division")
        else:
            print(f"  WARNING: Division entry missing 'division' field: {repr(d)} — skipping.")
        
    # Add agents nodes and division edges
    for a in agents:
        aid = a.get("id")
        div = a.get("division")
        add_node(aid, a.get("name"), "agent")
        if div and isinstance(div, str) and div.strip():
            add_node(div, div.capitalize(), "division")
            add_edge(aid, div, "belongs_to_division")
        else:
            print(f"  WARNING: Agent '{aid}' has invalid division {repr(div)} — skipping division edge.")
        
        # Add skills and skill edges
        for skill in a.get("skills", []):
            skill_id = "skill-" + skill.lower().replace(" ", "-")
            add_node(skill_id, skill, "skill")
            add_edge(aid, skill_id, "requires_skill")
            
        # Add company edges
        for company in a.get("companies", []):
            comp_id = company.lower()
            add_node(comp_id, company, "company")
            add_edge(aid, comp_id, "relevant_to_company")
            
        # Add related agent edges
        for related in a.get("related_agents", []):
            add_edge(aid, related, "related_to_agent")

    # Add workflows nodes and recommended agent edges
    for w in workflows.get("workflows", []):
        wid = w.get("id")
        add_node(wid, w.get("name"), "workflow")
        for r_agent in w.get("recommended_agents", []):
            add_edge(wid, r_agent, "recommends_agent")

    # Add bundles nodes and edges
    for b in bundles:
        bid = b.get("id")
        add_node(bid, b.get("name"), "bundle")
        for agent in b.get("agents", []):
            add_edge(bid, agent, "includes_agent")
        for wf in b.get("workflows", []):
            add_edge(bid, wf, "includes_workflow")
        for cp in b.get("career_paths", []):
            add_edge(bid, "path-" + cp, "includes_path")
        for comp in b.get("companies", []):
            comp_id = comp.lower()
            add_node(comp_id, comp, "company")
            add_edge(bid, comp_id, "includes_company")
        for skill in b.get("skills", []):
            skill_id = "skill-" + skill.lower().replace(" ", "-")
            add_node(skill_id, skill, "skill")
            add_edge(bid, skill_id, "includes_skill")

    # Add career path nodes and mapping edges. Path ids are namespaced (like skills)
    # because some of them are also agent ids, e.g. "devops-engineer".
    for p in paths:
        pid = "path-" + p.get("id")
        add_node(pid, p.get("name"), "career-path")
        for skill in p.get("core_skills", []):
            skill_id = "skill-" + skill.lower().replace(" ", "-")
            add_node(skill_id, skill, "skill")
            add_edge(pid, skill_id, "requires_skill")
        for div in p.get("recommended_divisions", []):
            if div and isinstance(div, str) and div.strip():
                add_node(div, div.capitalize(), "division")
                add_edge(pid, div, "uses_division")
            else:
                print(f"  WARNING: Career path '{p.get('id')}' has invalid recommended_division {repr(div)} — skipping.")
        for agent in p.get("recommended_agents", []):
            add_edge(pid, agent, "uses_agent")
        for wf in p.get("recommended_workflows", []):
            add_edge(pid, wf, "uses_workflow")

    # Add companies nodes and mappings
    for c in companies:
        cid = c.get("id")
        add_node(cid, c.get("name"), "company")
        for agent in c.get("agents", []):
            add_edge(cid, agent, "requires_agent")
        for wf in c.get("workflows", []):
            add_edge(cid, wf, "requires_workflow")
        for skill in c.get("skills", []):
            skill_id = "skill-" + skill.lower().replace(" ", "-")
            add_node(skill_id, skill, "skill")
            add_edge(cid, skill_id, "requires_skill")

    with open(KNOWLEDGE_GRAPH_PATH, "w", encoding="utf-8") as f:
        json.dump({"nodes": nodes, "edges": edges, "version": "1.1.0"}, f, indent=2)
    print(f"Generated expanded knowledge-graph.json with {len(nodes)} nodes and {len(edges)} edges.")

def generate_discoverability_maps(agents, workflows, companies, paths):
    print("Generating discoverability maps...")
    
    # 1. Agent Map
    agent_map = {}
    for a in agents:
        agent_map[a.get("id")] = {
            "name": a.get("name"),
            "filename": a.get("filename"),
            "vibe": a.get("vibe"),
            "difficulty": a.get("difficulty"),
            "experience_level": a.get("experience_level")
        }
    with open(AGENT_MAP_PATH, "w", encoding="utf-8") as f:
        json.dump(agent_map, f, indent=2)
        
    # 2. Workflow Map
    workflow_map = {}
    for w in workflows.get("workflows", []):
        workflow_map[w.get("id")] = {
            "name": w.get("name"),
            "filename": w.get("filename"),
            "category": w.get("category")
        }
    with open(WORKFLOW_MAP_PATH, "w", encoding="utf-8") as f:
        json.dump(workflow_map, f, indent=2)

    # 3. Company Map
    company_map = {}
    for c in companies:
        company_map[c.get("id")] = {
            "name": c.get("name"),
            "agents": c.get("agents", []),
            "workflows": c.get("workflows", []),
            "skills": c.get("skills", [])
        }
    with open(COMPANY_MAP_PATH, "w", encoding="utf-8") as f:
        json.dump(company_map, f, indent=2)

    # 4. Career Path Map
    path_map = {}
    for p in paths:
        path_map[p.get("id")] = {
            "name": p.get("name"),
            "skills": p.get("core_skills", []),
            "agents": p.get("recommended_agents", [])
        }
    with open(CAREER_PATH_MAP_PATH, "w", encoding="utf-8") as f:
        json.dump(path_map, f, indent=2)
        
    print("Discoverability maps generated successfully.")

def generate_llm_indexes(agents, workflows, companies, paths, bundles):
    print("Generating LLM indexes...")
    
    # 1. llms.txt (brief catalog following llmstxt.org standard)
    txt_content = []
    txt_content.append("# Career-Agents LLM Discovery Catalog")
    txt_content.append("This file contains the map of available agents, operational workflows, company tracks, and career paths for automated tools and AI clients.")
    txt_content.append("")
    txt_content.append("## Agents Roster")
    for a in agents:
        txt_content.append(f"- {a.get('name')} (ID: {a.get('id')} | Path: {a.get('filename')})")
        txt_content.append(f"  Description: {a.get('description')}")
        txt_content.append(f"  Stage: {a.get('career_stage')} | Level: {a.get('experience_level')} | Industry: {a.get('industry')}")
        txt_content.append(f"  Skills: {', '.join(a.get('skills', []))}")
        txt_content.append("")

    txt_content.append("## Workflows Roster")
    for w in workflows.get("workflows", []):
        txt_content.append(f"- {w.get('name')} (ID: {w.get('id')} | Path: {w.get('filename')})")
        txt_content.append(f"  Description: {w.get('description')}")
        txt_content.append(f"  Category: {w.get('category')}")
        txt_content.append(f"  Prerequisites: {', '.join(w.get('prerequisites', []))}")
        txt_content.append("")

    txt_content.append("## Company Tracks")
    for c in companies:
        txt_content.append(f"- {c.get('name')} (ID: {c.get('id')})")
        txt_content.append(f"  Skills: {', '.join(c.get('skills', []))}")
        txt_content.append(f"  Agents: {', '.join(c.get('agents', []))}")
        txt_content.append("")

    txt_content.append("## Career Paths")
    for p in paths:
        txt_content.append(f"- {p.get('name')} (ID: {p.get('id')})")
        txt_content.append(f"  Description: {p.get('description')}")
        txt_content.append(f"  Core Skills: {', '.join(p.get('core_skills', []))}")
        txt_content.append("")
        
    with open(LLMS_TXT_PATH, "w", encoding="utf-8") as f:
        f.write("\n".join(txt_content))
    print("Generated llms.txt")

    # 2. llms-full.txt (complete concatenated prompts & manifests, every prompt)
    full_content = []
    full_content.append("# Career-Agents Full Prompt Manifest")
    full_content.append("This document bundles the complete details, prompt rules, workflows, company tracks, and career path schemas.")
    full_content.append("")

    # Section A: Specialized Agents
    full_content.append("============================================================")
    full_content.append("SECTION 1: AGENTS")
    full_content.append("============================================================")
    full_content.append("")

    for a in agents:
        full_content.append("="*60)
        full_content.append(f"AGENT: {a.get('name')} ({a.get('id')})")
        full_content.append(f"Path: {a.get('filename')}")
        full_content.append(f"Vibe: {a.get('vibe')}")
        full_content.append(f"Description: {a.get('description')}")
        full_content.append("="*60)
        
        agent_file_path = ROOT / a.get("filename")
        if agent_file_path.exists():
            full_content.append(agent_file_path.read_text(encoding="utf-8"))
        else:
            full_content.append("[Content Missing]")
        full_content.append("\n\n")

    # Section B: Operational Workflows
    full_content.append("============================================================")
    full_content.append("SECTION 2: OPERATIONAL WORKFLOW GUIDES")
    full_content.append("============================================================")
    full_content.append("")

    for w in workflows.get("workflows", []):
        wf_path = ROOT / w.get("filename")
        full_content.append("="*60)
        full_content.append(f"WORKFLOW: {w.get('name')} ({w.get('id')})")
        full_content.append(f"Path: {w.get('filename')}")
        full_content.append(f"Category: {w.get('category')}")
        full_content.append(f"Description: {w.get('description')}")
        full_content.append("="*60)
        if wf_path.exists():
            full_content.append(wf_path.read_text(encoding="utf-8"))
        else:
            full_content.append("[Workflow File Missing]")
        full_content.append("\n\n")

    # Section C: Company Interview Tracks
    full_content.append("============================================================")
    full_content.append("SECTION 3: COMPANY INTERVIEW PREPARATION TRACKS")
    full_content.append("============================================================")
    full_content.append("")

    for c in companies:
        full_content.append("="*60)
        full_content.append(f"COMPANY TRACK: {c.get('name')} ({c.get('id')})")
        full_content.append("="*60)
        full_content.append(json.dumps(c, indent=2))
        full_content.append("\n\n")

    # Section D: Career Paths & Skill Blueprints
    full_content.append("============================================================")
    full_content.append("SECTION 4: CAREER PATHS & SKILL BLUEPRINTS")
    full_content.append("============================================================")
    full_content.append("")

    for p in paths:
        full_content.append("="*60)
        full_content.append(f"CAREER PATH: {p.get('name')} ({p.get('id')})")
        full_content.append("="*60)
        full_content.append(json.dumps(p, indent=2))
        full_content.append("\n\n")

    # Section E: Intelligence Bundles
    full_content.append("============================================================")
    full_content.append("SECTION 5: INTELLIGENCE BUNDLES")
    full_content.append("============================================================")
    full_content.append("")

    for b in bundles:
        full_content.append("="*60)
        full_content.append(f"BUNDLE: {b.get('name')} ({b.get('id')})")
        full_content.append("="*60)
        full_content.append(json.dumps(b, indent=2))
        full_content.append("\n\n")

    with open(LLMS_FULL_TXT_PATH, "w", encoding="utf-8") as f:
        f.write("\n".join(full_content))
    
    # Also sync to apps/web/public/llms-full.txt and apps/web/public/llms.txt
    public_dir = ROOT / "apps" / "web" / "public"
    if public_dir.exists():
        with open(public_dir / "llms-full.txt", "w", encoding="utf-8") as f:
            f.write("\n".join(full_content))
        with open(public_dir / "llms.txt", "w", encoding="utf-8") as f:
            f.write("\n".join(txt_content))
            
    print(f"Generated llms-full.txt ({len(full_content)} blocks / every prompt)")

    # 3. career-agents-index.json
    index_meta = {
        "repository": "Career-Agents",
        "name": "The Career Agents Index",
        "total_agents": len(agents),
        "total_workflows": len(workflows.get("workflows", [])),
        "agents": [
            {
                "id": a.get("id"),
                "name": a.get("name"),
                "filename": a.get("filename"),
                "description": a.get("description"),
                "division": a.get("division"),
                "skills": a.get("skills", []),
                "experience_level": a.get("experience_level"),
                "difficulty": a.get("difficulty"),
                "career_stage": a.get("career_stage")
            } for a in agents
        ]
    }
    with open(CAREER_AGENTS_INDEX_PATH, "w", encoding="utf-8") as f:
        json.dump(index_meta, f, indent=2)
    print("Generated career-agents-index.json")

def build_readme(agents, divisions, workflows, companies, paths):
    """README.md. Numbers and the division table come from the registries, so they are always right."""
    print("Generating README.md...")
    package = load_json(ROOT / "package.json")
    tools = len(load_json(ROOT / "mcp" / "tools.json"))
    problems = len(re.findall(r'^    slug: "', (ROOT / "apps" / "web" / "src" / "data" / "problems.ts").read_text(encoding="utf-8"), re.M))
    rows = []
    for division in divisions.get("divisions", []):
        own = [agent for agent in agents if agent.get("division") == division.get("division")]
        examples = ", ".join(f"[{agent['name']}](./{agent['filename']})" for agent in own[:3])
        rows.append(f"| {division['name']} | {len(own)} | {examples} |")

    readme = f"""<!-- Written by scripts/generate-data.py. Change the template there, then run: npm run generate -->

<p align="center"><img src="./branding/logo.svg" width="72" height="72" alt=""></p>

<h1 align="center">Career Agents</h1>

<p align="center">Open source tools and {len(agents)} specialist AI agents for your whole job search:<br>resume, live job openings, interviews and applications.</p>

<p align="center">
  <a href="https://karthikrshet.github.io/Career-Agents/"><strong>Have your resume marked</strong></a> ·
  <a href="./docs/CLI.md">Command line</a> ·
  <a href="./docs/MCP.md">MCP server</a> ·
  <a href="./docs/README.md">Docs</a>
</p>

<p align="center">
  <a href="https://github.com/karthikrshet/Career-Agents/actions/workflows/ci.yml"><img src="https://github.com/karthikrshet/Career-Agents/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://www.npmjs.com/package/career-agents"><img src="https://img.shields.io/npm/v/career-agents" alt="npm version"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license"></a>
</p>

![A job search on the website: one opening is selected, with the skills the resume has and the one it is missing](./docs/images/jobs.png)

## What it does

- **Resume:** scores it with checks you can read in the code, shows which lines are weak and how to fix them, and exports PDF, Word, LaTeX and more.
- **Jobs:** searches Remotive, Arbeitnow, RemoteOK, Himalayas and the career pages of any company on Greenhouse, Lever, Ashby, Workable or SmartRecruiters. Each job is compared with your resume.
- **Applications:** a board for every application, with reminders to follow up, and drafts for cover letters and messages.
- **Interviews:** written and voice practice with feedback, guides for {len(companies)} companies, and {problems} coding problems whose tests really run.
- **Profiles:** checks your GitHub and LinkedIn profiles.
- **Agents:** {len(agents)} prompts in {len(divisions.get("divisions", []))} areas. Chat with them, or add them to Claude Code, Cursor, Codex, Copilot and others.

**It does not make things up.** Jobs come from live sources. When a fact is missing you get a `[placeholder]`, not an invented number. When the AI adds a number that was not in your resume, you get a warning.

## Start

**In your browser:** [karthikrshet.github.io/Career-Agents](https://karthikrshet.github.io/Career-Agents/) marks your resume line by line, compares it with a job posting, and lets you copy all agents. It has no server, so nothing is uploaded.

**The full website**, with live jobs, applications and interviews, runs on your own computer: `docker build -t career-agents .`, then `docker run -p 3000:3000 career-agents`, and open http://localhost:3000. No account is needed. Your data stays in your browser.

**Command line**, with Node.js 22 or newer and Git:

```bash
npx github:karthikrshet/Career-Agents resume save resume.pdf
npx github:karthikrshet/Career-Agents review resume.pdf
npx github:karthikrshet/Career-Agents pipeline search "backend engineer" --remote
```

**In Claude, Cursor, VS Code and other AI apps**, as an MCP server with {tools} tools:

```bash
claude mcp add career-agents -- npx -y github:karthikrshet/Career-Agents mcp
```

The [MCP guide](./docs/MCP.md) has the setup for other apps.

**One agent in your coding assistant:**

```bash
npx github:karthikrshet/Career-Agents use rag-architect claude-code
```

**In your own code:**

```js
import {{ matchResumeToJob, searchJobs }} from 'career-agents';
```

There is also a [browser extension](./apps/chrome-extension/README.md) that reads the job posting you are looking at, and a [VS Code extension](./vscode-extension/README.md).

AI is optional. Scores, job search, exports and coding tests work without it. For chat and rewrites, use your own key from [one of 14 providers](./docs/CONFIGURATION.md), or a model on your computer with Ollama or LM Studio.

## Agents

| Area | Agents | For example |
| --- | ---: | --- |
{chr(10).join(rows)}

[See all of them](./docs/AGENTS.md). There are also {len(workflows.get("workflows", []))} step-by-step [workflows](./workflows) and {len(paths)} [career paths](./career-paths).

## Run your own

```bash
git clone https://github.com/karthikrshet/Career-Agents.git
cd Career-Agents/apps/web
npm install
npm run dev
```

It works without any setting. The [deployment guide](./docs/DEPLOYMENT.md) covers Vercel, Docker, accounts and shared AI.

## Contribute

Agents, fixes and bug reports are welcome. Star this repository first, then start with [Contributing](./CONTRIBUTING.md), and see how the project is built in [Architecture](./docs/ARCHITECTURE.md). Please also follow the author, [karthikrshet](https://github.com/karthikrshet), to see new projects and updates. Report security problems [privately](./SECURITY.md).

Made by [Karthik Rajesh Shet](https://karthikshet.com) and [contributors](https://github.com/karthikrshet/Career-Agents/graphs/contributors). [MIT license](./LICENSE). Version {package["version"]}: [what is new](./CHANGELOG.md).

Career Agents is not connected to the companies its guides describe.
"""
    with open(README_PATH, "w", encoding="utf-8", newline="\n") as f:
        f.write(readme)

def main():
    agents_data = load_json(REGISTRY_PATH)
    divisions_data = load_json(DIVISIONS_PATH)
    workflows_data = load_json(WORKFLOW_REGISTRY_PATH)
    tools_data = load_json(ROOT / "tools.json")
    
    # Load subregistries dynamically
    bundles = load_dir_jsons(BUNDLES_DIR)
    companies = load_dir_jsons(COMPANIES_DIR)
    paths = load_dir_jsons(PATHS_DIR)
    
    agents = agents_data.get("agents", [])
    
    compile_career_os(agents, divisions_data, workflows_data, bundles, companies, paths, tools_data)
    generate_search_index(agents, divisions_data, workflows_data, bundles, companies, paths)
    validate_agents(agents)
    generate_knowledge_graph(agents, divisions_data, workflows_data, bundles, companies, paths)
    generate_discoverability_maps(agents, workflows_data, companies, paths)
    generate_llm_indexes(agents, workflows_data, companies, paths, bundles)
    build_readme(agents, divisions_data, workflows_data, companies, paths)
    print("All Career Agents databases generated successfully!")

if __name__ == "__main__":
    main()
