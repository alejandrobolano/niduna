import { describe, expect, it } from 'vitest';
import { prepareFeedback, type FeedbackDraft } from './feedback';

const draft: FeedbackDraft = {
  category: 'q-a', subject: '  Una duda ', message: '¿Cómo puedo activar los avisos?', email: '', name: '',
};

describe('feedback submission', () => {
  it('does not attach contact or approval metadata by default', () => {
    expect(prepareFeedback(draft)).toEqual({
      category: 'q-a', subject: 'Una duda', message: draft.message, contact_email: null, contact_name: null,
    });
  });
  it('checks private contact fields and trimmed text', () => {
    expect(prepareFeedback({ ...draft, email: 'bad' })).toBe('email');
    expect(prepareFeedback({ ...draft, message: '        ' })).toBe('message');
    expect(prepareFeedback({ ...draft, subject: ' x ' })).toBe('subject');
    expect(prepareFeedback({ ...draft, email: ' a@example.org ' })).toMatchObject({ contact_email: 'a@example.org' });
  });
});
