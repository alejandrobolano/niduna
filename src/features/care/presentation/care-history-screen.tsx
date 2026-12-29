import {
  Archive,
  BarChart3,
  CheckSquare2,
  Pencil,
  RefreshCw,
  RotateCcw,
  Square,
  Star,
} from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { BabyContactRepository } from '@/features/baby-contacts/application/baby-contact-repository';
import type { BabyContact } from '@/features/baby-contacts/domain/baby-contact';
import { subscribeToCareDataChanges } from '@/features/care/application/care-data-events';
import {
  careEventLabels,
  describeCareEvent,
} from '@/features/care/application/care-event-description';
import type { CareEventFilter, CareHistoryPageSize } from '@/features/care/application/care-history';
import { getCareRecordRetention } from '@/features/care/application/care-record-retention';
import {
  canEditCareRecord,
  getCareRecordKey,
  refreshCareRecordSelection,
  toggleCareRecordSelection,
  toggleVisibleCareRecordSelection,
} from '@/features/care/application/care-record-management';
import { CareOperationError, type CareHistoryPage, type CareRepository } from '@/features/care/application/care-repository';
import type { CareReportInput } from '@/features/care/application/care-report';
import type { CareEvent } from '@/features/care/domain/care-event';
import { CareEditSheet } from '@/features/care/presentation/care-edit-sheet';
import { useFeedingVolumePreference } from '@/features/care/presentation/feeding-volume-preference-provider';
import { CareHistoryControls } from '@/features/care/presentation/care-history-controls';
import {
  CareReportModal,
  type CareReportSelection,
} from '@/features/care/presentation/care-report-modal';
import { CareRetireConfirmationModal } from '@/features/care/presentation/care-retire-confirmation-modal';
import type { TextSuggestionRepository } from '@/features/text-suggestions/application/text-suggestion-repository';
import { DataPagination } from '@/shared/presentation/data-pagination';
import {
  appScreenContentBottomPadding,
  appScreenSafeAreaEdges,
} from '@/shared/presentation/app-screen-layout';
import { ListSkeleton } from '@/shared/presentation/loading-skeleton';
import { colors, createThemedStyleSheet, radius, spacing } from '@/shared/presentation/theme';

interface CareHistoryScreenProps {
  babyId?: string;
  babyName?: string;
  canManage: boolean;
  canRecord: boolean;
  contactRepository: BabyContactRepository;
  exportHistory: (events: CareEvent[], babyName: string) => Promise<void>;
  exportReport: (input: CareReportInput) => Promise<void>;
  familyName: string;
  onOpenSummary: () => void;
  repository: CareRepository;
  suggestionRepository: TextSuggestionRepository;
  topContent?: ReactNode;
  userId: string;
}

const filterLabels: Record<CareEventFilter, string> = {
  all: 'Todos los cuidados',
  diaper: 'Pañales',
  feeding: 'Alimentación',
  measurement: 'Medidas',
  note: 'Notas',
  sleep: 'Sueño',
};

const shortDateFormatter = new Intl.DateTimeFormat('es-ES', { dateStyle: 'short' });
const shortTimeFormatter = new Intl.DateTimeFormat('es-ES', {
  hour: '2-digit',
  minute: '2-digit',
});
const shortDateTimeFormatter = new Intl.DateTimeFormat('es-ES', {
  dateStyle: 'short',
  timeStyle: 'short',
});

function formatCareEventMoment(event: CareEvent): string {
  const start = new Date(event.occurredAt);

  if (event.type !== 'sleep') {
    return shortDateTimeFormatter.format(start);
  }

  const startDate = shortDateFormatter.format(start);
  const startTime = shortTimeFormatter.format(start);
  if (!event.endedAt) {
    return `${startDate}\n${startTime} → En curso`;
  }

  const end = new Date(event.endedAt);
  const endDate = shortDateFormatter.format(end);
  const endTime = shortTimeFormatter.format(end);
  return startDate === endDate
    ? `${startDate}\n${startTime} → ${endTime}`
    : `${startDate}, ${startTime}\n→ ${endDate}, ${endTime}`;
}

