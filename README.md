# Agent Line Desk

Clean-room public implementation of a phone-number management and communication workflow for AI agents. It is intentionally simulated: it does not place calls, send SMS, provision phone numbers, or connect to telephony providers.

## Features

- Workspace onboarding for team details, AI agents, simulated numbers, routing rules, and safety acknowledgement.
- Agent number inventory with status, owner, purpose, region, capability flags, usage, and risk notes.
- Mock inbound/outbound call and SMS console with transcripts, message history, routing decisions, opt-out detection, and human escalation.
- Rules engine for availability, allowed intents, rate limits, opt-out handling, and escalation.
- Synthetic dashboard for traffic, failures, unanswered calls, handoff rate, and agent performance.
- Exportable JSON audit report for compliance review.
- Vitest validation for core routing behavior.

## Run Locally

```bash
npm install
npm run dev
```

## Validate

```bash
npm run test
npm run build
```

## Clean-Room Notes

This project uses original UI, synthetic data, and mock communication events only. It must not be wired to real telephony services without separate provider review, consent workflows, compliance controls, and security hardening.
