import { SKILL_LABELS } from "@/domain/constants";
import type { AgentSummary } from "@/domain/types";

interface AgentCapacityProps {
  agents: AgentSummary[];
}

function usagePercent(agent: AgentSummary): number {
  return agent.capacity === 0 ? 100 : Math.round((agent.assignedEffort / agent.capacity) * 100);
}

export function AgentCapacity({ agents }: AgentCapacityProps) {
  return (
    <section className="panel" aria-labelledby="agents-heading">
      <h2 id="agents-heading" className="section-title">
        Agent capacity
      </h2>
      <ul className="agent-strip">
        {agents.map((agent) => (
          <li key={agent.id} className="agent-card">
            <div className="agent-header">
              <span className="agent-name">{agent.name}</span>
              <span className="muted mono">{agent.id}</span>
            </div>
            <ul className="chip-list" aria-label={`${agent.name} skills`}>
              {agent.skills.map((skill) => (
                <li key={skill} className="chip">
                  {SKILL_LABELS[skill]}
                </li>
              ))}
            </ul>
            <div className="capacity-row">
              <span>
                <strong>{agent.assignedEffort}</strong> / {agent.capacity} used
              </span>
              <span className="muted">{agent.remainingCapacity} left</span>
            </div>
            <div className="capacity-track" aria-hidden="true">
              <div className="capacity-fill" style={{ width: `${usagePercent(agent)}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
