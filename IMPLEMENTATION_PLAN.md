# TalentPilot — Implementation Plan

> An intelligent, agentic Slack companion that transforms the chaos of job hunting into a streamlined, asynchronous workflow inside Slack.

---

## 1. Architecture Overview

```mermaid
graph TD
    subgraph "Slack Workspace"
        U[User] -->|DM / mention| SA[Slack App<br/>TalentPilot Bot]
        SA -->|Threaded reply| U
        SA -->|Block Kit buttons| U
        JC[#job-listings channel] -->|External feed ingestion| SA
    end

    subgraph "Backend - Node.js / Bolt"
        SA <-->|Socket Mode| BOLT[Slack Bolt App]
        BOLT --> AST[Assistant Handler<br/>thread_started / user_message]
        BOLT --> ACT[Action Handler<br/>Block Kit button clicks]
        BOLT --> EVT[Event Handler<br/>file_shared / app_mention]
        BOLT --> SEARCH[Search Module<br/>search.messages / RTS API]
    end

    subgraph "AI Layer"
        AST --> LLM[LLM Service<br/>OpenAI / Anthropic]
        ACT --> MCP[MCP Server<br/>Cover Letter + Tracker]
    end

    subgraph "External Services"
        MCP --> DB[(Application Tracker DB<br/>PostgreSQL / Supabase)]
        LLM --> RESUME[Resume Parser<br/>pdf-parse / docx]
    end
```

### How It Works – End-to-End

| Step | Actor | Detail |
|------|-------|--------|
| **1** | User | Drops resume PDF into a DM with TalentPilot |
| **2** | Bolt `file_shared` | Downloads the file, extracts text, stores parsed profile |
| **3** | LLM | Evaluates resume against rubrics → threaded critique |
| **4** | User | Says *"Find me jobs"* or clicks a suggested prompt |
| **5** | Search Module | Queries `#job-listings` via `search.messages` / RTS API |
| **6** | Bolt | Returns matched listings as Block Kit cards with **Apply** button |
| **7** | User | Clicks **Apply** on a card |
| **8** | MCP Server | Drafts hyper-tailored cover letter via LLM, logs entry to DB |
| **9** | Bolt | Posts confirmation + cover letter preview back in thread |

---

## 2. Technology Stack

| Layer | Technology | Rationale |
|-------|-----------|-----------|
| **Slack Interface** | `@slack/bolt` (JS/TS) | Official framework; first-class `Assistant` class, Block Kit, Socket Mode |
| **Runtime** | Node.js 20 LTS | Async-first, excellent Slack SDK support |
| **Language** | TypeScript | Type safety across Slack payloads, MCP schemas, DB models |
| **LLM Provider** | OpenAI (`gpt-4o`) / Anthropic Claude | Resume critique, cover letter generation |
| **MCP Server** | `@modelcontextprotocol/sdk` | Standard protocol for tool exposure to the agent |
| **Database** | PostgreSQL (via Supabase or local) | Application tracking, user profiles |
| **ORM** | Drizzle ORM | Lightweight, TypeScript-native |
| **File Parsing** | `pdf-parse`, `mammoth` (docx) | Resume text extraction |
| **Dev Tooling** | `tsx`, `dotenv`, `vitest` | Fast dev loop, testing |
| **Deployment** | Docker → Railway / Render / EC2 | Socket Mode = no public URL needed in dev |

---

## 3. Project Structure

