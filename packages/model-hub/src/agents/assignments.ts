import type { AgentAssignment, AgentRole } from "../types";
const ROLES: AgentRole[] = ["architect", "planner", "coder", "debugger", "tester", "reviewer", "vision", "fast"];
export class AgentAssignmentManager {
  private readonly assignments = new Map<AgentRole, AgentAssignment>();
  constructor(initial: AgentAssignment[] = []) {
    for (const role of ROLES) this.assignments.set(role, { role, fallbackModelIds: [] });
    for (const item of initial) this.set(item);
  }
  get(role: AgentRole): AgentAssignment {
    const value = this.assignments.get(role);
    if (!value) throw new Error("Unknown agent role: " + role);
    return { ...value, fallbackModelIds: [...value.fallbackModelIds], ...(value.preferredProviderIds ? { preferredProviderIds: [...value.preferredProviderIds] } : {}) };
  }
  list(): AgentAssignment[] { return ROLES.map((role) => this.get(role)); }
  set(value: AgentAssignment): void {
    if (!ROLES.includes(value.role)) throw new Error("Unknown agent role: " + value.role);
    this.assignments.set(value.role, { ...value, fallbackModelIds: [...value.fallbackModelIds] });
  }
}