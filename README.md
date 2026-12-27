# SociaFlow AI

**One Platform. Every Social. Powered by AI.**

SociaFlow AI is an AI-powered social media management platform with a central manager, specialist agent roles, coordinated workflows, quality checks, and human approval gates.

## Project status

**Phase 0 — Foundation planning**

This repository is being developed incrementally. Features are only marked complete after implementation and testing.

## Product principles

- Human approval is required before publishing, sending messages, spending money, changing account settings, or performing irreversible external actions.
- Never claim that an external account, API, model provider, or integration is connected unless it has been configured and verified.
- Never fabricate analytics, audience insights, facts, testimonials, or performance results.
- Use official platform APIs and OAuth permissions only.
- Keep secrets out of source control. Use environment variables and deployment secret management.
- Clearly distinguish demo data, estimates, public information, and verified account data.

## Planned capabilities

- Central SociaFlow AI Manager and specialist agent roles
- Task planning, delegation, coordination, and execution status
- Content creation and platform-specific repurposing
- Campaign planning and content calendar
- Human approval queue
- Analytics and reporting when real data sources are connected
- Workflow automation with permission checks
- Extensible model-provider and integration architecture
- Responsive dashboard with light and dark themes

## Specialist roles

The initial agent team is organized into four groups:

1. **Strategy and Research:** Social Media Strategist, Research, Competitor Analysis, Audience Insights, Brand Voice.
2. **Content Creation:** Content Writer, Caption and Hashtag, Video Script, Image Creative, Video Creative, SEO, Content Repurposing.
3. **Marketing and Operations:** Campaign Manager, Publishing Planner, Community Manager, Analytics, Automation, Reporting.
4. **Quality and Safety:** Quality Assurance, Compliance and Safety.

These are planned roles until their execution logic is implemented and tested.

## Development roadmap

1. Repository and application foundation
2. Agent runtime, manager instructions, and specialist definitions
3. Task orchestration, status tracking, and approval gates
4. Gemini integration with secure server-side configuration
5. Dashboard and agent execution interface
6. Content workflows and campaign planning
7. Social platform integrations through official APIs
8. Analytics, automation, evaluation, and deployment

## Security

This repository must never contain API keys, OAuth tokens, passwords, private customer data, or production secrets. Configure secrets through environment variables or the hosting provider's secret manager.

## Current limitations

No social accounts, publishing integrations, analytics sources, payment services, or external model providers are considered connected until explicitly configured and verified.