```
talentpilot/
├── package.json
├── tsconfig.json
├── .env                          # Secrets (never committed)
├── .env.example                  # Template for secrets
├── drizzle.config.ts             # DB migration config
├── docker-compose.yml            # Local Postgres + app
│
├── src/
│   ├── index.ts                  # Entrypoint – initialise Bolt app
│   ├── config.ts                 # Env var loader & validation
│   │
│   ├── slack/
│   │   ├── assistant.ts          # Assistant class (thread_started, user_message)
│   │   ├── events.ts             # file_shared, app_mention listeners
│   │   ├── actions.ts            # Block Kit button action handlers
│   │   └── blocks.ts             # Block Kit JSON builders (cards, modals)
│   │
│   ├── services/
│   │   ├── resume/
│   │   │   ├── parser.ts         # PDF/DOCX → plain text
│   │   │   ├── analyzer.ts       # LLM-powered resume critique
│   │   │   └── profile.ts        # Skill extraction & profile builder
│   │   │
│   │   ├── search/
│   │   │   ├── jobMatcher.ts     # Query builder for search.messages / RTS
│   │   │   └── rankResults.ts    # Score & rank matched listings
│   │   │
│   │   └── llm/
│   │       ├── client.ts         # LLM provider abstraction
│   │       ├── prompts.ts        # System prompts & templates
│   │       └── coverLetter.ts    # Cover letter generation pipeline
│   │
│   ├── mcp/
│   │   ├── server.ts             # MCP server definition & tool registration
│   │   ├── tools/
│   │   │   ├── generateCoverLetter.ts   # MCP tool: draft cover letter
│   │   │   └── logApplication.ts        # MCP tool: write to tracker DB
│   │   └── transport.ts          # Stdio / SSE transport setup
│   │
│   ├── db/
│   │   ├── schema.ts             # Drizzle schema (users, applications, profiles)
│   │   ├── migrate.ts            # Migration runner
│   │   └── client.ts             # DB connection singleton
│   │
│   └── utils/
│       ├── logger.ts             # Structured logging (pino)
│       └── errors.ts             # Centralised error types
│
├── tests/
│   ├── resume.test.ts
│   ├── search.test.ts
│   ├── mcp.test.ts
│   └── actions.test.ts
│
└── scripts/
    ├── seed-jobs.ts              # Seed #job-listings with sample data
    └── migrate.ts                # Run DB migrations
```

---

## 4. Database Schema

```mermaid
erDiagram
    USERS {
        uuid id PK
        string slack_user_id UK
        string display_name
        jsonb parsed_profile "skills, experience, education"
        text raw_resume_text
        timestamp created_at
        timestamp updated_at
    }

    APPLICATIONS {
        uuid id PK
        uuid user_id FK
        string company
        string job_title
        string job_url
        text cover_letter
        string status "drafted | applied | interviewing | rejected | offered"
        timestamp applied_at
        timestamp created_at
    }

    JOB_LISTINGS {
        uuid id PK
        string slack_message_ts UK
        string channel_id
        string company
        string title
        text description
        jsonb required_skills
        string location
        string source_url
        timestamp posted_at
    }

    USERS ||--o{ APPLICATIONS : tracks
    JOB_LISTINGS ||--o{ APPLICATIONS : "applied to"
```

---

## 5. Phased Build Plan

### Phase 0 — Foundation & Scaffolding *(~1 day)*

> [!IMPORTANT]
> All subsequent phases depend on this. Do not skip.

**Objective:** Bootable Slack Bolt app with Socket Mode, project scaffolding, DB ready.

