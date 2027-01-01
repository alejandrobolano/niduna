import type { BabyContact } from '@/features/baby-contacts/domain/baby-contact';
import {
  createReportSafeName,
  escapeReportHtml,
  formatReportDateTime,
  nuniReportLogo,
} from './care-report-html';
import {
  careEventLabels,
  describeCareEvent,
} from './care-event-description';
import { getDurationMinutes } from './care-snapshot';
import type { CareEvent } from '../domain/care-event';
import { formatCareDuration } from '../domain/care-time';
import { formatFeedingVolume, type FeedingVolumeUnit } from '../domain/feeding-volume';

export type CareReportColumn = 'date' | 'type' | 'detail' | 'author';

export const careReportColumns = [
  { label: 'Fecha', value: 'date' },
  { label: 'Tipo', value: 'type' },
  { label: 'Detalle', value: 'detail' },
  { label: 'Registrado por', value: 'author' },
] satisfies { label: string; value: CareReportColumn }[];

export interface CareReportInput {
  babyName: string;
  columns: CareReportColumn[];
  contacts: BabyContact[];
  events: CareEvent[];
  familyName: string;
  filterLabel: string;
  generatedAt?: Date;
  volumeUnit?: FeedingVolumeUnit;
}

interface CareReportSummary {
  diaper: { both: number; dirty: number; total: number; wet: number };
  feeding: { averageIntervalMinutes?: number; count: number; totalAmountMilliliters: number };
  noteCount: number;
  sleepMinutes: number;
}

function summarizeEvents(events: CareEvent[]): CareReportSummary {
  const feedings = events
    .filter((event) => event.type === 'feeding')
    .sort((left, right) => Date.parse(left.occurredAt) - Date.parse(right.occurredAt));
  const feedingIntervals = feedings.slice(1).map((event, index) =>
    Math.max(
      0,
      Math.round(
        (Date.parse(event.occurredAt) - Date.parse(feedings[index].occurredAt)) / 60_000,
      ),
    ),
  );
  const diapers = events.filter((event) => event.type === 'diaper');

  return {
    diaper: {
      both: diapers.filter((event) => event.condition === 'both').length,
      dirty: diapers.filter((event) => event.condition === 'dirty').length,
      total: diapers.length,
      wet: diapers.filter((event) => event.condition === 'wet').length,
    },
    feeding: {
      averageIntervalMinutes: feedingIntervals.length > 0
        ? Math.round(
            feedingIntervals.reduce((total, interval) => total + interval, 0) /
              feedingIntervals.length,
          )
        : undefined,
      count: feedings.length,
      totalAmountMilliliters: feedings.reduce(
        (total, event) => total + (event.amountMilliliters ?? 0),
        0,
      ),
    },
    noteCount: events.filter((event) => event.type === 'note').length,
    sleepMinutes: events.reduce(
      (total, event) =>
        event.type === 'sleep' && event.endedAt
          ? total + getDurationMinutes(event.occurredAt, event.endedAt)
          : total,
      0,
    ),
  };
}

function formatPeriod(events: CareEvent[]): string {
  if (events.length === 0) return 'Sin registros';
  const times = events.map((event) => Date.parse(event.occurredAt));
  const format = (value: number) => new Intl.DateTimeFormat('es-ES', {
    dateStyle: 'medium',
  }).format(new Date(value));
  const start = format(Math.min(...times));
  const end = format(Math.max(...times));
  return start === end ? start : `${start} - ${end}`;
}

function renderSummaryCards(events: CareEvent[], volumeUnit: FeedingVolumeUnit): string {
  const summary = summarizeEvents(events);
  const eventTypes = new Set(events.map((event) => event.type));
  const cards = [
    eventTypes.has('feeding')
      ? `<article class="summary-card coral">
          <span>ALIMENTACIÓN</span>
          <strong>${summary.feeding.count} ${summary.feeding.count === 1 ? 'toma' : 'tomas'}</strong>
          <p>${formatFeedingVolume(summary.feeding.totalAmountMilliliters, volumeUnit)} registrados${summary.feeding.averageIntervalMinutes ? ` · intervalo medio ${formatCareDuration(summary.feeding.averageIntervalMinutes)}` : ''}</p>
        </article>`
      : '',
    eventTypes.has('diaper')
      ? `<article class="summary-card butter">
          <span>PAÑALES</span>
          <strong>${summary.diaper.total} ${summary.diaper.total === 1 ? 'cambio' : 'cambios'}</strong>
          <p>${summary.diaper.wet} pipí · ${summary.diaper.dirty} caca · ${summary.diaper.both} mixtos</p>
        </article>`
      : '',
    eventTypes.has('sleep')
      ? `<article class="summary-card lavender">
          <span>SUEÑO</span>
          <strong>${formatCareDuration(summary.sleepMinutes)}</strong>
          <p>Tiempo de sueño finalizado en el período</p>
        </article>`
      : '',
    eventTypes.has('note')
      ? `<article class="summary-card aqua">
          <span>NOTAS</span>
          <strong>${summary.noteCount} ${summary.noteCount === 1 ? 'nota' : 'notas'}</strong>
          <p>Información compartida por la familia</p>
        </article>`
      : '',
  ].filter(Boolean);

  return cards.length > 0
    ? `<section class="summary-grid">${cards.join('')}</section>`
    : '';
}

