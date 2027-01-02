export interface StorySlide {
  headline: string;
  caption: string;
  image?: string;
}

export interface EditorialStory {
  title: string;
  slides: StorySlide[];
}

export interface StoryCampaign extends EditorialStory {
  startsAt: string;
  endsAt: string;
}

function shortText(value: unknown, limit: number): value is string {
  return typeof value === 'string' && !!value.trim() && value.length <= limit;
}

function validSlide(value: unknown): value is StorySlide {
  if (!value || typeof value !== 'object' ||
      !('headline' in value && shortText(value.headline, 64)) ||
      !('caption' in value && shortText(value.caption, 400))) return false;
  return !('image' in value) || (shortText(value.image, 512) &&
    /^https:\/\/(app\.|dev\.)?niduna\.com\/[\w./-]+\.(jpg|jpeg|png|webp)$/i.test(value.image));
}

function validStory(value: unknown): value is EditorialStory {
  return !!value && typeof value === 'object' &&
    'title' in value && shortText(value.title, 24) &&
    'slides' in value && Array.isArray(value.slides) &&
    value.slides.length > 0 && value.slides.length <= 8 && value.slides.every(validSlide);
}

function publicStory({ title, slides }: EditorialStory): EditorialStory {
  return { title, slides: slides.map(({ headline, caption, image }) => ({ headline, caption, image })) };
}

export function activeStories(input: unknown, now: number): StoryCampaign[] {
  if (!Array.isArray(input)) return [];
  return input.filter((story): story is StoryCampaign =>
    story && shortText(story.startsAt, 32) && Date.parse(story.startsAt) <= now &&
    shortText(story.endsAt, 32) && now < Date.parse(story.endsAt) && validStory(story))
    .slice(0, 5).map(story => ({ ...publicStory(story), startsAt: story.startsAt, endsAt: story.endsAt }));
}

export interface Holiday extends EditorialStory {
  month: number;
  day: number;
}

export function readCalendar(input: unknown): Holiday[] {
  if (!Array.isArray(input)) return [];
  return input.filter((item): item is Holiday =>
    item && item.enabled !== false && Number.isInteger(item.month) && item.month >= 1 && item.month <= 12 &&
    Number.isInteger(item.day) && item.day >= 1 && item.day <= new Date(2000, item.month, 0).getDate() &&
    validStory(item)).map(item => ({ ...publicStory(item), month: item.month, day: item.day }));
}

export function readStorySettings(input: unknown) {
  const values = input && typeof input === 'object' ? input : {};
  const days = 'wrappedVisibleDays' in values ? values.wrappedVisibleDays : undefined;
  return {
    wrappedVisibleDays: days === 1 || days === 2 ? days : 3,
    monthlyWrapped: !('monthlyWrapped' in values) || values.monthlyWrapped !== false,
    annualWrapped: !('annualWrapped' in values) || values.annualWrapped !== false,
    holidays: !('holidays' in values) || values.holidays !== false,
    announcements: !('announcements' in values) || values.announcements !== false,
  };
}