| # | Task | Detail |
|---|------|--------|
| 0.1 | **Create Slack App** | Go to [api.slack.com/apps](https://api.slack.com/apps). Create app from manifest. Enable **Socket Mode**, **Interactivity**, **Events** (`file_shared`, `app_mention`, `message.im`). Add **Agents & AI Apps** capability. Request scopes: `assistant:write`, `chat:write`, `files:read`, `search:read`, `app_mentions:read`, `im:history`, `channels:history`. |
| 0.2 | **Scaffold project** | `npm init -y`, install deps: `@slack/bolt`, `@slack/web-api`, `typescript`, `tsx`, `dotenv`, `pino`, `pdf-parse`, `mammoth`, `drizzle-orm`, `postgres`, `@modelcontextprotocol/sdk`, `openai`, `vitest`. |
| 0.3 | **Config & env** | Create `.env.example` with: `SLACK_BOT_TOKEN`, `SLACK_APP_TOKEN`, `SLACK_SIGNING_SECRET`, `OPENAI_API_KEY`, `DATABASE_URL`. Validate with `config.ts`. |
| 0.4 | **Bolt entrypoint** | `src/index.ts` — initialise `App` in Socket Mode, register a health-check `app_mention` handler that replies "🟢 TalentPilot is live". Start app. |
| 0.5 | **Database** | Docker Compose with Postgres. Drizzle schema for `users`, `applications`, `job_listings`. Run initial migration. |
| 0.6 | **Logger** | Pino-based structured logger in `src/utils/logger.ts`. |

**Exit Criteria:** `npm run dev` boots, mention `@TalentPilot` in Slack → get "🟢 TalentPilot is live" reply.

---

### Phase 1 — Intelligent Resume Critique *(~2 days)*

**Objective:** User drops resume in DM → threaded, structured critique powered by LLM.

| # | Task | Detail |
|---|------|--------|
| 1.1 | **`file_shared` event listener** | In `src/slack/events.ts`, listen for `file_shared` events in DMs. Use `client.files.info` to get file metadata & `url_private_download`. Download using bot token auth. |
| 1.2 | **Resume parser** | `src/services/resume/parser.ts` — detect MIME type; use `pdf-parse` for PDF, `mammoth` for DOCX, raw decode for TXT. Return plain text. |
| 1.3 | **LLM client abstraction** | `src/services/llm/client.ts` — wrap OpenAI SDK. Expose `chat(systemPrompt, userMessage): Promise<string>`. |
| 1.4 | **Resume critique prompts** | `src/services/llm/prompts.ts` — System prompt instructs the LLM to evaluate the resume against these rubrics: (1) Impact metrics presence, (2) Action verb strength, (3) ATS keyword density, (4) Section structure, (5) Quantified achievements, (6) Brevity & relevance. Output as structured JSON with `section`, `score`, `feedback`. |
| 1.5 | **Analyzer service** | `src/services/resume/analyzer.ts` — orchestrates: parse → critique prompt → LLM call → format. Returns a typed `ResumeCritique` object. |
| 1.6 | **Profile extractor** | `src/services/resume/profile.ts` — secondary LLM call to extract structured profile: `{ skills: string[], experience: { company, title, years }[], education: string[], location: string }`. Upsert into `users` table. |
| 1.7 | **Threaded response** | Back in the event handler: post a "⏳ Analysing your resume…" loading message in thread (`thread_ts`). Replace with formatted Block Kit critique (use `section` blocks with emoji scores). |
| 1.8 | **Assistant integration** | Register the `Assistant` class in `src/slack/assistant.ts`. On `thread_started`, offer suggested prompts: *"Upload your resume for critique"*, *"Find matching jobs"*, *"Check my application tracker"*. Route `user_message` to appropriate handler. |

**Block Kit Output Example:**
```json
{
  "blocks": [
    {
      "type": "header",
      "text": { "type": "plain_text", "text": "📝 Resume Critique" }
    },
    {
      "type": "section",
      "text": {
        "type": "mrkdwn",
        "text": "*Impact Metrics* — 🟡 6/10\nYour bullet points describe responsibilities but lack quantified results. Add metrics like _\"Increased conversion by 23%\"_."
      }
    },
    {
      "type": "divider"
    },
    {
      "type": "section",
      "text": {
        "type": "mrkdwn",
        "text": "*Overall Score: 7.2 / 10*\n✅ Strong section structure\n⚠️ Missing: Keywords for ATS parsing\n❌ No portfolio / project links"
      }
    }
  ]
}
```

**Exit Criteria:** Drop a PDF in DM → receive a multi-section threaded critique with scores within 15 seconds.

---

### Phase 2 — Live Opportunity Sourcing *(~2 days)*

**Objective:** Agent queries workspace job channels against parsed profile, returns ranked cards.

| # | Task | Detail |
|---|------|--------|
| 2.1 | **Job channel setup** | Create `#job-listings` channel. Write `scripts/seed-jobs.ts` to post 15–20 realistic job listing messages (title, company, skills, link) for development. |
| 2.2 | **Search query builder** | `src/services/search/jobMatcher.ts` — from user's `parsed_profile.skills`, build a disjunctive query string: `"React OR TypeScript OR Node.js in:#job-listings"`. Support modifiers: `after:`, `from:`, `has:link`. |
| 2.3 | **Execute search** | Use `client.search.messages({ token: userToken, query })` for standard search. If RTS API is available (directory-published app), use the RTS endpoint for semantic matching. Handle pagination. |
| 2.4 | **Rank & filter** | `src/services/search/rankResults.ts` — score each result by skill overlap (Jaccard similarity between listing skills and profile skills). Sort descending. Deduplicate by `ts`. |
| 2.5 | **Job card Block Kit** | `src/slack/blocks.ts` — `buildJobCard(listing)` returns a rich card with: company name, role title, match score badge, key skills (as context block), and two buttons: **"🔍 Details"** (links to source) and **"🚀 Apply"** (`action_id: apply_job`, `value: listing_id`). |
| 2.6 | **Conversation trigger** | In `assistant.ts` `user_message` handler, detect intent (keyword match or LLM classification for *"find jobs"*, *"search roles"*, etc.) → call search pipeline → post up to 5 job cards in thread. |
| 2.7 | **Pagination** | If more than 5 results, add a **"Load more →"** button at the bottom of the results. |

**Block Kit Job Card Example:**
```json
{
  "type": "section",
  "text": {
    "type": "mrkdwn",
    "text": "*Senior Frontend Engineer* at _Stripe_\n💰 $180k–$220k · 📍 Remote\n🎯 Match: *92%*"
  },
  "accessory": {
    "type": "button",
    "text": { "type": "plain_text", "text": "🚀 Apply" },
    "action_id": "apply_job",
    "value": "listing_abc123",
    "style": "primary"
  }
}
```

**Exit Criteria:** Say *"find me jobs"* in assistant thread → 5 ranked job cards appear with working Apply buttons.

---

### Phase 3 — Decoupled Application Pipeline (MCP Server) *(~2 days)*

**Objective:** Click **Apply** → MCP server drafts cover letter + logs to tracker DB. Full decoupling via Model Context Protocol.

| # | Task | Detail |
|---|------|--------|
| 3.1 | **MCP server scaffold** | `src/mcp/server.ts` — instantiate `McpServer` from `@modelcontextprotocol/sdk`. Configure with name `"talentpilot-tools"`, version `"1.0.0"`. |
| 3.2 | **Tool: `generate_cover_letter`** | `src/mcp/tools/generateCoverLetter.ts` — input schema: `{ user_profile: object, job_listing: object, tone?: string }`. Implementation: build a tailored prompt from profile + listing, call LLM, return markdown cover letter. Register with `server.tool()`. |
| 3.3 | **Tool: `log_application`** | `src/mcp/tools/logApplication.ts` — input schema: `{ user_id: string, company: string, job_title: string, job_url: string, cover_letter: string }`. Implementation: INSERT into `applications` table with status `"drafted"`, return confirmation + `application_id`. |
| 3.4 | **Tool: `get_applications`** | Bonus tool — query applications table by user, return list. Used for the *"Check my tracker"* prompt. |
| 3.5 | **MCP transport** | `src/mcp/transport.ts` — for in-process use, use Stdio transport or direct function invocation. For remote deployment, expose via SSE transport on a separate port. |
| 3.6 | **Action handler wiring** | `src/slack/actions.ts` — handle `action_id: apply_job`: |
|   |   | 1. `ack()` immediately |
|   |   | 2. Post "⏳ Drafting your cover letter…" ephemeral message |
|   |   | 3. Fetch user profile from DB |
|   |   | 4. Fetch job listing from DB (by `listing_id` in button value) |
|   |   | 5. Call MCP `generate_cover_letter` tool |
|   |   | 6. Call MCP `log_application` tool |
|   |   | 7. Post cover letter preview in thread (collapsible `rich_text` block) |
|   |   | 8. Update original job card to show "✅ Applied" badge |
| 3.7 | **Tracker view** | Handle *"show my applications"* intent → call MCP `get_applications` → render as a table-like Block Kit layout with status emoji badges. |

**MCP Tool Registration Example:**
```typescript
server.tool(
  'generate_cover_letter',
  'Draft a hyper-tailored cover letter for a specific job listing',
  {
    user_profile: { type: 'object', description: 'Parsed user resume profile' },
    job_listing:  { type: 'object', description: 'Target job listing details' },
    tone:         { type: 'string', description: 'Tone: professional | enthusiastic | concise', default: 'professional' }
  },
  async ({ user_profile, job_listing, tone }) => {
    const letter = await generateCoverLetter(user_profile, job_listing, tone);
    return { content: [{ type: 'text', text: letter }] };
  }
);
```

**Exit Criteria:** Click **Apply** on a job card → cover letter appears in thread + application logged in DB within 20 seconds.

---

### Phase 4 — Polish, Edge Cases & Demo Readiness *(~1 day)*

| # | Task | Detail |
|---|------|--------|
| 4.1 | **Error handling** | Graceful fallbacks: LLM timeout → retry with backoff; file parse failure → "unsupported format" message; search returns 0 → "No matches, try broadening your profile". |
| 4.2 | **Loading states** | Use `assistant.setStatus('Analyzing your resume…')` for the Assistant panel. For regular messages, post + update pattern. |
| 4.3 | **Rate limiting** | Respect Slack's Tier 2/3 rate limits. Queue outbound messages with a 1s delay if burst. |
| 4.4 | **Onboarding flow** | First-time DM → welcome message explaining capabilities with 3 suggested prompt buttons. |
| 4.5 | **Application status updates** | Add `update_status` action on tracker cards. User can move status: `drafted → applied → interviewing → offered / rejected`. |
| 4.6 | **Testing** | Unit tests for parser, search ranker, MCP tools. Integration test: mock Slack payloads → verify handler output. Use `vitest`. |
| 4.7 | **Demo script** | Write a step-by-step demo script showing the full flow: upload resume → get critique → search jobs → apply → view tracker. |
| 4.8 | **README** | Comprehensive README with setup instructions, architecture diagram, screenshots, environment variables. |

---

## 6. Environment Variables

```bash
# .env.example

# ── Slack ──
SLACK_BOT_TOKEN=xoxb-...           # Bot User OAuth Token
SLACK_APP_TOKEN=xapp-...           # App-Level Token (Socket Mode)
SLACK_SIGNING_SECRET=...           # Request verification
SLACK_USER_TOKEN=xoxp-...          # User token (for search.messages)

# ── LLM ──
OPENAI_API_KEY=sk-...              # OpenAI API key
LLM_MODEL=gpt-4o                   # Model to use for critique/cover letters

# ── Database ──
DATABASE_URL=postgresql://user:pass@localhost:5432/talentpilot

# ── MCP ──
MCP_SERVER_PORT=3001               # Port for SSE transport (if remote)

# ── App ──
LOG_LEVEL=info                     # pino log level
JOB_CHANNEL_NAME=job-listings      # Channel to search for jobs
```

---

## 7. Slack App Manifest (Reference)

```yaml
display_information:
  name: TalentPilot
  description: Your AI career co-pilot inside Slack
  background_color: "#1E1E2E"

features:
  app_home:
    home_tab_enabled: true
  bot_user:
    display_name: TalentPilot
    always_online: true
  assistant_view:
    enabled: true

oauth_config:
  scopes:
    bot:
      - assistant:write
      - chat:write
      - files:read
      - app_mentions:read
      - im:history
      - im:read
      - im:write
      - channels:history
      - channels:read
      - search:read
      - users:read

settings:
  event_subscriptions:
    bot_events:
      - file_shared
      - app_mention
      - message.im
  interactivity:
    is_enabled: true
  org_deploy_enabled: false
  socket_mode_enabled: true
  token_rotation_enabled: false
```

---

## 8. Key Implementation Patterns

### 8.1 Assistant Class Lifecycle

```typescript
// src/slack/assistant.ts
import { Assistant } from '@slack/bolt';

const assistant = new Assistant({
  threadStarted: async ({ say, setSuggestedPrompts, saveThreadContext }) => {
    await setSuggestedPrompts({
      prompts: [
        { title: '📝 Resume Critique',       message: 'Upload your resume for a detailed critique' },
        { title: '🔍 Find Jobs',             message: 'Find jobs matching my profile' },
        { title: '📊 Application Tracker',   message: 'Show my application tracker' },
      ],
    });
  },

  userMessage: async ({ message, say, setTitle, setStatus, client }) => {
    await setStatus('Thinking…');

    // Intent classification → route to correct service
    const intent = await classifyIntent(message.text);

    switch (intent) {
      case 'search_jobs':
        await handleJobSearch(message, say, client);
        break;
      case 'view_tracker':
        await handleViewTracker(message, say, client);
        break;
      default:
        await handleGenericChat(message, say);
    }
  },
});
```

### 8.2 MCP Client Invocation from Bolt

```typescript
// In action handler — call MCP tools programmatically
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

async function callMcpTool(toolName: string, args: Record<string, unknown>) {
  const transport = new StdioClientTransport({
    command: 'node',
    args: ['dist/mcp/server.js'],
  });

  const client = new Client({ name: 'talentpilot-bolt', version: '1.0.0' });
  await client.connect(transport);

  const result = await client.callTool({ name: toolName, arguments: args });
  await client.close();

  return result;
}
```

> [!TIP]
> For production, keep a persistent MCP client connection instead of spawning per-request. Use SSE transport for remote MCP servers.

### 8.3 File Download Pattern

```typescript
// Download a Slack-hosted file with bot token auth
async function downloadSlackFile(url: string, token: string): Promise<Buffer> {
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new Error(`File download failed: ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}
```

---

## 9. Testing Strategy

| Layer | Tool | What to Test |
|-------|------|-------------|
| **Unit** | vitest | Resume parser (PDF/DOCX → text), search query builder, rank algorithm, Block Kit builders |
| **Integration** | vitest + mocks | MCP tool invocation chain, action handler → DB write, event handler → LLM call |
| **E2E** | Manual / Slack sandbox | Full flow in a test Slack workspace: upload → critique → search → apply → tracker |
| **LLM Quality** | Prompt eval harness | Critique consistency, cover letter relevance scoring (manual rubric) |

---

## 10. Timeline Summary

| Phase | Duration | Deliverable |
|-------|----------|------------|
| **Phase 0** — Foundation | 1 day | Bootable Bolt app, DB, project structure |
| **Phase 1** — Resume Critique | 2 days | File upload → LLM critique → threaded response |
| **Phase 2** — Job Sourcing | 2 days | Search pipeline → ranked Block Kit cards |
| **Phase 3** — MCP Pipeline | 2 days | Apply button → cover letter + tracker |
| **Phase 4** — Polish & Demo | 1 day | Error handling, onboarding, tests, README |
| **Total** | **~8 days** | Production-ready demo |

---

## 11. Risk Register

| Risk | Impact | Mitigation |
|------|--------|-----------|
| Slack RTS API not available for non-directory apps | Sourcing accuracy drops | Fall back to `search.messages` with keyword queries |
| LLM latency > 3s Slack ack window | Timeout errors on button clicks | `ack()` immediately, process async, post result later |
| Resume parsing fails on complex PDFs | Bad critique output | Multi-parser fallback chain; surface "unsupported" gracefully |
| OpenAI rate limits under demo load | Service interruption | Implement exponential backoff + local response cache |
| User token required for search.messages | OAuth complexity | Use bot token where possible; document user token setup |

---

> [!NOTE]
> This plan is designed for a **hackathon/slackathon** pace. Each phase is independently demonstrable. Phase 0 + Phase 1 alone produce a compelling demo; Phases 2–3 add the "wow factor" with live search and one-click applications.