function renderContacts(contacts: BabyContact[]): string {
  if (contacts.length === 0) return '';

  return `<section class="contacts">
    <h2>Contactos incluidos</h2>
    <div class="contact-grid">
      ${contacts.map((contact) => `
        <article class="contact">
          <strong>${escapeReportHtml(contact.name)}</strong>
          ${contact.contactPerson ? `<span>${escapeReportHtml(contact.contactPerson)}</span>` : ''}
          ${contact.phone ? `<span>${escapeReportHtml(contact.phone)}</span>` : ''}
          ${contact.address ? `<span>${escapeReportHtml(contact.address)}</span>` : ''}
        </article>`).join('')}
    </div>
  </section>`;
}

async function renderTable(events: CareEvent[], columns: CareReportColumn[], volumeUnit: FeedingVolumeUnit): Promise<string> {
  const headers: Record<CareReportColumn, string> = {
    author: 'Registrado por',
    date: 'Fecha',
    detail: 'Detalle',
    type: 'Tipo',
  };

  const rows: string[] = [];
  for (const event of events) {
    if (rows.length % 100 === 0) await new Promise<void>((resolve) => setTimeout(resolve, 0));
    const cells = columns.map((column) => {
      let value: string;
      switch (column) {
        case 'date': value = formatReportDateTime(event.occurredAt); break;
        case 'detail': value = describeCareEvent(event, volumeUnit); break;
        case 'author': value = event.recordedByName ?? 'Un familiar'; break;
        case 'type': value = careEventLabels[event.type]; break;
      }
      return `<td class="${column}">${escapeReportHtml(value)}</td>`;
    });
    rows.push(`<tr>${cells.join('')}</tr>`);
  }
  return `<table>
    <thead><tr>${columns.map((column) => `<th class="${column}">${headers[column]}</th>`).join('')}</tr></thead>
    <tbody>
      ${rows.join('')}
    </tbody>
  </table>`;
}

