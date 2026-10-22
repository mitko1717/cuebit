import { messages, type Messages, type Translate } from '../i18n/i18n';

/**
 * A mistake in user input: shown to the user as is (in their language), not logged as a failure.
 * `message` holds the English text for logs and non-chat callers (seed CLI).
 */
export class UserError extends Error {
  constructor(private readonly translate: Translate) {
    super(translate(messages('en')));
  }

  render(m: Messages): string {
    return this.translate(m);
  }
}
