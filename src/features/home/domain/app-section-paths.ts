import type { AppSection } from './app-section';

export const appSectionPaths = {
  handoff: '/relevo',
  history: '/registro',
  summary: '/registro/resumen',
  baby: '/bebe',
  documents: '/bebe/documentos',
  contacts: '/bebe/contactos',
  expenses: '/bebe/gastos',
  medications: '/bebe/medicamentos',
  family: '/familia',
  activity: '/familia/actividad',
} as const satisfies Record<AppSection, string>;

const sections = Object.keys(appSectionPaths) as AppSection[];

export function resolveRequestedAppSection(pathname: string, legacySection?: string): AppSection | undefined {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/') {
    return sections.find((section) => section === legacySection) ?? 'handoff';
  }
  return sections.find((section) => appSectionPaths[section] === path);
}
