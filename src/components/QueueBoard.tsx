"use client";

import { useEffect, useMemo, useState } from "react";
import { ApiError, createRequest, fetchAgents, fetchRequests, runAssignment } from "@/client/api";
import { UNASSIGNED_REASON_LABELS } from "@/domain/constants";
import type { AgentSummary, NewRequestInput, RequestView, RunSummary } from "@/domain/types";
import { AgentCapacity } from "./AgentCapacity";
import { CreateRequestForm } from "./CreateRequestForm";
import { Feedback } from "./Feedback";
import { type AssignmentFilter, Filters, type PriorityFilter } from "./Filters";
import { RequestList } from "./RequestList";

type QueueState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; agents: AgentSummary[]; requests: RequestView[] };
type Activity = "idle" | "running" | "submitting";
type RunFeedback = { kind: "summary"; summary: RunSummary } | { kind: "error"; message: string } | null;

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

async function fetchQueue(): Promise<QueueState> {
  try {
    const [agents, requests] = await Promise.all([fetchAgents(), fetchRequests()]);
    return { status: "ready", agents, requests };
  } catch (error) {
    return { status: "error", message: errorMessage(error, "The queue could not be loaded.") };
  }
}

function pluralise(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

function matchesFilters(request: RequestView, priority: PriorityFilter, assignment: AssignmentFilter): boolean {
  const priorityMatches = priority === "all" || request.priority === priority;
  const isAssigned = request.assignedAgent !== null;
  const assignmentMatches =
    assignment === "all" || (assignment === "assigned" ? isAssigned : !isAssigned);
  return priorityMatches && assignmentMatches;
}

function RunResult({ feedback }: { feedback: RunFeedback }) {
  if (!feedback) {
    return null;
  }
  if (feedback.kind === "error") {
    return <Feedback tone="error" title={`Assignment run failed: ${feedback.message}`} />;
  }
  const { summary } = feedback;
  const title = `${pluralise(summary.assignedCount, "request")} assigned`;
  if (summary.unassigned.length === 0) {
    return (
      <Feedback tone="success" title={title}>
        <p>Every request in the queue is assigned.</p>
      </Feedback>
    );
  }
  return (
    <Feedback tone={summary.assignedCount > 0 ? "success" : "info"} title={title}>
      <p>{pluralise(summary.unassigned.length, "request")} still unassigned:</p>
      <ul className="run-unassigned">
        {summary.unassigned.map((item) => (
          <li key={item.requestId}>
            <span className="mono">{item.requestId}</span>
            <span aria-hidden="true"> · </span>
            <span className="visually-hidden">: </span>
            {UNASSIGNED_REASON_LABELS[item.reason]}
          </li>
        ))}
      </ul>
    </Feedback>
  );
}

export function QueueBoard() {
  const [queue, setQueue] = useState<QueueState>({ status: "loading" });
  const [activity, setActivity] = useState<Activity>("idle");
  const [runFeedback, setRunFeedback] = useState<RunFeedback>(null);
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("all");
  const [assignmentFilter, setAssignmentFilter] = useState<AssignmentFilter>("all");

  useEffect(() => {
    let cancelled = false;
    fetchQueue().then((next) => {
      if (!cancelled) {
        setQueue(next);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function reloadQueue() {
    setQueue(await fetchQueue());
  }

  function retryLoad() {
    setQueue({ status: "loading" });
    void reloadQueue();
  }

  async function handleRun() {
    if (activity !== "idle") {
      return;
    }
    setActivity("running");
    setRunFeedback(null);
    try {
      const summary = await runAssignment();
      setRunFeedback({ kind: "summary", summary });
      await reloadQueue();
    } catch (error) {
      setRunFeedback({ kind: "error", message: errorMessage(error, "Please try again.") });
    } finally {
      setActivity("idle");
    }
  }

  async function handleCreate(input: NewRequestInput): Promise<RequestView> {
    setActivity("submitting");
    try {
      const created = await createRequest(input);
      await reloadQueue();
      return created;
    } finally {
      setActivity("idle");
    }
  }

  const agents = queue.status === "ready" ? queue.agents : [];
  const requests = useMemo(() => (queue.status === "ready" ? queue.requests : []), [queue]);
  const visibleRequests = useMemo(
    () => requests.filter((request) => matchesFilters(request, priorityFilter, assignmentFilter)),
    [requests, priorityFilter, assignmentFilter],
  );
  const assignedCount = requests.filter((request) => request.assignedAgent !== null).length;
  const isReady = queue.status === "ready";
  const isBusy = activity !== "idle" || !isReady;
  const filtersActive = priorityFilter !== "all" || assignmentFilter !== "all";

  function clearFilters() {
    setPriorityFilter("all");
    setAssignmentFilter("all");
  }

  return (
    <div className="page">
      <header className="app-header">
        <div className="app-header-inner">
          <div>
            <p className="eyebrow">QuickOps</p>
            <h1 className="app-title">Ops Queue</h1>
          </div>
          <button type="button" className="button button-primary" onClick={handleRun} disabled={isBusy}>
            {activity === "running" ? "Running assignment…" : "Run assignment"}
          </button>
        </div>
      </header>

      <main className="content">
        <div aria-live="polite" className="run-feedback">
          <RunResult feedback={runFeedback} />
        </div>

        {queue.status === "loading" && (
          <div className="panel loading" role="status">
            <span className="spinner" aria-hidden="true" />
            Loading the queue…
          </div>
        )}

        {queue.status === "error" && (
          <div role="alert">
            <Feedback
              tone="error"
              title="The queue could not be loaded"
              action={
                <button type="button" className="button button-secondary" onClick={retryLoad}>
                  Try again
                </button>
              }
            >
              <p>{queue.message}</p>
            </Feedback>
          </div>
        )}

        {isReady && (
          <>
            <section aria-label="Queue summary">
              <dl className="summary">
                <div className="summary-item">
                  <dt>Total requests</dt>
                  <dd>{requests.length}</dd>
                </div>
                <div className="summary-item">
                  <dt>Assigned</dt>
                  <dd>{assignedCount}</dd>
                </div>
                <div className="summary-item">
                  <dt>Unassigned</dt>
                  <dd>{requests.length - assignedCount}</dd>
                </div>
              </dl>
            </section>

            <AgentCapacity agents={agents} />

            <div className="workspace">
              <section className="panel queue-panel" aria-labelledby="queue-heading">
                <div className="queue-heading-row">
                  <h2 id="queue-heading" className="section-title">
                    Requests
                  </h2>
                  <p className="muted" aria-live="polite">
                    Showing {visibleRequests.length} of {requests.length}
                  </p>
                </div>
                <Filters
                  priority={priorityFilter}
                  assignment={assignmentFilter}
                  onPriorityChange={setPriorityFilter}
                  onAssignmentChange={setAssignmentFilter}
                />
                {requests.length === 0 ? (
                  <div className="empty-state">
                    <p className="empty-title">The queue is empty</p>
                    <p className="muted">Add a request with the form to get started.</p>
                  </div>
                ) : visibleRequests.length === 0 ? (
                  <div className="empty-state">
                    <p className="empty-title">No requests match these filters</p>
                    {filtersActive && (
                      <button type="button" className="button button-secondary" onClick={clearFilters}>
                        Clear filters
                      </button>
                    )}
                  </div>
                ) : (
                  <RequestList requests={visibleRequests} />
                )}
              </section>

              <CreateRequestForm
                disabled={isBusy}
                submitting={activity === "submitting"}
                onCreate={handleCreate}
              />
            </div>
          </>
        )}
      </main>
    </div>
  );
}
