import { describe, expect, it } from 'vitest';

import { appSectionPaths, resolveRequestedAppSection } from './app-section-paths';

describe('app section paths', () => {
  it('resolves every canonical path and gives it precedence over a legacy query', () => {
    for (const [section, path] of Object.entries(appSectionPaths)) {
      expect(resolveRequestedAppSection(path, 'activity')).toBe(section);
      expect(resolveRequestedAppSection(`${path}/`)).toBe(section);
    }
  });

  it('continues to accept all legacy links at the root', () => {
    for (const section of Object.keys(appSectionPaths)) {
      expect(resolveRequestedAppSection('/', section)).toBe(section);
    }
    expect(resolveRequestedAppSection('/')).toBe('handoff');
    expect(resolveRequestedAppSection('/', 'unknown')).toBe('handoff');
  });

  it('does not resolve routes outside the care shell', () => {
    expect(resolveRequestedAppSection('/settings')).toBeUndefined();
    expect(resolveRequestedAppSection('/help')).toBeUndefined();
  });
});
