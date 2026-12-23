import { PRIORITIES, PRIORITY_LABELS } from "@/domain/constants";
import type { Priority } from "@/domain/types";

export type PriorityFilter = "all" | Priority;
export type AssignmentFilter = "all" | "assigned" | "unassigned";

interface FiltersProps {
  priority: PriorityFilter;
  assignment: AssignmentFilter;
  onPriorityChange: (value: PriorityFilter) => void;
  onAssignmentChange: (value: AssignmentFilter) => void;
}

interface Option<T> {
  value: T;
  label: string;
}

const PRIORITY_OPTIONS: Option<PriorityFilter>[] = [
  { value: "all", label: "All" },
  ...PRIORITIES.map((priority) => ({ value: priority, label: PRIORITY_LABELS[priority] })),
];

const ASSIGNMENT_OPTIONS: Option<AssignmentFilter>[] = [
  { value: "all", label: "All" },
  { value: "assigned", label: "Assigned" },
  { value: "unassigned", label: "Unassigned" },
];

interface SegmentedProps<T> {
  name: string;
  legend: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
}

function Segmented<T extends string | number>({ name, legend, options, value, onChange }: SegmentedProps<T>) {
  return (
    <fieldset className="segmented">
      <legend className="field-label">{legend}</legend>
      <div className="segmented-options">
        {options.map((option) => (
          <label key={option.value} className="segmented-option">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Filters({ priority, assignment, onPriorityChange, onAssignmentChange }: FiltersProps) {
  return (
    <div className="filters">
      <Segmented
        name="priority-filter"
        legend="Priority"
        options={PRIORITY_OPTIONS}
        value={priority}
        onChange={onPriorityChange}
      />
      <Segmented
        name="assignment-filter"
        legend="Assignment"
        options={ASSIGNMENT_OPTIONS}
        value={assignment}
        onChange={onAssignmentChange}
      />
    </div>
  );
}
