import { PENDING_ASSIGNMENT_LABEL, PRIORITY_LABELS, SKILL_LABELS, UNASSIGNED_REASON_LABELS } from "@/domain/constants";
import type { RequestView } from "@/domain/types";

interface RequestListProps {
  requests: RequestView[];
}

function PriorityBadge({ request }: { request: RequestView }) {
  return <span className={`badge priority-${request.priority}`}>{PRIORITY_LABELS[request.priority]}</span>;
}

function AssignmentStatus({ request }: { request: RequestView }) {
  if (request.assignedAgent) {
    return (
      <span className="status status-assigned">
        <span className="status-icon" aria-hidden="true">
          ✓
        </span>
        <span>
          Assigned to <strong>{request.assignedAgent.name}</strong>
        </span>
      </span>
    );
  }
  if (request.unassignedReason) {
    return (
      <span className="status status-blocked">
        <span className="status-icon" aria-hidden="true">
          !
        </span>
        <span>
          <span className="visually-hidden">Unassigned: </span>
          {UNASSIGNED_REASON_LABELS[request.unassignedReason]}
        </span>
      </span>
    );
  }
  return (
    <span className="status status-waiting">
      <span className="status-icon" aria-hidden="true">
        …
      </span>
      <span>
        <span className="visually-hidden">Unassigned: </span>
        {PENDING_ASSIGNMENT_LABEL}
      </span>
    </span>
  );
}

function effortLabel(points: number): string {
  return `${points} ${points === 1 ? "point" : "points"}`;
}

export function RequestList({ requests }: RequestListProps) {
  return (
    <>
      <table className="request-table">
        <caption className="visually-hidden">Requests</caption>
        <thead>
          <tr>
            <th scope="col">ID</th>
            <th scope="col">Title</th>
            <th scope="col">Priority</th>
            <th scope="col">Skill</th>
            <th scope="col">Effort</th>
            <th scope="col">Assignment</th>
          </tr>
        </thead>
        <tbody>
          {requests.map((request) => (
            <tr key={request.id}>
              <td className="mono">{request.id}</td>
              <td className="title-cell">{request.title}</td>
              <td>
                <PriorityBadge request={request} />
              </td>
              <td>{SKILL_LABELS[request.skill]}</td>
              <td>{effortLabel(request.effortPoints)}</td>
              <td>
                <AssignmentStatus request={request} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="request-cards">
        {requests.map((request) => (
          <li key={request.id} className="request-card">
            <div className="request-card-top">
              <span className="mono muted">{request.id}</span>
              <PriorityBadge request={request} />
            </div>
            <p className="request-card-title">{request.title}</p>
            <dl className="request-card-meta">
              <div>
                <dt>Skill</dt>
                <dd>{SKILL_LABELS[request.skill]}</dd>
              </div>
              <div>
                <dt>Effort</dt>
                <dd>{effortLabel(request.effortPoints)}</dd>
              </div>
            </dl>
            <AssignmentStatus request={request} />
          </li>
        ))}
      </ul>
    </>
  );
}
