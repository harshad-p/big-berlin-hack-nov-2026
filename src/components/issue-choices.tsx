import type { Issue } from "../lib/stay-experience";

export function IssueChoices({ issues, onSelect, disabled = false }: {
  issues: Issue[];
  onSelect: (issue: Issue) => void;
  disabled?: boolean;
}) {
  return <div className="issue-options">{issues.map((issue) => <button key={issue.id} disabled={disabled} onClick={() => onSelect(issue)}><span>{issue.label}</span><small>{issue.supported ? "Step-by-step help" : "Contact guidance"}</small></button>)}</div>;
}
