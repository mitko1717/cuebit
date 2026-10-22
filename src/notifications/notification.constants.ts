export const MAX_SEND_ATTEMPTS = 3;

/** Kinds that are not user tasks: no escalation, no retries, no action buttons of their own. */
export const SERVICE_KINDS = new Set(['check', 'digest']);