export async function createCareReportHtml({
  babyName,
  columns,
  contacts,
  events,
  familyName,
  filterLabel,
  generatedAt = new Date(),
  volumeUnit = 'ml',
}: CareReportInput): Promise<string> {
  const safeBabyName = escapeReportHtml(babyName);
  const safeFamilyName = escapeReportHtml(familyName);
  const generatedLabel = formatReportDateTime(generatedAt);

  return `<!DOCTYPE html>
  <html lang="es">
    <head>
      <meta charset="utf-8"/>
      <meta name="viewport" content="width=device-width, initial-scale=1"/>
      <title>Informe de ${safeBabyName} · Niduna</title>
      <style>
        @page { size: A4 portrait; margin: 14mm 13mm; }
        * { box-sizing: border-box; }
        html, body { margin: 0; padding: 0; background: #fff; color: #18234B; font-family: Arial, Helvetica, sans-serif; font-size: 10.5px; }
        body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        header { align-items: center; border-bottom: 1px solid #E7DFCC; display: flex; justify-content: space-between; margin-bottom: 16px; padding-bottom: 10px; }
        .brand { align-items: center; display: flex; gap: 9px; }
        .brand svg { height: 36px; width: 36px; }
        .brand strong { display: block; font-size: 18px; }
        .brand span, .context span { color: #66708F; display: block; font-size: 9px; margin-top: 2px; }
        .context { text-align: right; }
        .context strong { font-size: 11px; }
        .eyebrow { color: #FF756B; font-size: 9px; font-weight: 800; letter-spacing: 1.2px; margin: 0 0 5px; }
        h1 { font-size: 25px; line-height: 1.05; margin: 0; }
        .lead { color: #66708F; font-size: 10.5px; margin: 7px 0 12px; }
        .scope { border: 1px solid #D4E8E8; border-radius: 10px; display: grid; grid-template-columns: repeat(4, 1fr); margin-bottom: 13px; overflow: hidden; }
        .scope div { border-right: 1px solid #D4E8E8; padding: 7px 9px; }
        .scope div:last-child { border-right: 0; }
        .scope span { color: #66708F; display: block; font-size: 8px; font-weight: 800; letter-spacing: .5px; margin-bottom: 3px; }
        .scope strong { font-size: 9.5px; line-height: 1.3; }
        .summary-grid { display: grid; gap: 7px; grid-template-columns: repeat(4, 1fr); margin-bottom: 13px; }
        .summary-card { background: #fff; border: 1px solid #E7DFCC; border-radius: 10px; border-top-width: 4px; min-height: 64px; padding: 8px 9px; }
        .summary-card.coral { border-top-color: #FF8F86; }
        .summary-card.butter { border-top-color: #F1CF61; }
        .summary-card.lavender { border-top-color: #B79AE4; }
        .summary-card.aqua { border-top-color: #82D4D1; }
        .summary-card span { color: #66708F; display: block; font-size: 7.5px; font-weight: 800; letter-spacing: .4px; }
        .summary-card strong { display: block; font-size: 14px; margin: 5px 0 3px; }
        .summary-card p { color: #66708F; font-size: 8px; line-height: 1.25; margin: 0; }
        h2 { font-size: 13px; margin: 0 0 7px; }
        .contacts { margin-bottom: 13px; }
        .contact-grid { display: grid; gap: 7px; grid-template-columns: repeat(2, 1fr); }
        .contact { border: 1px solid #E7DFCC; border-radius: 8px; padding: 7px 9px; }
        .contact strong, .contact span { display: block; }
        .contact span { color: #66708F; font-size: 8.5px; margin-top: 2px; }
        table { border-collapse: collapse; table-layout: fixed; width: 100%; }
        thead { display: table-header-group; }
        tr { break-inside: avoid; page-break-inside: avoid; }
        th { background: #DFF5F6; color: #18234B; font-size: 8px; letter-spacing: .3px; padding: 7px; text-align: left; text-transform: uppercase; }
        td { border-bottom: 1px solid #E7DFCC; font-size: 8.7px; line-height: 1.35; padding: 7px; vertical-align: top; word-break: break-word; }
        tbody tr:nth-child(even) td { background: #FAFAF8; }
        .date { width: 22%; }
        .type { width: 17%; }
        .detail { width: 41%; }
        .author { width: 20%; }
        .report-end { break-inside: avoid; margin-top: 18px; page-break-inside: avoid; }
        .notice { background: #F3ECFF; border-radius: 8px; color: #66708F; font-size: 8px; line-height: 1.35; margin: 0; padding: 8px 10px; }
        footer { color: #66708F; font-size: 7.5px; margin-top: 14px; }
        footer .footer-line { border-top: 1px solid #E7DFCC; display: flex; justify-content: space-between; padding-top: 5px; }
      </style>
    </head>
    <body>
      <header>
        <div class="brand">${nuniReportLogo}<div><strong>Niduna</strong><span>Coordinación familiar del cuidado</span></div></div>
        <div class="context"><strong>${safeFamilyName}</strong><span>Bebé: ${safeBabyName}</span></div>
      </header>
      <main>
        <p class="eyebrow">INFORME PERSONALIZADO</p>
        <h1>Cuidados de ${safeBabyName}</h1>
        <p class="lead">Resumen del relevo compartido por la familia durante el período seleccionado.</p>
        <section class="scope">
          <div><span>PERÍODO</span><strong>${escapeReportHtml(formatPeriod(events))}</strong></div>
          <div><span>FILTRO</span><strong>${escapeReportHtml(filterLabel)}</strong></div>
          <div><span>REGISTROS</span><strong>${events.length} resultados</strong></div>
          <div><span>COLUMNAS</span><strong>${columns.map((column) => careReportColumns.find((item) => item.value === column)?.label).filter(Boolean).join(', ')}</strong></div>
        </section>
        ${renderSummaryCards(events, volumeUnit)}
        ${renderContacts(contacts)}
        <h2>Detalle de registros</h2>
        ${await renderTable(events, columns, volumeUnit)}
      </main>
      <section class="report-end">
        <p class="notice"><strong>Importante:</strong> este informe ayuda a coordinar el cuidado familiar. No sustituye una historia clínica, una valoración médica ni los servicios de emergencia.</p>
        <footer><div class="footer-line"><span>niduna.com · Generado el ${escapeReportHtml(generatedLabel)}</span><span>Informe de ${safeBabyName}</span></div></footer>
      </section>
    </body>
  </html>`;
}

export function createCareReportFileName(
  babyName: string,
  date = new Date(),
): string {
  const safeName = createReportSafeName(babyName);
  const dateKey = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => index === 0 ? String(part) : String(part).padStart(2, '0'))
    .join('-');

  return `niduna-informe-${safeName}-${dateKey}.pdf`;
}
