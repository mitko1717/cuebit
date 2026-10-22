export interface FormatSpecParams {
  slug: string;
  timezone: string;
  /** Item kinds the agent may use, already formatted: `reminder`, `task`, ... */
  kinds: string;
  /** Check types available to regular users, already formatted. */
  checkTypes: string;
}

/** One language version of the agent prompt. */
export interface PromptTemplate {
  intro: (target: string) => string;
  projectTarget: (name: string, slug: string) => string;
  genericTarget: string;
  contextGuide: string;
  notificationsGuide: string;
  formatSpec: (params: FormatSpecParams) => string;
  newProjectNote: string;
  currentState: (json: string) => string;
  returnSection: (slug: string) => string;
}
