export type Capability = 'call' | 'sms';

export type AgentAvailability = 'online' | 'busy' | 'offline';

export type NumberStatus = 'active' | 'paused' | 'review' | 'retired';

export type Direction = 'inbound' | 'outbound';

export type Channel = 'call' | 'sms';

export type CommunicationStatus =
  | 'routed'
  | 'queued'
  | 'escalated'
  | 'blocked'
  | 'resolved'
  | 'failed';

export type RoutingDecision =
  | 'route_to_agent'
  | 'queue'
  | 'escalate'
  | 'block'
  | 'send_opt_out_confirmation';

export interface WorkspaceProfile {
  teamName: string;
  complianceOwner: string;
  operatingRegion: string;
  useCase: string;
  disclaimerAccepted: boolean;
  reviewCadence: string;
}

export interface AgentProfile {
  id: string;
  name: string;
  role: string;
  availability: AgentAvailability;
  allowedIntents: string[];
  escalationThreshold: number;
  maxContactsPerHour: number;
  contactsLastHour: number;
  handoffOwner: string;
  performance: {
    handled: number;
    resolved: number;
    handoffs: number;
    missed: number;
  };
}

export interface SimulatedNumber {
  id: string;
  label: string;
  number: string;
  status: NumberStatus;
  ownerAgentId: string;
  purpose: string;
  region: string;
  capabilities: Capability[];
  dailyVolume: number;
  failureRate: number;
  riskNotes: string;
}

export interface RoutingRule {
  id: string;
  name: string;
  enabled: boolean;
  priority: number;
  condition: string;
  action: string;
  evidence: string;
}

export interface CommunicationMessage {
  sender: 'contact' | 'agent' | 'system' | 'human';
  text: string;
  at: string;
}

export interface CommunicationEvent {
  id: string;
  channel: Channel;
  direction: Direction;
  numberId: string;
  contactName: string;
  contactAddress: string;
  timestamp: string;
  intent: string;
  summary: string;
  confidence: number;
  status: CommunicationStatus;
  messages: CommunicationMessage[];
  optOutRequested: boolean;
  unanswered: boolean;
}

export interface RuleEvaluation {
  decision: RoutingDecision;
  decisionLabel: string;
  assignedAgentId?: string;
  escalatedTo?: string;
  reasons: string[];
  warnings: string[];
  actions: string[];
  severity: 'low' | 'medium' | 'high';
}
