# SociaFlow AI

**One Platform. Every Social. Powered by AI.**

SociaFlow AI is an AI-powered social media management workspace. Its AI Manager coordinates specialist agents for strategy, research planning, content creation, captions, and quality review. Human approval remains required before any external action.

## Current implementation status

**Phase 4 — Dependency-aware multi-agent orchestration and first editable Content Studio.**

Implemented in the repository:
- Next.js + TypeScript application foundation.
- Gemini provider isolated behind a central model factory.
- Initial specialist registry: Strategy, Research, Content Writer, Caption & Hashtag, and Quality Assurance.
- Explicit task dependency graph: planning tasks have no prerequisites; production tasks depend on selected planning tasks; review tasks depend on all upstream tasks.
- Dependency-aware execution waves: currently unblocked tasks run in parallel, and downstream tasks receive successful outputs or explicit failure notices from dependencies.
- Task graph metadata (phase, dependencies, execution wave) is returned to the dashboard.
- Per-agent execution outcomes: successful outputs are preserved when another specialist fails; failed tasks retain an error message.
- Workflow summary reports completed, partial, or failed execution based on actual specialist outcomes.
- Validated server API route for running the workflow.
- Responsive dark-mode Command Center with a Content Studio entry point.
- Content Studio brief form for brand, audience, tone, content format, language, voiceover direction and destination platforms.
- Content package generation through the existing specialist workflow, with editable combined agent output and copy-to-clipboard.
- Production prompt instructions for structured image prompts, video storyboards, SEO, hashtags, captions, voiceover scripts and policy considerations.
- .gitignore and .env.example to help protect local secrets.

Not yet implemented or verified:
- GitHub Actions CI is used for automated type checking and production-build validation; local browser QA is still pending.
- Live web research and social-platform integrations are not connected.
- No social account OAuth, analytics, scheduling, publishing, inbox actions, billing, or persistent task history is implemented.
- The current research specialist produces a research brief/checklist; it does not perform live web searches.
- Content Studio currently returns editable text drafts and production prompts only. It does not generate actual image, video or audio files.
- Draft edits currently remain in browser memory and are not persisted across reloads.
- Content Studio reuses the existing multi-agent manager API; a dedicated structured content-generation API and persistent draft/version storage are future work.
- The current workflow cannot publish or message users.


\n### Content Studio → Compliance handoff\n- Added a **Review in Compliance** action beside the generated draft.\n- The draft and selected platform list are handed to the Compliance page through short-lived browser session storage, then removed from that temporary storage after being read.\n- The user can inspect/edit the transferred text and platforms before manually starting the scan. No automatic approval or publishing occurs.\n- This is a browser-session handoff only; it is not a saved draft, database record or cross-device sync.\n\n## Stage 8 — Platform policy and compliance intelligence

Implemented:
- Preliminary text-only compliance screening API at POST /api/compliance.
- Compliance workspace at /compliance, linked from the Command Center and Content Studio.
- Deterministic checks for possible personal contact details, absolute medical claims, guaranteed financial outcomes, artificial engagement, unverified scarcity claims, third-party media rights and sponsorship disclosures.
- Findings include severity, explanation and recommended remediation.
- Curated official policy-reference links for Instagram, Facebook, Threads, YouTube, LinkedIn, TikTok, X, Pinterest and Snapchat.
- Scan results include timestamp, platform selection and risk counts. The API explicitly reports that draft content is not stored by the application endpoint.

Limitations:
- This is a preliminary keyword/pattern screen, not legal advice, a platform moderation decision or a guarantee of compliance. A flagged phrase is not proof of a violation; no flags is not approval.
- The policy catalog is a curated list of official starting-point links, not live policy retrieval or continuous monitoring. Open the current official source before relying on it.
- The scanner reviews text only. It does not inspect images, video, audio, landing pages or linked destinations.
- Region is captured for context, but jurisdiction-specific legal rules are not yet applied.
- Application code does not persist the submitted draft; standard hosting/network logs are outside this application's storage behavior.

## Tech stack

- Next.js 16
- React 19
- TypeScript
- Vercel AI SDK
- Google Gemini via @ai-sdk/google
- Zod request validation

The default model is configured as gemini-3.8-flash and can be changed with GEMINI_MODEL.

## Local setup

Requirements: Node.js 22 or later, npm, and a Google Gemini API key from Google AI Studio.

1. Clone this repository:
```bash
git clone https://github.com/hinaarshad302/SociaFlow-AI.git
cd SociaFlow-AI
```

2. Install dependencies:
```bash
npm install
```

3. Create your local environment file:
```bash
cp .env.example .env.local
```

4. Open .env.local and add your key:
```env
GEMINI_API_KEY=your_actual_key_here
GEMINI_MODEL=gemini-3.8-flash
```

5. Start the development server:
```bash
npm run dev
```

6. Open http://localhost:3000.

Run a production build and type check before considering the app verified:
```bash
npm run typecheck
npm run build
```

## Security and approval principles

- Never commit .env.local, API keys, passwords, OAuth tokens, or private credentials.
- Store production secrets in the hosting provider's environment-variable settings.
- Never claim social account access unless an official integration is connected and tested.
- Never fabricate analytics, current trends, or research findings.
- Human approval must be required before publishing, sending messages, spending money, changing account settings, or taking irreversible external actions.

## Planned specialist team

Strategy & Research: Social Media Strategist, Research Agent, Competitor Analysis Agent, Audience Insights Agent, Brand Voice Agent.

Content: Content Writer, Caption & Hashtag Agent, Video Script Agent, Image Creative Agent, Video Creative Agent, SEO Agent, Content Repurposing Agent.

Marketing & Operations: Campaign Manager, Publishing Planner, Community Manager, Analytics Agent, Automation Agent, Reporting Agent.

Quality & Safety: Quality Assurance Agent, Compliance & Safety Agent.

Only agents that are actually implemented and tested will be marked complete.

## Roadmap

1. Complete local installation and runtime verification with a configured Gemini API key.
2. Add persistent workflow/task state and approval records.
3. Add research tools with source attribution.
4. Add specialist capabilities and content calendar.
5. Add secure OAuth integrations for supported social platforms.
6. Add analytics only from real connected data.
7. Add scheduling and publishing with explicit human approval.
8. Add subscriptions, usage limits, and team workspaces.

## License

No license has been added yet. All rights and reuse permissions remain reserved by the repository owner until a license is selected.
