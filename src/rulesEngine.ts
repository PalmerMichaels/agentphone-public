import type { AgentProfile, CommunicationEvent, RuleEvaluation, SimulatedNumber, WorkspaceProfile } from './types';

const OPT_OUT_PATTERN = /\b(stop|unsubscribe|opt\s*out|do not text|remove me)\b/i;
const SAFETY_INTENTS = new Set(['Safety Concern', 'Complaint', 'Escalation']);

export function detectOptOut(event: Pick<CommunicationEvent, 'summary' | 'messages' | 'optOutRequested'>): boolean {
  if (event.optOutRequested) {
    return true;
  }

  const haystack = [event.summary, ...event.messages.map((message) => message.text)].join(' ');
  return OPT_OUT_PATTERN.test(haystack);
}

export function getOwnerAgent(number: SimulatedNumber, agents: AgentProfile[]): AgentProfile | undefined {
  return agents.find((agent) => agent.id === number.ownerAgentId);
}

export function evaluateCommunicationEvent(
  event: CommunicationEvent,
  number: SimulatedNumber | undefined,
  agent: AgentProfile | undefined,
  workspace: WorkspaceProfile,
): RuleEvaluation {
  const reasons: string[] = [];
  const warnings: string[] = [];
  const actions: string[] = ['Record simulated transcript and routing outcome in audit log.'];

  if (!workspace.disclaimerAccepted) {
    warnings.push('Safety disclaimer has not been acknowledged for this workspace.');
  }

  if (detectOptOut(event)) {
    return {
      decision: 'send_opt_out_confirmation',
      decisionLabel: 'Opt-out captured',
      reasons: ['Contact used opt-out language or was already marked opted out.'],
      warnings,
      actions: ['Suppress future simulated outreach to this contact.', 'Allow only one simulated opt-out confirmation message.'],
      severity: 'high',
    };
  }

  if (!number) {
    return {
      decision: 'block',
      decisionLabel: 'Unknown simulated number',
      reasons: ['The selected line is not present in the inventory.'],
      warnings,
      actions: ['Block routing and require inventory review.'],
      severity: 'high',
    };
  }

  if (number.status !== 'active') {
    return {
      decision: 'block',
      decisionLabel: 'Number unavailable',
      reasons: [`${number.label} is ${number.status}, not active.`],
      warnings,
      actions: ['Block routing until a human restores the simulated number to active.'],
      severity: 'high',
    };
  }

  if (!number.capabilities.includes(event.channel)) {
    return {
      decision: 'block',
      decisionLabel: 'Channel not enabled',
      reasons: [`${number.label} does not support ${event.channel}.`],
      warnings,
      actions: ['Choose a simulated number with the required channel capability.'],
      severity: 'high',
    };
  }

  if (!agent) {
    return {
      decision: 'escalate',
      decisionLabel: 'Missing owner agent',
      reasons: ['The selected number has no configured owner agent.'],
      warnings,
      actions: ['Escalate to workspace compliance owner for reassignment.'],
      escalatedTo: workspace.complianceOwner,
      severity: 'high',
    };
  }

  if (agent.contactsLastHour >= agent.maxContactsPerHour) {
    return {
      decision: event.direction === 'outbound' ? 'block' : 'escalate',
      decisionLabel: 'Rate limit reached',
      assignedAgentId: agent.id,
      escalatedTo: agent.handoffOwner,
      reasons: [`${agent.name} has reached ${agent.contactsLastHour}/${agent.maxContactsPerHour} contacts this hour.`],
      warnings,
      actions: ['Stop automated outreach and send inbound overflow to the human queue.'],
      severity: 'high',
    };
  }

  if (!agent.allowedIntents.includes(event.intent)) {
    return {
      decision: 'escalate',
      decisionLabel: 'Intent outside allow-list',
      assignedAgentId: agent.id,
      escalatedTo: agent.handoffOwner,
      reasons: [`${event.intent} is not approved for ${agent.name}.`],
      warnings,
      actions: ['Send transcript and contact context to the configured human handoff owner.'],
      severity: 'high',
    };
  }

  if (agent.availability === 'offline') {
    return {
      decision: 'queue',
      decisionLabel: 'Agent offline',
      assignedAgentId: agent.id,
      reasons: [`${agent.name} is offline.`],
      warnings,
      actions: ['Queue the simulated interaction and notify the handoff owner if it ages past the review window.'],
      severity: 'medium',
    };
  }

  if (agent.availability === 'busy' && event.channel === 'call') {
    return {
      decision: 'escalate',
      decisionLabel: 'Live call needs human coverage',
      assignedAgentId: agent.id,
      escalatedTo: agent.handoffOwner,
      reasons: [`${agent.name} is busy and cannot take a real-time simulated call.`],
      warnings,
      actions: ['Escalate to the human owner with transcript context.'],
      severity: 'medium',
    };
  }

  if (event.confidence < agent.escalationThreshold || SAFETY_INTENTS.has(event.intent)) {
    return {
      decision: 'escalate',
      decisionLabel: 'Human review required',
      assignedAgentId: agent.id,
      escalatedTo: agent.handoffOwner,
      reasons: [
        event.confidence < agent.escalationThreshold
          ? `Confidence ${formatPercent(event.confidence)} is below ${formatPercent(agent.escalationThreshold)} threshold.`
          : `${event.intent} is safety-sensitive.`,
      ],
      warnings,
      actions: ['Create a human handoff before any automated resolution.'],
      severity: SAFETY_INTENTS.has(event.intent) ? 'high' : 'medium',
    };
  }

  return {
    decision: 'route_to_agent',
    decisionLabel: 'Route to agent',
    assignedAgentId: agent.id,
    reasons: [`${agent.name} is available, approved for ${event.intent}, and under the hourly cap.`],
    warnings,
    actions: ['Route to the owner agent in simulation mode only.'],
    severity: warnings.length > 0 ? 'medium' : 'low',
  };
}

export function statusFromDecision(decision: RuleEvaluation['decision']): CommunicationEvent['status'] {
  if (decision === 'route_to_agent') {
    return 'routed';
  }

  if (decision === 'queue') {
    return 'queued';
  }

  if (decision === 'escalate') {
    return 'escalated';
  }

  return 'blocked';
}

export function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}
