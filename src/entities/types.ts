export const KINDS = ['reminder', 'task', 'review', 'checklist', 'todo', 'check', 'digest'] as const;

export type Kind = (typeof KINDS)[number];

export const OCCURRENCE_STATUSES = ['sent', 'snoozed', 'done', 'problem', 'missed', 'error', 'info'] as const;

export type OccurrenceStatus = (typeof OCCURRENCE_STATUSES)[number];

export type UserRole = 'admin' | 'user';

export interface Link {
  label: string;
  url: string;
}

export interface ItemOptions {
  doneLabel?: string;
  snoozeHours?: number;
}

export interface Note {
  at: string;
  text: string;
}

export interface CheckState {
  fails?: number;
  alerted?: boolean;
  fingerprint?: string;
  lastOkAt?: string;
  lastText?: string;
}