export function CareHistoryScreen({
  babyId,
  babyName,
  canManage,
  canRecord,
  contactRepository,
  exportHistory,
  exportReport,
  familyName,
  onOpenSummary,
  repository,
  suggestionRepository,
  topContent,
  userId,
}: CareHistoryScreenProps) {
  const { unit: feedingVolumeUnit } = useFeedingVolumePreference();
  const { width, fontScale } = useWindowDimensions();
  const isCompact = width < 860 || fontScale >= 1.4;
  const [filter, setFilter] = useState<CareEventFilter>('all');
  const [selectedDate, setSelectedDate] = useState<string>();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<CareHistoryPageSize>(20);
  const [history, setHistory] = useState<CareHistoryPage>();
  const [loadVersion, setLoadVersion] = useState(0);
  const [isLoading, setIsLoading] = useState(Boolean(babyId));
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState<string>();
  const [editingEvent, setEditingEvent] = useState<CareEvent>();
  const [pendingRetireId, setPendingRetireId] = useState<string>();
  const [recordSelection, setRecordSelection] = useState<Map<string, CareEvent>>(new Map());
  const [showBulkConfirmation, setShowBulkConfirmation] = useState(false);
  const [isRetiring, setIsRetiring] = useState(false);
  const [showRetired, setShowRetired] = useState(false);
  const [reportContacts, setReportContacts] = useState<BabyContact[]>([]);
  const [reportEvents, setReportEvents] = useState<CareEvent[]>([]);
  const [reportVisible, setReportVisible] = useState(false);
  const [isReportLoading, setIsReportLoading] = useState(false);
  const [isReportGenerating, setIsReportGenerating] = useState(false);

  useEffect(() => {
    let active = true;
    if (!babyId) return () => { active = false; };
    const request = showRetired ? repository.loadRetiredHistory : repository.loadHistory;
    void request({ babyId, date: selectedDate, filter, page, pageSize })
      .then((result) => {
        if (!active) return;
        if (page > result.totalPages) setPage(result.totalPages);
        else {
          setHistory(result);
          setRecordSelection((current) =>
            refreshCareRecordSelection(current, result.events, babyId),
          );
          setShowBulkConfirmation(false);
        }
      })
      .catch(() => active && setError('No pudimos cargar los registros.'))
      .finally(() => active && setIsLoading(false));
    return () => { active = false; };
  }, [babyId, filter, loadVersion, page, pageSize, repository, selectedDate, showRetired]);

  useEffect(() => {
    if (!babyId) return;
    const reload = () => setLoadVersion((value) => value + 1);
    const unsubscribeRepository = repository.subscribe(babyId, reload);
    const unsubscribeNotifications = subscribeToCareDataChanges(reload);
    return () => { unsubscribeRepository(); unsubscribeNotifications(); };
  }, [babyId, repository]);

  function resetPage(action: () => void) {
    setIsLoading(true);
    setError(undefined);
    action();
    setPage(1);
    setPendingRetireId(undefined);
    setRecordSelection(new Map());
    setShowBulkConfirmation(false);
  }

  async function handleRetire(events: CareEvent[]) {
    setError(undefined);
    setIsRetiring(true);
    try {
      await repository.retireEvents(events);
      setPendingRetireId(undefined);
      setRecordSelection(new Map());
      setShowBulkConfirmation(false);
      setLoadVersion((value) => value + 1);
    } catch {
      setPendingRetireId(undefined);
      setShowBulkConfirmation(false);
      setError('No pudimos quitar los registros del relevo. No se aplicó ningún cambio.');
    } finally {
      setIsRetiring(false);
    }
  }

  async function handleRestore(event: CareEvent) {
    setError(undefined);
    try {
      await repository.restoreEvent(event);
      setLoadVersion((value) => value + 1);
    } catch (restoreError) {
      setError(
        restoreError instanceof CareOperationError && restoreError.reason === 'recovery_expired'
          ? 'El plazo de recuperación de 30 días ya ha terminado.'
          : 'No pudimos restaurar el registro. Comprueba tus permisos.',
      );
    }
  }

  function toggleSelection(event: CareEvent) {
    setRecordSelection((current) => toggleCareRecordSelection(current, event));
    setShowBulkConfirmation(false);
  }

  const visibleEvents = history?.events ?? [];
  const selectedKeys = new Set(recordSelection.keys());
  const selectedEvents = [...recordSelection.values()];
  const isSelectionExport = recordSelection.size > 0;
  const exportCount = isSelectionExport ? recordSelection.size : history?.total ?? 0;

  async function handleExport() {
    if (!babyId || !babyName) return;
    setIsExporting(true);
    setError(undefined);
    try {
      const events = isSelectionExport
        ? selectedEvents
        : await repository.loadHistoryForExport({ babyId, date: selectedDate, filter });
      await exportHistory(events, babyName);
    } catch {
      setError('No pudimos preparar el archivo para Excel.');
    } finally {
      setIsExporting(false);
    }
  }

  async function handleOpenReport() {
    if (!babyId) return;
    setIsReportLoading(true);
    setError(undefined);

    try {
      const eventsPromise = isSelectionExport
        ? Promise.resolve(selectedEvents)
        : repository.loadHistoryForExport({ babyId, date: selectedDate, filter });
      const [events, contacts] = await Promise.all([
        eventsPromise,
        contactRepository.loadActive(babyId),
      ]);
      setReportEvents(events);
      setReportContacts(contacts);
      setReportVisible(true);
    } catch {
      setReportVisible(false);
      setError('No pudimos preparar los datos del informe.');
    } finally {
      setIsReportLoading(false);
    }
  }

  async function handleGenerateReport(selection: CareReportSelection) {
    if (!babyName) return;
    setIsReportGenerating(true);
    setError(undefined);

    try {
      await exportReport({
        babyName,
        columns: selection.columns,
        contacts: selection.contacts,
        events: reportEvents,
        familyName,
        filterLabel: isSelectionExport
          ? `Selección manual · ${reportEvents.length} registros`
          : selectedDate
          ? `${filterLabels[filter]} · ${new Intl.DateTimeFormat('es-ES', { dateStyle: 'long' }).format(new Date(`${selectedDate}T12:00:00`))}`
          : filterLabels[filter],
        volumeUnit: feedingVolumeUnit,
      });
      setReportVisible(false);
    } catch {
      setError('No pudimos generar el informe PDF.');
    } finally {
      setIsReportGenerating(false);
    }
  }

  const pendingSingleEvent = visibleEvents.find(
    (event) => getCareRecordKey(event) === pendingRetireId,
  );
  const pendingRetireEvents = showBulkConfirmation
    ? selectedEvents
    : pendingSingleEvent
      ? [pendingSingleEvent]
      : [];

  function closeRetireConfirmation() {
    setPendingRetireId(undefined);
    setShowBulkConfirmation(false);
  }

  function renderEvent(event: CareEvent, compact: boolean) {
    const canModify = canEditCareRecord(event, userId, canManage, canRecord);
    const key = getCareRecordKey(event);
    const retention = showRetired
      ? getCareRecordRetention(event.deletedAt)
      : undefined;
    const occurredAt = formatCareEventMoment(event);
    const selection = canManage && !showRetired ? (
      <Pressable
        accessibilityLabel={selectedKeys.has(key) ? 'Quitar de la selección' : 'Seleccionar registro'}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: selectedKeys.has(key), disabled: !canModify }}
        disabled={!canModify}
        onPress={() => toggleSelection(event)}
        style={compact ? styles.mobileSelect : styles.selectCell}
      >
        {selectedKeys.has(key) ? (
          <CheckSquare2 color={colors.primaryPressed} size={20} />
        ) : (
          <Square color={canModify ? colors.textMuted : colors.border} size={20} />
        )}
      </Pressable>
    ) : null;
    const actions = showRetired && canManage ? (
      retention?.isExpired ? (
        <Text style={styles.unavailable}>No recuperable</Text>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => void handleRestore(event)}
          style={styles.actionLink}
        >
          <RotateCcw color={colors.primaryPressed} size={16} />
          <Text style={styles.actionText}>Restaurar</Text>
        </Pressable>
      )
    ) : canModify ? (
      <View style={[styles.rowActions, compact && styles.mobileRowActions]}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setEditingEvent(event)}
          style={styles.actionLink}
        >
          <Pencil color={colors.primaryPressed} size={16} />
          <Text style={styles.actionText}>Editar</Text>
        </Pressable>
        <Pressable
          accessibilityLabel={`Quitar registro de ${careEventLabels[event.type]} del relevo`}
          accessibilityRole="button"
          onPress={() => setPendingRetireId(key)}
          style={styles.actionLink}
        >
          <Archive color={colors.error} size={16} />
          <Text style={styles.retireText}>Quitar</Text>
        </Pressable>
      </View>
    ) : (
      <Text style={styles.unavailable}>—</Text>
    );
    const retentionLabel = retention
      ? retention.isExpired
        ? 'Plazo de recuperación vencido'
        : `Recuperable ${retention.daysRemaining === 1 ? 'durante 1 día más' : `durante ${retention.daysRemaining} días más`} · hasta el ${new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium' }).format(new Date(retention.expiresAt))}`
      : undefined;

    if (compact) {
      return (
        <View key={key} style={styles.mobileRecord}>
          <View style={styles.mobileRecordHeader}>
            <View style={styles.mobileRecordIdentity}>
              <Text style={styles.mobileType}>{careEventLabels[event.type]}</Text>
              <Text style={styles.mobileDate}>{occurredAt}</Text>
            </View>
            {selection}
          </View>
          <Text style={styles.mobileDetail}>{describeCareEvent(event, feedingVolumeUnit)}</Text>
          {retentionLabel ? (
            <Text style={retention?.isExpired ? styles.retentionExpired : styles.retentionText}>
              {retentionLabel}
            </Text>
          ) : null}
          <View style={styles.mobileRecordFooter}>
            <Text style={styles.mobileAuthor}>
              Registrado por {event.recordedByName ?? 'un familiar'}
            </Text>
            <View style={styles.mobileActions}>{actions}</View>
          </View>
        </View>
      );
    }

    return (
      <View key={key} style={styles.row}>
        {selection}
        <Text style={[styles.cell, styles.dateCell, event.type === 'sleep' && styles.sleepDateCell]}>{occurredAt}</Text>
        <Text style={[styles.cell, styles.typeCell, styles.typeText]}>
          {careEventLabels[event.type]}
        </Text>
        <View style={[styles.cell, styles.detailCell]}>
          <Text style={styles.detailText}>
            {describeCareEvent(event, feedingVolumeUnit)}
          </Text>
          {retentionLabel ? (
            <Text style={retention?.isExpired ? styles.retentionExpired : styles.retentionText}>
              {retentionLabel}
            </Text>
          ) : null}
        </View>
        <Text style={[styles.cell, styles.authorCell]}>
          {event.recordedByName ?? 'Un familiar'}
        </Text>
        <View style={[styles.cell, styles.actionCell]}>{actions}</View>
      </View>
    );
  }

  return (
    <SafeAreaView edges={appScreenSafeAreaEdges} style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.content}>
          {topContent}
          <View style={[styles.historyHeader, isCompact && styles.historyHeaderCompact]}>
            <Text accessibilityRole="header" style={styles.historyTitle}>
              Historial de {babyName ?? 'la familia'}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={onOpenSummary}
              style={({ pressed }) => [styles.summaryButton, pressed && styles.buttonPressed]}
            >
              <BarChart3 color={colors.primaryPressed} size={18} />
              <Text style={styles.summaryLabel}>Ver resumen</Text>
            </Pressable>
          </View>

          {!babyId ? (
            <View style={styles.empty}>
              <Star color={colors.butter} size={34} />
              <Text style={styles.emptyTitle}>Selecciona un bebé</Text>
              <Text style={styles.emptyText}>El registro pertenece al bebé activo.</Text>
            </View>
          ) : (
            <>
              {!showRetired ? (
                <CareHistoryControls
                  eventFilter={filter}
                  events={visibleEvents}
                  exportCount={exportCount}
                  isExporting={isExporting}
                  isReportPreparing={isReportLoading}
                  isSelectionExport={isSelectionExport}
                  onChangeDate={(date) => resetPage(() => setSelectedDate(date))}
                  onChangeFilter={(value) => resetPage(() => setFilter(value))}
                  onExport={() => void handleExport()}
                  onOpenReport={() => void handleOpenReport()}
                  selectedDate={selectedDate}
                />
              ) : null}
              <View style={styles.tableCard}>
                <View style={[styles.tableHeading, isCompact && styles.tableHeadingCompact]}>
                  <View>
                    <Text accessibilityRole="header" style={styles.tableTitle}>{showRetired ? 'Registros retirados' : 'Registros'}</Text>
                    <Text style={styles.tableSubtitle}>
                      {isLoading
                        ? 'Actualizando…'
                        : showRetired
                          ? `${history?.total ?? 0} resultados · recuperables durante 30 días`
                          : `${history?.total ?? 0} resultados`}
                    </Text>
                  </View>
                  <View style={styles.headingActions}>
                    {canManage ? (
                      <Pressable accessibilityRole="button" onPress={() => resetPage(() => { setFilter('all'); setSelectedDate(undefined); setShowRetired((value) => !value); })} style={styles.secondaryButton}>
                        <Text style={styles.secondaryButtonText}>{showRetired ? 'Volver a registros' : 'Ver retirados'}</Text>
                      </Pressable>
                    ) : null}
                    <Pressable accessibilityRole="button" accessibilityLabel="Actualizar registros" onPress={() => { setIsLoading(true); setError(undefined); setLoadVersion((value) => value + 1); }} style={styles.refresh}>
                      <RefreshCw color={colors.primaryPressed} size={17} />
                    </Pressable>
                  </View>
                </View>
                {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
                {canManage && !showRetired && visibleEvents.length > 0 ? (
                  <View style={styles.selectionBar}>
                    <Pressable
                      onPress={() => {
                        setRecordSelection((current) =>
                          toggleVisibleCareRecordSelection(current, visibleEvents),
                        );
                        setShowBulkConfirmation(false);
                      }}
                      style={styles.selectionLink}
                    >
                      <CheckSquare2 color={colors.primaryPressed} size={16} />
                      <Text style={styles.selectionLinkText}>Seleccionar todos los visibles</Text>
                    </Pressable>
                    <Text style={styles.selectionCount}>{recordSelection.size} seleccionados</Text>
                    {recordSelection.size > 0 ? (
                      <Pressable onPress={() => setShowBulkConfirmation(true)} style={styles.bulkButton}>
                        <Archive color={colors.onAccent} size={15} />
                        <Text style={styles.bulkButtonText}>Quitar del relevo</Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
                {isCompact ? (
                  <View style={styles.mobileList}>
                    {visibleEvents.map((event) => renderEvent(event, true))}
                  </View>
                ) : (
                  <View style={styles.table}>
                    <View style={[styles.row, styles.headerRow]}>
                      {canManage && !showRetired ? <View style={styles.selectCell} /> : null}
                      <Text style={[styles.cell, styles.dateCell, styles.headerText]}>Fecha</Text>
                      <Text style={[styles.cell, styles.typeCell, styles.headerText]}>Tipo</Text>
                      <Text style={[styles.cell, styles.detailCell, styles.headerText]}>Detalle</Text>
                      <Text style={[styles.cell, styles.authorCell, styles.headerText]}>Registrado por</Text>
                      <Text style={[styles.cell, styles.actionCell, styles.headerText]}>Acciones</Text>
                    </View>
                    {visibleEvents.map((event) => renderEvent(event, false))}
                  </View>
                )}
                {isLoading && !visibleEvents.length ? <ListSkeleton label="Cargando registros" /> : null}
                {!isLoading && visibleEvents.length === 0 ? (
                  <Text style={styles.noRows}>
                    {showRetired ? 'No hay registros retirados.' : 'No hay registros con estos filtros.'}
                  </Text>
                ) : null}
                <DataPagination
                  onChangePage={(value) => { setIsLoading(true); setError(undefined); setShowBulkConfirmation(false); setPage(value); }}
                  onChangePageSize={(value) => { setIsLoading(true); setError(undefined); setPage(1); setPageSize(value); setShowBulkConfirmation(false); }}
                  page={history?.page ?? page}
                  pageSize={pageSize}
                  total={history?.total ?? 0}
                  totalPages={history?.totalPages ?? 1}
                />
              </View>
              {editingEvent ? (
                <CareEditSheet key={getCareRecordKey(editingEvent)} event={editingEvent} onClose={() => setEditingEvent(undefined)} onSaved={() => setLoadVersion((value) => value + 1)} repository={repository} suggestionRepository={suggestionRepository} />
              ) : null}
              {reportVisible ? (
                <CareReportModal
                  contacts={reportContacts}
                  events={reportEvents}
                  filterLabel={isSelectionExport
                    ? `Selección manual · ${reportEvents.length} registros`
                    : selectedDate
                      ? `${filterLabels[filter]} · día seleccionado`
                      : filterLabels[filter]}
                  isGenerating={isReportGenerating}
                  isLoading={isReportLoading}
                  onClose={() => setReportVisible(false)}
                  onGenerate={(selection) => void handleGenerateReport(selection)}
                  visible
                />
              ) : null}
            </>
          )}
        </View>
      </ScrollView>
      <CareRetireConfirmationModal
        babyName={babyName ?? 'este bebé'}
        isSubmitting={isRetiring}
        onCancel={closeRetireConfirmation}
        onConfirm={() => void handleRetire(pendingRetireEvents)}
        recordCount={pendingRetireEvents.length}
      />
    </SafeAreaView>
  );
}

const styles = createThemedStyleSheet((colors) => ({
  safeArea: { backgroundColor: colors.background, flex: 1 },
  page: {
    alignItems: 'center',
    padding: spacing.lg,
    paddingBottom: appScreenContentBottomPadding,
  },
  content: { gap: spacing.lg, maxWidth: 920, width: '100%' },
  historyHeader: { alignItems: 'center', flexDirection: 'row', gap: spacing.md, justifyContent: 'space-between' },
  historyHeaderCompact: { alignItems: 'stretch', flexDirection: 'column' },
  historyTitle: { color: colors.text, flexShrink: 1, fontSize: 26, fontWeight: '900' },
  summaryButton: {
    alignItems: 'center',
    backgroundColor: colors.aquaSoft,
    borderRadius: radius.md,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.lg,
  },
  summaryLabel: { color: colors.primaryPressed, fontSize: 14, fontWeight: '900' },
  buttonPressed: { opacity: 0.72 },
  tableCard: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, borderWidth: 1, gap: spacing.lg, padding: spacing.lg },
  tableHeading: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  tableHeadingCompact: { alignItems: 'flex-start', flexWrap: 'wrap', gap: spacing.md },
  headingActions: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  tableTitle: { color: colors.text, fontSize: 20, fontWeight: '900' },
  tableSubtitle: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  refresh: { alignItems: 'center', backgroundColor: colors.aquaSoft, borderRadius: radius.pill, height: 48, justifyContent: 'center', width: 48 },
  secondaryButton: { alignItems: 'center', backgroundColor: colors.surfaceMuted, borderRadius: radius.pill, justifyContent: 'center', minHeight: 44, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  secondaryButtonText: { color: colors.primaryPressed, fontSize: 11, fontWeight: '900' },
  selectionBar: { alignItems: 'center', backgroundColor: colors.aquaSoft, borderRadius: radius.md, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, padding: spacing.md },
  selectionLink: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs },
  selectionLinkText: { color: colors.primaryPressed, fontSize: 12, fontWeight: '900' },
  selectionCount: { color: colors.textMuted, fontSize: 12 },
  bulkButton: { alignItems: 'center', backgroundColor: colors.error, borderRadius: radius.pill, flexDirection: 'row', gap: spacing.xs, marginLeft: 'auto', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  bulkButtonText: { color: colors.onAccent, fontSize: 11, fontWeight: '900' },
  table: { width: '100%' },
  mobileList: { gap: spacing.xs },
  mobileRecord: {
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  mobileRecordHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  mobileRecordIdentity: { flex: 1, gap: 2 },
  mobileType: { color: colors.text, fontSize: 15, fontWeight: '900' },
  mobileDate: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  mobileDetail: { color: colors.text, fontSize: 14, lineHeight: 21 },
  mobileSelect: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  mobileRecordFooter: {
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  mobileAuthor: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  mobileActions: { width: '100%' },
  row: { alignItems: 'center', borderBottomColor: colors.border, borderBottomWidth: 1, flexDirection: 'row', minHeight: 64 },
  headerRow: { backgroundColor: colors.surfaceMuted, borderBottomWidth: 0, borderRadius: radius.sm, minHeight: 42 },
  cell: { color: colors.text, fontSize: 14, lineHeight: 20, paddingHorizontal: spacing.sm },
  headerText: { color: colors.textMuted, fontSize: 10, fontWeight: '900', letterSpacing: 0.5, textTransform: 'uppercase' },
  selectCell: { alignItems: 'center', justifyContent: 'center', width: 42 },
  dateCell: { flexBasis: 132, flexShrink: 1 },
  sleepDateCell: { fontVariant: ['tabular-nums'], lineHeight: 19 },
  typeCell: { flexBasis: 108, flexShrink: 1 },
  typeText: { fontWeight: '900' },
  detailCell: { flex: 1, minWidth: 96 },
  detailText: { color: colors.text, fontSize: 14, lineHeight: 20 },
  retentionText: { color: colors.primaryPressed, fontSize: 11, fontWeight: '800', lineHeight: 16, marginTop: 3 },
  retentionExpired: { color: colors.error, fontSize: 11, fontWeight: '800', lineHeight: 16, marginTop: 3 },
  authorCell: { flexBasis: 122, flexShrink: 1 },
  actionCell: { flexBasis: 156, flexShrink: 1 },
  rowActions: { alignItems: 'flex-start', gap: 4 },
  mobileRowActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actionLink: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs, minHeight: 44, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  actionText: { color: colors.primaryPressed, fontSize: 11, fontWeight: '900' },
  retireText: { color: colors.error, fontSize: 11, fontWeight: '900' },
  unavailable: { color: colors.textMuted, fontSize: 14 },
  noRows: { color: colors.textMuted, padding: spacing.xl, textAlign: 'center' },
  empty: { alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.lg, gap: spacing.sm, padding: spacing.xxl },
  emptyTitle: { color: colors.text, fontSize: 20, fontWeight: '900' },
  emptyText: { color: colors.textMuted, fontSize: 13 },
  error: { color: colors.error, fontSize: 12 },
}));
