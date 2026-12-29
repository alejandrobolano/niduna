export type FeedbackCategory = 'ideas' | 'q-a' | 'general';

export interface FeedbackDraft {
  category: FeedbackCategory;
  subject: string;
  message: string;
  name: string;
  email: string;
}

export function prepareFeedback(draft: FeedbackDraft) {
  const subject = draft.subject.trim();
  const message = draft.message.trim();
  const email = draft.email.trim();
  const name = draft.name.trim();
  if (subject.length < 3 || subject.length > 120) return 'subject';
  if (message.length < 10 || message.length > 3000) return 'message';
  if (name.length > 80) return 'name';
  if (email && (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))) return 'email';
  return { category: draft.category, subject, message, contact_name: name || null, contact_email: email || null };
}
