import { useState, type Dispatch, type SetStateAction } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Download,
  MessageSquare,
  PauseCircle,
  Phone,
  Radio,
  ShieldCheck,
  Users,
  Workflow,
} from 'lucide-react';
import { seedAgents, seedEvents, seedNumbers, seedRules, seedWorkspace, starterTranscript } from './data';
import { detectOptOut, evaluateCommunicationEvent, formatPercent, getOwnerAgent, statusFromDecision } from './rulesEngine';
import type {
  AgentAvailability,
  AgentProfile,
  Channel,
  CommunicationEvent,
  Direction,
  NumberStatus,
  RuleEvaluation,
  SimulatedNumber,
  WorkspaceProfile,
} from './types';

type SectionId = 'setup' | 'inventory' | 'console' | 'rules' | 'dashboard' | 'audit';

interface DraftCommunication {
  channel: Channel;
  direction: Direction;
  numberId: string;
  contactName: string;
  contactAddress: string;
  intent: string;
  confidence: number;
  summary: string;
}

const sections = [
  { id: 'setup' as const, label: 'Onboarding', icon: Users },
  { id: 'inventory' as const, label: 'Numbers', icon: Radio },
  { id: 'console' as const, label: 'Console', icon: MessageSquare },
  { id: 'rules' as const, label: 'Rules', icon: Workflow },
  { id: 'dashboard' as const, label: 'Dashboard', icon: BarChart3 },
  { id: 'audit' as const, label: 'Audit', icon: ClipboardList },
];

const intentOptions = [
  'Scheduling',
  'Reschedule',
  'Confirmation',
  'FAQ',
  'Billing FAQ',
  'Payment Link',
  'Receipt Request',
  'Safety Concern',
  'Complaint',
  'Escalation',
  'Opt Out',
];

