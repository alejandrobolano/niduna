import { describe, expect, it } from 'vitest';

import { shouldShowQuickActionAccess } from './quick-action-visibility';

describe('shouldShowQuickActionAccess', () => {
  it('updates access when stories expand and collapse without scrolling', () => {
    const viewport = { bottomInset: 24, height: 640, scrollOffset: 0, topInset: 8 };
    const visible = { height: 120, y: 496 };
    expect(shouldShowQuickActionAccess(visible, viewport)).toBe(false);
    expect(shouldShowQuickActionAccess({ ...visible, y: 512 }, viewport)).toBe(true);
    expect(shouldShowQuickActionAccess(visible, viewport)).toBe(false);
  });

  it('keeps the floating access hidden while quick actions are visible', () => {
    expect(
      shouldShowQuickActionAccess(
        { height: 80, y: 240 },
        { bottomInset: 20, height: 640, scrollOffset: 0, topInset: 8 },
      ),
    ).toBe(false);
  });

  it('shows the floating access after quick actions leave the viewport', () => {
    expect(
      shouldShowQuickActionAccess(
        { height: 80, y: 240 },
        { bottomInset: 20, height: 640, scrollOffset: 340, topInset: 8 },
      ),
    ).toBe(true);
  });

  it('shows the floating access when stories push the quick actions below the viewport', () => {
    const layout = { height: 100, y: 680 };
    const viewport = { bottomInset: 24, height: 640, scrollOffset: 0, topInset: 8 };

    expect(shouldShowQuickActionAccess(layout, viewport)).toBe(true);
    expect(shouldShowQuickActionAccess(layout, { ...viewport, scrollOffset: 240 })).toBe(false);
  });

  it('protects the compact bottom action area without reserving the navigation twice', () => {
    expect(
      shouldShowQuickActionAccess(
        { height: 80, y: 550 },
        { bottomInset: 20, height: 640, scrollOffset: 0, topInset: 8 },
      ),
    ).toBe(true);
  });
});
