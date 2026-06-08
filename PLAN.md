# Clean-Room Implementation Plan

## Project

AgentPhone public analog: a TypeScript web app for managing simulated phone numbers and communication workflows for AI agents.

## Clean-Room Boundaries

- Use only public product descriptions and observable high-level behavior.
- Do not copy proprietary source, private data, trademarks, logos, marketing copy, visual design, or assets.
- Do not place real calls, send real SMS, provision real numbers, or connect to telephony providers.
- Use synthetic seed data and deterministic mock workflows for all communication events.
- Present clear safety disclaimers that the product is a simulation and requires human oversight before real-world use.

## Technical Stack

- Vite for local development and production builds.
- React with TypeScript for the web UI.
- Plain CSS for a lightweight original visual system.
- Vitest for rules-engine validation.
- Browser APIs only for local export; no backend or external services required.

## Minimum Feature Scope

1. Workspace onboarding
   - Guided setup for team name, compliance owner, agents, simulated numbers, routing rules, and safety acknowledgement.
   - Persist onboarding state in component state for the current session.

2. Agent number inventory
   - Inventory table/cards with status, owner, purpose, region, allowed capabilities, recent usage, and risk notes.
   - Controls to simulate activating, pausing, and reviewing numbers without provider calls.

3. Mock communication console
   - Inbound and outbound call/SMS simulation using synthetic events.
   - Message history, transcripts, routing decisions, escalation status, and opt-out handling.
   - Human handoff workflow with visible decision rationale.

4. Rules engine
   - Agent availability checks.
   - Allowed intent checks.
   - Rate limit warnings and blocks.
   - Opt-out handling.
   - Escalation triggers for safety, policy, and low-confidence scenarios.

5. Dashboard
   - Traffic, failures, unanswered calls, handoff rate, and agent performance cards/charts from synthetic seed data.
   - No analytics ingestion or third-party metrics.

6. Compliance export
   - Exportable JSON audit report containing workspace metadata, inventory snapshot, rule definitions, communication events, routing outcomes, and disclaimer state.
   - Clear labels indicating simulated data.

7. Validation
   - Unit tests for key rules-engine outcomes.
   - TypeScript build validation.

## Implementation Steps

1. Scaffold Vite React TypeScript project files.
2. Model synthetic workspaces, agents, numbers, rules, and communications.
3. Implement pure rules-engine functions and tests.
4. Build onboarding, inventory, console, rules, dashboard, and audit export UI.
5. Add local run/test/build scripts.
6. Attempt to create public GitHub Project items for implementation tracking if GitHub auth and project permissions allow it.
7. Commit and push the completed clean-room implementation to `main`.

## Out Of Scope

- Real telephony integration.
- Real customer data storage.
- Authentication, billing, production hosting, or provider webhooks.
- Proprietary UI, copy, brand assets, or reverse-engineered private behavior.
