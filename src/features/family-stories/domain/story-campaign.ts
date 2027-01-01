export interface StorySlide {
  headline: string;
  caption: string;
  image?: string;
}

export interface StoryCampaign {
  title: string;
  startsAt: string;
  endsAt: string;
  slides: StorySlide[];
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

export function activeStories(input: unknown, now: number): StoryCampaign[] {
  if (!Array.isArray(input)) return [];
  return input.slice(0, 5).filter((story): story is StoryCampaign =>
    story && shortText(story.title, 24) &&
    shortText(story.startsAt, 32) && Date.parse(story.startsAt) <= now &&
    shortText(story.endsAt, 32) && now < Date.parse(story.endsAt) &&
    Array.isArray(story.slides) && story.slides.length > 0 &&
    story.slides.length <= 8 && story.slides.every(validSlide));
}
