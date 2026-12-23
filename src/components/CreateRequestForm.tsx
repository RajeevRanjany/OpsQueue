"use client";

import { type FormEvent, useRef, useState } from "react";
import { ApiError } from "@/client/api";
import {
  EFFORT_MAX,
  EFFORT_MIN,
  PRIORITIES,
  PRIORITY_LABELS,
  SKILLS,
  SKILL_LABELS,
} from "@/domain/constants";
import type { FieldErrors, NewRequestInput, RequestView } from "@/domain/types";
import { validateNewRequest } from "@/domain/validation";
import { Feedback } from "./Feedback";

interface CreateRequestFormProps {
  disabled: boolean;
  submitting: boolean;
  onCreate: (input: NewRequestInput) => Promise<RequestView>;
}

interface FormValues {
  title: string;
  priority: string;
  skill: string;
  effortPoints: string;
}

const EMPTY_FORM: FormValues = { title: "", priority: "2", skill: "", effortPoints: "1" };

const FIELD_ORDER: (keyof FormValues)[] = ["title", "priority", "skill", "effortPoints"];

type FormOutcome = { kind: "created"; id: string } | { kind: "error"; message: string } | null;

function toNumberOrRaw(value: string): number | string | undefined {
  if (value.trim() === "") {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isNaN(parsed) ? value : parsed;
}

function toPayload(values: FormValues): Record<string, unknown> {
  return {
    title: values.title,
    priority: toNumberOrRaw(values.priority),
    skill: values.skill === "" ? undefined : values.skill,
    effortPoints: toNumberOrRaw(values.effortPoints),
  };
}

function errorId(field: keyof FormValues): string {
  return `create-${field}-error`;
}

function FieldError({ field, message }: { field: keyof FormValues; message: string | undefined }) {
  return message ? (
    <p id={errorId(field)} className="field-error">
      {message}
    </p>
  ) : null;
}

export function CreateRequestForm({ disabled, submitting, onCreate }: CreateRequestFormProps) {
  const [values, setValues] = useState<FormValues>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [outcome, setOutcome] = useState<FormOutcome>(null);
  const formRef = useRef<HTMLFormElement>(null);

  function update(field: keyof FormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function focusFirstInvalid(errors: FieldErrors) {
    const first = FIELD_ORDER.find((field) => errors[field]);
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    }
  }

  function showErrors(errors: FieldErrors, message: string | null) {
    setFieldErrors(errors);
    setOutcome(message ? { kind: "error", message } : null);
    focusFirstInvalid(errors);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) {
      return;
    }
    const validation = validateNewRequest(toPayload(values));
    if (!validation.ok) {
      showErrors(validation.fields, null);
      return;
    }
    setOutcome(null);
    try {
      const created = await onCreate(validation.value);
      setValues(EMPTY_FORM);
      setFieldErrors({});
      setOutcome({ kind: "created", id: created.id });
    } catch (error) {
      if (error instanceof ApiError) {
        showErrors(error.fields, error.message);
      } else {
        showErrors({}, "The request could not be created. Please try again.");
      }
    }
  }

  function fieldProps(field: keyof FormValues) {
    const invalid = Boolean(fieldErrors[field]);
    return {
      id: `create-${field}`,
      name: field,
      value: values[field],
      "aria-invalid": invalid,
      "aria-describedby": invalid ? errorId(field) : undefined,
      className: invalid ? "input input-invalid" : "input",
    };
  }

  return (
    <section className="panel" aria-labelledby="create-heading">
      <h2 id="create-heading" className="section-title">
        New request
      </h2>
      <form ref={formRef} className="create-form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="create-title" className="field-label">
            Title
          </label>
          <input
            {...fieldProps("title")}
            type="text"
            autoComplete="off"
            placeholder="e.g. Fix login page"
            onChange={(event) => update("title", event.target.value)}
          />
          <FieldError field="title" message={fieldErrors.title} />
        </div>

        <div className="field-row">
          <div className="field">
            <label htmlFor="create-priority" className="field-label">
              Priority
            </label>
            <select {...fieldProps("priority")} onChange={(event) => update("priority", event.target.value)}>
              {PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {PRIORITY_LABELS[priority]}
                </option>
              ))}
            </select>
            <FieldError field="priority" message={fieldErrors.priority} />
          </div>

          <div className="field">
            <label htmlFor="create-skill" className="field-label">
              Skill
            </label>
            <select {...fieldProps("skill")} onChange={(event) => update("skill", event.target.value)}>
              <option value="">Choose a skill</option>
              {SKILLS.map((skill) => (
                <option key={skill} value={skill}>
                  {SKILL_LABELS[skill]}
                </option>
              ))}
            </select>
            <FieldError field="skill" message={fieldErrors.skill} />
          </div>

          <div className="field">
            <label htmlFor="create-effortPoints" className="field-label">
              Effort points
            </label>
            <input
              {...fieldProps("effortPoints")}
              type="number"
              inputMode="numeric"
              min={EFFORT_MIN}
              max={EFFORT_MAX}
              step={1}
              onChange={(event) => update("effortPoints", event.target.value)}
            />
            <FieldError field="effortPoints" message={fieldErrors.effortPoints} />
          </div>
        </div>

        <button type="submit" className="button button-primary" disabled={disabled}>
          {submitting ? "Adding request…" : "Add request"}
        </button>

        <div aria-live="polite" role="status" className="form-status">
          {outcome?.kind === "created" && (
            <Feedback tone="success" title={`Request ${outcome.id} added`}>
              <p>It will be placed on the next assignment run.</p>
            </Feedback>
          )}
        </div>
        <div aria-live="assertive" role="alert" className="form-status">
          {outcome?.kind === "error" && <Feedback tone="error" title={outcome.message} />}
        </div>
      </form>
    </section>
  );
}