function App() {
  const [activeSection, setActiveSection] = useState<SectionId>('setup');
  const [workspace, setWorkspace] = useState<WorkspaceProfile>(seedWorkspace);
  const [agents, setAgents] = useState<AgentProfile[]>(seedAgents);
  const [numbers, setNumbers] = useState<SimulatedNumber[]>(seedNumbers);
  const [events, setEvents] = useState<CommunicationEvent[]>(seedEvents);
  const [selectedEventId, setSelectedEventId] = useState(seedEvents[0].id);
  const [draft, setDraft] = useState<DraftCommunication>({
    channel: 'call',
    direction: 'inbound',
    numberId: seedNumbers[0].id,
    contactName: 'Morgan Smith',
    contactAddress: '+1 (555) 010-4321',
    intent: 'Scheduling',
    confidence: 0.84,
    summary: starterTranscript,
  });

  const selectedEvent = events.find((event) => event.id === selectedEventId) ?? events[0];
  const selectedNumber = selectedEvent ? numbers.find((number) => number.id === selectedEvent.numberId) : undefined;
  const selectedAgent = selectedNumber ? getOwnerAgent(selectedNumber, agents) : undefined;
  const selectedEvaluation = selectedEvent
    ? evaluateCommunicationEvent(selectedEvent, selectedNumber, selectedAgent, workspace)
    : undefined;
  const metrics = calculateMetrics(events, agents);

  function updateNumberStatus(numberId: string, status: NumberStatus) {
    setNumbers((current) => current.map((number) => (number.id === numberId ? { ...number, status } : number)));
  }

  function updateAgentAvailability(agentId: string, availability: AgentAvailability) {
    setAgents((current) => current.map((agent) => (agent.id === agentId ? { ...agent, availability } : agent)));
  }

  function simulateCommunication() {
    const now = new Date();
    const at = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const baseEvent: CommunicationEvent = {
      id: `evt-${now.getTime()}`,
      channel: draft.channel,
      direction: draft.direction,
      numberId: draft.numberId,
      contactName: draft.contactName.trim() || 'Synthetic Contact',
      contactAddress: draft.contactAddress.trim() || '+1 (555) 010-0000',
      timestamp: now.toISOString(),
      intent: draft.intent,
      summary: draft.summary,
      confidence: draft.confidence,
      status: 'queued',
      optOutRequested: detectOptOut({ summary: draft.summary, messages: [], optOutRequested: false }),
      unanswered: false,
      messages: [
        {
          sender: draft.direction === 'outbound' ? 'agent' : 'contact',
          text: draft.summary,
          at,
        },
      ],
    };
    const number = numbers.find((item) => item.id === baseEvent.numberId);
    const agent = number ? getOwnerAgent(number, agents) : undefined;
    const evaluation = evaluateCommunicationEvent(baseEvent, number, agent, workspace);
    const nextEvent: CommunicationEvent = {
      ...baseEvent,
      status: statusFromDecision(evaluation.decision),
      unanswered: evaluation.decision === 'block' || evaluation.decision === 'queue',
      messages: [
        ...baseEvent.messages,
        {
          sender: 'system',
          text: `${evaluation.decisionLabel}: ${evaluation.reasons[0]}`,
          at,
        },
      ],
    };

    setEvents((current) => [nextEvent, ...current]);
    setSelectedEventId(nextEvent.id);
    setActiveSection('console');
  }

  function acceptHumanHandoff(eventId: string) {
    const at = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setEvents((current) =>
      current.map((event) =>
        event.id === eventId
          ? {
              ...event,
              status: 'escalated',
              unanswered: false,
              messages: [
                ...event.messages,
                {
                  sender: 'human',
                  text: 'Human operator accepted the simulated handoff and will review before any response.',
                  at,
                },
              ],
            }
          : event,
      ),
    );
  }

  function exportAuditReport() {
    const enrichedEvents = events.map((event) => {
      const number = numbers.find((item) => item.id === event.numberId);
      const agent = number ? getOwnerAgent(number, agents) : undefined;
      return {
        ...event,
        routingEvaluation: evaluateCommunicationEvent(event, number, agent, workspace),
      };
    });
    const report = {
      generatedAt: new Date().toISOString(),
      cleanRoomNotice: 'Synthetic simulation only. No calls placed, SMS sent, or phone numbers provisioned.',
      workspace,
      agents,
      numbers,
      rules: seedRules,
      metrics,
      events: enrichedEvents,
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `agent-line-desk-audit-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="app-shell">
      <header className="hero">
        <div className="hero-copy">
          <div className="eyebrow">
            <ShieldCheck size={16} /> Clean-room public simulation
          </div>
          <h1>Agent Line Desk</h1>
          <p>
            Manage simulated phone numbers, route mock calls and SMS for AI agents, and produce audit-ready logs without
            touching real telephony infrastructure.
          </p>
          <div className="hero-actions">
            <button className="primary-button" onClick={() => setActiveSection('console')} type="button">
              Open simulation console
            </button>
            <button className="ghost-button" onClick={() => setActiveSection('audit')} type="button">
              Review export
            </button>
          </div>
        </div>
        <div className="hero-panel">
          <p className="panel-label">Current workspace</p>
          <h2>{workspace.teamName}</h2>
          <div className="hero-stat-row">
            <span>{numbers.filter((number) => number.status === 'active').length} active lines</span>
            <span>{agents.filter((agent) => agent.availability === 'online').length} agents online</span>
          </div>
          <div className="simulation-card">
            <AlertTriangle size={18} />
            <span>No carrier, SMS, or phone-call provider is configured. Every interaction is synthetic.</span>
          </div>
        </div>
      </header>

      <nav className="section-nav" aria-label="Product sections">
        {sections.map((section) => {
          const Icon = section.icon;
          return (
            <button
              className={activeSection === section.id ? 'nav-item active' : 'nav-item'}
              key={section.id}
              onClick={() => setActiveSection(section.id)}
              type="button"
            >
              <Icon size={18} />
              {section.label}
            </button>
          );
        })}
      </nav>

      <main>
        <SafetyBanner accepted={workspace.disclaimerAccepted} />

        {activeSection === 'setup' && (
          <SetupSection
            agents={agents}
            numbers={numbers}
            onAgentAvailabilityChange={updateAgentAvailability}
            setWorkspace={setWorkspace}
            workspace={workspace}
          />
        )}
        {activeSection === 'inventory' && (
          <InventorySection agents={agents} events={events} numbers={numbers} onStatusChange={updateNumberStatus} />
        )}
        {activeSection === 'console' && (
          <ConsoleSection
            agents={agents}
            draft={draft}
            evaluation={selectedEvaluation}
            events={events}
            numbers={numbers}
            onHandoff={acceptHumanHandoff}
            onSelectEvent={setSelectedEventId}
            onSimulate={simulateCommunication}
            selectedEvent={selectedEvent}
            selectedEventId={selectedEventId}
            setDraft={setDraft}
          />
        )}
        {activeSection === 'rules' && (
          <RulesSection
            agents={agents}
            evaluation={selectedEvaluation}
            onAgentAvailabilityChange={updateAgentAvailability}
            selectedEvent={selectedEvent}
          />
        )}
        {activeSection === 'dashboard' && <DashboardSection agents={agents} events={events} metrics={metrics} numbers={numbers} />}
        {activeSection === 'audit' && (
          <AuditSection
            agents={agents}
            events={events}
            metrics={metrics}
            numbers={numbers}
            onExport={exportAuditReport}
            workspace={workspace}
          />
        )}
      </main>
    </div>
  );
}

function SafetyBanner({ accepted }: { accepted: boolean }) {
  return (
    <section className={accepted ? 'safety-banner accepted' : 'safety-banner'}>
      <ShieldCheck size={20} />
      <div>
        <strong>{accepted ? 'Safety acknowledgement recorded' : 'Simulation safety acknowledgement required'}</strong>
        <span>
          This public implementation never sends communications. Treat all numbers, transcripts, metrics, and routing
          outcomes as synthetic test data.
        </span>
      </div>
    </section>
  );
}

function SetupSection({
  agents,
  numbers,
  onAgentAvailabilityChange,
  setWorkspace,
  workspace,
}: {
  agents: AgentProfile[];
  numbers: SimulatedNumber[];
  onAgentAvailabilityChange: (agentId: string, availability: AgentAvailability) => void;
  setWorkspace: Dispatch<SetStateAction<WorkspaceProfile>>;
  workspace: WorkspaceProfile;
}) {
  const completedSteps = [
    workspace.teamName.length > 0,
    workspace.complianceOwner.length > 0,
    agents.length > 0,
    numbers.length > 0,
    workspace.disclaimerAccepted,
  ].filter(Boolean).length;

  return (
    <section className="section-grid two-column">
      <div className="panel tall-panel">
        <div className="section-heading">
          <span className="icon-bubble"><Users size={18} /></span>
          <div>
            <p className="panel-label">Workspace onboarding</p>
            <h2>Configure a simulated operating desk</h2>
          </div>
        </div>

        <label>
          Team name
          <input
            value={workspace.teamName}
            onChange={(event) => setWorkspace((current) => ({ ...current, teamName: event.target.value }))}
          />
        </label>
        <label>
          Compliance owner
          <input
            value={workspace.complianceOwner}
            onChange={(event) => setWorkspace((current) => ({ ...current, complianceOwner: event.target.value }))}
          />
        </label>
        <label>
          Operating region
          <input
            value={workspace.operatingRegion}
            onChange={(event) => setWorkspace((current) => ({ ...current, operatingRegion: event.target.value }))}
          />
        </label>
        <label>
          Use case
          <textarea
            rows={3}
            value={workspace.useCase}
            onChange={(event) => setWorkspace((current) => ({ ...current, useCase: event.target.value }))}
          />
        </label>
        <label>
          Review cadence
          <input
            value={workspace.reviewCadence}
            onChange={(event) => setWorkspace((current) => ({ ...current, reviewCadence: event.target.value }))}
          />
        </label>
        <label className="checkbox-card">
          <input
            checked={workspace.disclaimerAccepted}
            onChange={(event) => setWorkspace((current) => ({ ...current, disclaimerAccepted: event.target.checked }))}
            type="checkbox"
          />
          <span>I acknowledge this workspace uses synthetic contacts and must not connect to real telephony.</span>
        </label>
      </div>

      <div className="panel tall-panel">
        <div className="section-heading">
          <span className="icon-bubble"><CheckCircle2 size={18} /></span>
          <div>
            <p className="panel-label">Setup checklist</p>
            <h2>{completedSteps}/5 foundation steps complete</h2>
          </div>
        </div>
        <div className="checklist">
          <CheckItem done={workspace.teamName.length > 0} label="Team name captured" />
          <CheckItem done={workspace.complianceOwner.length > 0} label="Compliance owner assigned" />
          <CheckItem done={agents.length > 0} label="AI agents seeded" />
          <CheckItem done={numbers.length > 0} label="Simulated phone numbers assigned" />
          <CheckItem done={workspace.disclaimerAccepted} label="Safety disclaimer accepted" />
        </div>

        <div className="agent-availability-list">
          <h3>Agent availability</h3>
          {agents.map((agent) => (
            <div className="availability-row" key={agent.id}>
              <div>
                <strong>{agent.name}</strong>
                <span>{agent.role}</span>
              </div>
              <select
                value={agent.availability}
                onChange={(event) => onAgentAvailabilityChange(agent.id, event.target.value as AgentAvailability)}
              >
                <option value="online">Online</option>
                <option value="busy">Busy</option>
                <option value="offline">Offline</option>
              </select>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function CheckItem({ done, label }: { done: boolean; label: string }) {
  return (
    <div className={done ? 'check-item done' : 'check-item'}>
      <CheckCircle2 size={16} />
      <span>{label}</span>
    </div>
  );
}

function InventorySection({
  agents,
  events,
  numbers,
  onStatusChange,
}: {
  agents: AgentProfile[];
  events: CommunicationEvent[];
  numbers: SimulatedNumber[];
  onStatusChange: (numberId: string, status: NumberStatus) => void;
}) {
  return (
    <section className="panel">
      <div className="section-heading split-heading">
        <div className="section-heading">
          <span className="icon-bubble"><Radio size={18} /></span>
          <div>
            <p className="panel-label">Agent number inventory</p>
            <h2>Simulated phone lines and owners</h2>
          </div>
        </div>
        <p className="subtle-copy">All numbers use reserved 555-style examples and cannot receive or place traffic.</p>
      </div>

      <div className="number-grid">
        {numbers.map((number) => {
          const owner = agents.find((agent) => agent.id === number.ownerAgentId);
          const relatedEvents = events.filter((event) => event.numberId === number.id).length;
          return (
            <article className="number-card" key={number.id}>
              <div className="card-topline">
                <span className={`status-pill ${number.status}`}>{number.status}</span>
                <span>{number.region}</span>
              </div>
              <h3>{number.label}</h3>
              <p className="phone-number">{number.number}</p>
              <p>{number.purpose}</p>
              <div className="capability-row">
                {number.capabilities.map((capability) => (
                  <span key={capability}>{capability === 'call' ? <Phone size={14} /> : <MessageSquare size={14} />} {capability}</span>
                ))}
              </div>
              <dl className="mini-stats">
                <div>
                  <dt>Owner</dt>
                  <dd>{owner?.name ?? 'Unassigned'}</dd>
                </div>
                <div>
                  <dt>Daily volume</dt>
                  <dd>{number.dailyVolume}</dd>
                </div>
                <div>
                  <dt>Failure rate</dt>
                  <dd>{formatPercent(number.failureRate)}</dd>
                </div>
                <div>
                  <dt>Log events</dt>
                  <dd>{relatedEvents}</dd>
                </div>
              </dl>
              <p className="risk-note">{number.riskNotes}</p>
              <div className="card-actions">
                <button onClick={() => onStatusChange(number.id, 'active')} type="button">Activate</button>
                <button onClick={() => onStatusChange(number.id, 'paused')} type="button">Pause</button>
                <button onClick={() => onStatusChange(number.id, 'review')} type="button">Review</button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function ConsoleSection({
  agents,
  draft,
  evaluation,
  events,
  numbers,
  onHandoff,
  onSelectEvent,
  onSimulate,
  selectedEvent,
  selectedEventId,
  setDraft,
}: {
  agents: AgentProfile[];
  draft: DraftCommunication;
  evaluation: RuleEvaluation | undefined;
  events: CommunicationEvent[];
  numbers: SimulatedNumber[];
  onHandoff: (eventId: string) => void;
  onSelectEvent: (eventId: string) => void;
  onSimulate: () => void;
  selectedEvent: CommunicationEvent | undefined;
  selectedEventId: string;
  setDraft: Dispatch<SetStateAction<DraftCommunication>>;
}) {
  return (
    <section className="section-grid console-grid">
      <div className="panel compose-panel">
        <div className="section-heading">
          <span className="icon-bubble"><MessageSquare size={18} /></span>
          <div>
            <p className="panel-label">Mock communication console</p>
            <h2>Simulate inbound or outbound traffic</h2>
          </div>
        </div>
        <div className="form-pair">
          <label>
            Channel
            <select value={draft.channel} onChange={(event) => setDraft((current) => ({ ...current, channel: event.target.value as Channel }))}>
              <option value="call">Call</option>
              <option value="sms">SMS</option>
            </select>
          </label>
          <label>
            Direction
            <select
              value={draft.direction}
              onChange={(event) => setDraft((current) => ({ ...current, direction: event.target.value as Direction }))}
            >
              <option value="inbound">Inbound</option>
              <option value="outbound">Outbound</option>
            </select>
          </label>
        </div>
        <label>
          Simulated number
          <select value={draft.numberId} onChange={(event) => setDraft((current) => ({ ...current, numberId: event.target.value }))}>
            {numbers.map((number) => {
              const owner = agents.find((agent) => agent.id === number.ownerAgentId);
              return (
                <option key={number.id} value={number.id}>
                  {number.label} ({number.status}, {owner?.name ?? 'unassigned'})
                </option>
              );
            })}
          </select>
        </label>
        <div className="form-pair">
          <label>
            Contact name
            <input value={draft.contactName} onChange={(event) => setDraft((current) => ({ ...current, contactName: event.target.value }))} />
          </label>
          <label>
            Contact address
            <input value={draft.contactAddress} onChange={(event) => setDraft((current) => ({ ...current, contactAddress: event.target.value }))} />
          </label>
        </div>
        <label>
          Intent
          <select value={draft.intent} onChange={(event) => setDraft((current) => ({ ...current, intent: event.target.value }))}>
            {intentOptions.map((intent) => (
              <option key={intent} value={intent}>{intent}</option>
            ))}
          </select>
        </label>
        <label>
          Transcript or message body
          <textarea rows={5} value={draft.summary} onChange={(event) => setDraft((current) => ({ ...current, summary: event.target.value }))} />
        </label>
        <label>
          Agent confidence: {formatPercent(draft.confidence)}
          <input
            max="1"
            min="0"
            onChange={(event) => setDraft((current) => ({ ...current, confidence: Number(event.target.value) }))}
            step="0.01"
            type="range"
            value={draft.confidence}
          />
        </label>
        <button className="primary-button full-width" onClick={onSimulate} type="button">
          Run simulated routing decision
        </button>
      </div>

      <div className="panel event-list-panel">
        <div className="section-heading split-heading">
          <div>
            <p className="panel-label">History</p>
            <h2>Communication log</h2>
          </div>
          <span className="event-count">{events.length} events</span>
        </div>
        <div className="event-list">
          {events.map((event) => (
            <button
              className={event.id === selectedEventId ? 'event-row active' : 'event-row'}
              key={event.id}
              onClick={() => onSelectEvent(event.id)}
              type="button"
            >
              <span className={`status-dot ${event.status}`} />
              <div>
                <strong>{event.contactName}</strong>
                <span>{event.direction} {event.channel} · {event.intent}</span>
              </div>
              <time>{new Date(event.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
            </button>
          ))}
        </div>
      </div>

      <div className="panel detail-panel">
        {selectedEvent && evaluation ? (
          <>
            <div className="section-heading split-heading">
              <div>
                <p className="panel-label">Selected interaction</p>
                <h2>{selectedEvent.contactName}</h2>
              </div>
              <span className={`status-pill ${selectedEvent.status}`}>{selectedEvent.status}</span>
            </div>
            <div className="decision-box">
              <span className={`severity ${evaluation.severity}`}>{evaluation.severity}</span>
              <h3>{evaluation.decisionLabel}</h3>
              <p>{evaluation.reasons.join(' ')}</p>
              {evaluation.escalatedTo && <strong>Handoff target: {evaluation.escalatedTo}</strong>}
            </div>
            <div className="transcript">
              {selectedEvent.messages.map((message, index) => (
                <div className={`message ${message.sender}`} key={`${selectedEvent.id}-${index}`}>
                  <span>{message.sender} · {message.at}</span>
                  <p>{message.text}</p>
                </div>
              ))}
            </div>
            <div className="decision-actions">
              {evaluation.actions.map((action) => (
                <span key={action}>{action}</span>
              ))}
            </div>
            <button className="ghost-button full-width" onClick={() => onHandoff(selectedEvent.id)} type="button">
              Mark human handoff accepted
            </button>
          </>
        ) : (
          <p>Select an event to review routing details.</p>
        )}
      </div>
    </section>
  );
}

function RulesSection({
  agents,
  evaluation,
  onAgentAvailabilityChange,
  selectedEvent,
}: {
  agents: AgentProfile[];
  evaluation: RuleEvaluation | undefined;
  onAgentAvailabilityChange: (agentId: string, availability: AgentAvailability) => void;
  selectedEvent: CommunicationEvent | undefined;
}) {
  return (
    <section className="section-grid two-column">
      <div className="panel">
        <div className="section-heading">
          <span className="icon-bubble"><Workflow size={18} /></span>
          <div>
            <p className="panel-label">Rules engine</p>
            <h2>Guardrails applied in priority order</h2>
          </div>
        </div>
        <div className="rules-list">
          {seedRules.map((rule) => (
            <article className="rule-card" key={rule.id}>
              <div>
                <span className="priority-badge">P{rule.priority}</span>
                <strong>{rule.name}</strong>
              </div>
              <p>{rule.condition}</p>
              <span>{rule.action}</span>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="section-heading">
          <span className="icon-bubble"><Activity size={18} /></span>
          <div>
            <p className="panel-label">Live evaluation</p>
            <h2>{selectedEvent ? selectedEvent.summary : 'No event selected'}</h2>
          </div>
        </div>
        {evaluation ? (
          <div className="evaluation-panel">
            <span className={`severity ${evaluation.severity}`}>{evaluation.severity}</span>
            <h3>{evaluation.decisionLabel}</h3>
            <div className="evidence-list">
              {evaluation.reasons.map((reason) => <p key={reason}>{reason}</p>)}
              {evaluation.warnings.map((warning) => <p className="warning-line" key={warning}>{warning}</p>)}
            </div>
          </div>
        ) : (
          <p>Select a console event to view rule output.</p>
        )}

        <div className="agent-availability-list compact">
          <h3>Change availability to test routing</h3>
          {agents.map((agent) => (
            <div className="availability-row" key={agent.id}>
              <div>
                <strong>{agent.name}</strong>
                <span>{agent.contactsLastHour}/{agent.maxContactsPerHour} contacts this hour</span>
              </div>
              <select
                value={agent.availability}
                onChange={(event) => onAgentAvailabilityChange(agent.id, event.target.value as AgentAvailability)}
              >
                <option value="online">Online</option>
                <option value="busy">Busy</option>
                <option value="offline">Offline</option>
              </select>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function DashboardSection({
  agents,
  events,
  metrics,
  numbers,
}: {
  agents: AgentProfile[];
  events: CommunicationEvent[];
  metrics: ReturnType<typeof calculateMetrics>;
  numbers: SimulatedNumber[];
}) {
  return (
    <section className="dashboard-layout">
      <div className="metric-grid">
        <MetricCard icon={<Activity size={20} />} label="Traffic" value={metrics.totalTraffic.toString()} helper="Synthetic events logged" />
        <MetricCard icon={<AlertTriangle size={20} />} label="Failures" value={metrics.failures.toString()} helper="Blocked or failed events" />
        <MetricCard icon={<PauseCircle size={20} />} label="Unanswered" value={metrics.unanswered.toString()} helper="Queued or blocked without reply" />
        <MetricCard icon={<Users size={20} />} label="Handoff rate" value={formatPercent(metrics.handoffRate)} helper="Events escalated to humans" />
      </div>

      <section className="section-grid two-column">
        <div className="panel">
          <div className="section-heading">
            <span className="icon-bubble"><BarChart3 size={18} /></span>
            <div>
              <p className="panel-label">Traffic mix</p>
              <h2>Calls, SMS, outcomes</h2>
            </div>
          </div>
          <div className="bar-list">
            {metrics.bars.map((bar) => (
              <div className="bar-row" key={bar.label}>
                <span>{bar.label}</span>
                <div className="bar-track"><div style={{ width: `${Math.max(bar.percent, 4)}%` }} /></div>
                <strong>{bar.value}</strong>
              </div>
            ))}
          </div>
        </div>

        <div className="panel">
          <div className="section-heading">
            <span className="icon-bubble"><Phone size={18} /></span>
            <div>
              <p className="panel-label">Line health</p>
              <h2>Inventory risk snapshot</h2>
            </div>
          </div>
          <div className="line-health-list">
            {numbers.map((number) => (
              <div className="line-health-row" key={number.id}>
                <div>
                  <strong>{number.label}</strong>
                  <span>{number.dailyVolume} daily events · {formatPercent(number.failureRate)} failure rate</span>
                </div>
                <span className={`status-pill ${number.status}`}>{number.status}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="section-heading split-heading">
          <div className="section-heading">
            <span className="icon-bubble"><Users size={18} /></span>
            <div>
              <p className="panel-label">Agent performance</p>
              <h2>Synthetic handling report</h2>
            </div>
          </div>
          <span className="subtle-copy">{events.length} current-session events included</span>
        </div>
        <div className="performance-table" role="table">
          <div className="table-row table-header" role="row">
            <span>Agent</span>
            <span>Handled</span>
            <span>Resolved</span>
            <span>Handoffs</span>
            <span>Missed</span>
          </div>
          {agents.map((agent) => (
            <div className="table-row" key={agent.id} role="row">
              <span>{agent.name}</span>
              <span>{agent.performance.handled}</span>
              <span>{agent.performance.resolved}</span>
              <span>{agent.performance.handoffs}</span>
              <span>{agent.performance.missed}</span>
            </div>
          ))}
        </div>
      </section>
    </section>
  );
}

function MetricCard({ icon, label, value, helper }: { icon: React.ReactNode; label: string; value: string; helper: string }) {
  return (
    <article className="metric-card">
      <div>{icon}</div>
      <span>{label}</span>
      <strong>{value}</strong>
      <p>{helper}</p>
    </article>
  );
}

function AuditSection({
  agents,
  events,
  metrics,
  numbers,
  onExport,
  workspace,
}: {
  agents: AgentProfile[];
  events: CommunicationEvent[];
  metrics: ReturnType<typeof calculateMetrics>;
  numbers: SimulatedNumber[];
  onExport: () => void;
  workspace: WorkspaceProfile;
}) {
  const reportPreview = {
    workspace: workspace.teamName,
    generatedFor: workspace.complianceOwner,
    agents: agents.length,
    simulatedNumbers: numbers.length,
    events: events.length,
    failures: metrics.failures,
    handoffRate: formatPercent(metrics.handoffRate),
    disclaimerAccepted: workspace.disclaimerAccepted,
  };

  return (
    <section className="section-grid two-column">
      <div className="panel">
        <div className="section-heading">
          <span className="icon-bubble"><Download size={18} /></span>
          <div>
            <p className="panel-label">Compliance export</p>
            <h2>Download audit-ready JSON</h2>
          </div>
        </div>
        <p>
          The report includes workspace settings, inventory, enabled rules, synthetic communications, routing decisions,
          metrics, and a clean-room simulation notice.
        </p>
        <button className="primary-button full-width" onClick={onExport} type="button">
          Export simulated audit report
        </button>
        <div className="audit-checks">
          <CheckItem done={workspace.disclaimerAccepted} label="Safety disclaimer state included" />
          <CheckItem done label="No real telephony provider configured" />
          <CheckItem done label="Synthetic contacts and reserved example numbers only" />
          <CheckItem done label="Rule reasons attached to every exported event" />
        </div>
      </div>

      <div className="panel">
        <div className="section-heading">
          <span className="icon-bubble"><ClipboardList size={18} /></span>
          <div>
            <p className="panel-label">Report preview</p>
            <h2>Export payload summary</h2>
          </div>
        </div>
        <pre className="report-preview">{JSON.stringify(reportPreview, null, 2)}</pre>
      </div>
    </section>
  );
}

function calculateMetrics(events: CommunicationEvent[], agents: AgentProfile[]) {
  const totalTraffic = events.length;
  const failures = events.filter((event) => event.status === 'failed' || event.status === 'blocked').length;
  const unanswered = events.filter((event) => event.unanswered || event.status === 'queued').length;
  const handoffs = events.filter((event) => event.status === 'escalated' || event.messages.some((message) => message.sender === 'human')).length;
  const calls = events.filter((event) => event.channel === 'call').length;
  const sms = events.filter((event) => event.channel === 'sms').length;
  const routed = events.filter((event) => event.status === 'routed' || event.status === 'resolved').length;
  const agentHandled = agents.reduce((sum, agent) => sum + agent.performance.handled, 0);
  const agentResolved = agents.reduce((sum, agent) => sum + agent.performance.resolved, 0);
  const maxBar = Math.max(calls, sms, failures, unanswered, handoffs, routed, 1);

  return {
    totalTraffic,
    failures,
    unanswered,
    handoffs,
    handoffRate: totalTraffic === 0 ? 0 : handoffs / totalTraffic,
    resolutionRate: agentHandled === 0 ? 0 : agentResolved / agentHandled,
    bars: [
      { label: 'Calls', value: calls, percent: (calls / maxBar) * 100 },
      { label: 'SMS', value: sms, percent: (sms / maxBar) * 100 },
      { label: 'Routed or resolved', value: routed, percent: (routed / maxBar) * 100 },
      { label: 'Human handoffs', value: handoffs, percent: (handoffs / maxBar) * 100 },
      { label: 'Failures', value: failures, percent: (failures / maxBar) * 100 },
      { label: 'Unanswered', value: unanswered, percent: (unanswered / maxBar) * 100 },
    ],
  };
}

export default App;
