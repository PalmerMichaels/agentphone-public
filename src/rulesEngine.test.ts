import { describe, expect, it } from 'vitest';
import { seedAgents, seedEvents, seedNumbers, seedWorkspace } from './data';
import { evaluateCommunicationEvent, statusFromDecision } from './rulesEngine';
import type { CommunicationEvent } from './types';

const workspace = { ...seedWorkspace, disclaimerAccepted: true };
const activeNumber = seedNumbers.find((number) => number.id === 'num-main');
const scheduler = seedAgents.find((agent) => agent.id === 'agent-scheduler');

function event(overrides: Partial<CommunicationEvent> = {}): CommunicationEvent {
  return {
    ...seedEvents[0],
    id: 'test-event',
    channel: 'call',
    direction: 'inbound',
    numberId: 'num-main',
    intent: 'Scheduling',
    confidence: 0.92,
    optOutRequested: false,
    summary: 'Customer wants a standard appointment.',
    messages: [{ sender: 'contact', text: 'Can I book a visit next week?', at: '10:00' }],
    ...overrides,
  };
}

describe('rules engine', () => {
  it('routes an approved interaction to the owner agent', () => {
    const result = evaluateCommunicationEvent(event(), activeNumber, scheduler, workspace);

    expect(result.decision).toBe('route_to_agent');
    expect(result.assignedAgentId).toBe('agent-scheduler');
    expect(statusFromDecision(result.decision)).toBe('routed');
  });

  it('honors opt-out language before other routing rules', () => {
    const result = evaluateCommunicationEvent(
      event({ summary: 'STOP texting me', messages: [{ sender: 'contact', text: 'unsubscribe', at: '10:00' }] }),
      activeNumber,
      scheduler,
      workspace,
    );

    expect(result.decision).toBe('send_opt_out_confirmation');
    expect(result.actions.join(' ')).toContain('Suppress future simulated outreach');
  });

  it('blocks inactive or review-state numbers', () => {
    const reviewNumber = seedNumbers.find((number) => number.id === 'num-billing');
    const billingAgent = seedAgents.find((agent) => agent.id === 'agent-billing');
    const result = evaluateCommunicationEvent(event({ numberId: 'num-billing' }), reviewNumber, billingAgent, workspace);

    expect(result.decision).toBe('block');
    expect(result.decisionLabel).toBe('Number unavailable');
  });

  it('escalates disallowed intents', () => {
    const result = evaluateCommunicationEvent(event({ intent: 'Payment Link' }), activeNumber, scheduler, workspace);

    expect(result.decision).toBe('escalate');
    expect(result.decisionLabel).toBe('Intent outside allow-list');
  });

  it('blocks outbound communication when the hourly cap is reached', () => {
    const cappedAgent = scheduler ? { ...scheduler, contactsLastHour: scheduler.maxContactsPerHour } : undefined;
    const result = evaluateCommunicationEvent(event({ direction: 'outbound' }), activeNumber, cappedAgent, workspace);

    expect(result.decision).toBe('block');
    expect(result.decisionLabel).toBe('Rate limit reached');
  });

  it('escalates low-confidence interactions', () => {
    const result = evaluateCommunicationEvent(event({ confidence: 0.3 }), activeNumber, scheduler, workspace);

    expect(result.decision).toBe('escalate');
    expect(result.decisionLabel).toBe('Human review required');
  });
});
