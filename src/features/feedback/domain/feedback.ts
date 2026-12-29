export const categories = { ideas: 'Idea', 'q-a': 'Pregunta', general: 'General' } as const;

export interface Feedback {
  category: keyof typeof categories;
  subject: string;
  message: string;
}

export function prepareFeedback(value: unknown): Feedback | 'invalid' | 'subject' | 'message' | 'privacy' {
  if (!value || typeof value !== 'object' || !('category' in value) ||
      !('subject' in value) || !('message' in value)) return 'invalid';
  const { category } = value;
  if (category !== 'ideas' && category !== 'q-a' && category !== 'general') return 'invalid';
  const subject = typeof value.subject === 'string' ? value.subject.trim() : '';
  const message = typeof value.message === 'string' ? value.message.trim() : '';
  if (subject.length < 3 || subject.length > 120 || /[\r\n]/.test(subject)) return 'subject';
  if (message.length < 10 || message.length > 3000) return 'message';
  if (/@|(?:\d[ .()-]*){9}|https?:\/\//i.test(subject + '\n' + message)) return 'privacy';
  return { category, subject, message };
}
