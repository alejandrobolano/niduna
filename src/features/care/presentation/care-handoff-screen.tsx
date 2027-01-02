import { formatWeight, getMeasurementDetail, getWeightProgressDescription } from './handoff-measurements';
import {
  BabyIcon,
  ChevronDown,
  CloudSun,
  Milk,
  Moon,
  NotebookPen,
  Pencil,
  Pill,
  Plus,
  ReceiptText,
  RefreshCw,
  Scale,
  Star,
  Syringe,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useEffectEvent, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type LayoutRectangle,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { resolveStableMemberAvatar } from '@/features/avatars/domain/avatar';
import { AnimalAvatar } from '@/features/avatars/presentation/animal-avatar';
import type { BabyContactRepository } from '@/features/baby-contacts/application/baby-contact-repository';
import { getBabyWeightProgress } from '@/features/care/application/baby-weight-progress';
import { subscribeToCareDataChanges } from '@/features/care/application/care-data-events';
import {
  canEditCareRecord,
  getCareRecordKey,
} from '@/features/care/application/care-record-management';
import type { CareRepository } from '@/features/care/application/care-repository';
import type { CareSummaryRepository } from '@/features/care-summary/application/care-summary-repository';
import {
  createCareSummaryRange,
  type DailyCareSummary,
} from '@/features/care-summary/domain/daily-care-summary';
import {
  getCareSnapshot,
  getDurationMinutes,
} from '@/features/care/application/care-snapshot';
import type {
  CareDashboard,
  CareEvent,
  CareTimelineItem,
  DiaperEvent,
  FeedingEvent,
} from '@/features/care/domain/care-event';
import { formatCareDuration, formatCareEventRecency } from '@/features/care/domain/care-time';
import { formatFeedingVolume, type FeedingVolumeUnit } from '@/features/care/domain/feeding-volume';
import { createFeedingRhythmEstimate } from '@/features/care/domain/feeding-rhythm-estimate';
import {
  CareActionSheet,
  type CareAction,
} from '@/features/care/presentation/care-action-sheet';
import { CareEditSheet } from '@/features/care/presentation/care-edit-sheet';
import { useFeedingVolumePreference } from '@/features/care/presentation/feeding-volume-preference-provider';
import { FeedingRhythmInfo } from '@/features/care/presentation/feeding-rhythm-info';
import { shouldShowQuickActionAccess } from '@/features/care/presentation/quick-action-visibility';
import type { ContractionRepository } from '@/features/contractions/application/contraction-repository';
import { PrenatalContractionTracker } from '@/features/contractions/presentation/prenatal-contraction-tracker';
import type { TextSuggestionRepository } from '@/features/text-suggestions/application/text-suggestion-repository';
import { SheetModal } from '@/shared/presentation/sheet-modal';
import { NuniMascot } from '@/shared/presentation/nuni-mascot';
import { ScreenSkeleton } from '@/shared/presentation/loading-skeleton';
import { ScreenHero } from '@/shared/presentation/screen-hero';
import {
  appScreenSafeAreaEdges,
  floatingActionContentBottomPadding,
} from '@/shared/presentation/app-screen-layout';
import { colors, createThemedStyleSheet, modalCloseTarget, radius, spacing } from '@/shared/presentation/theme';

const feedingLabels: Record<FeedingEvent['method'], string> = {
  breast: 'Pecho',
  expressed_milk: 'Leche extraída',
  formula: 'Fórmula',
  mixed: 'Pecho + fórmula',
};

const breastSideLabels: Record<
  NonNullable<FeedingEvent['breastSide']>,
  string
> = {
  both: 'ambos lados',
  left: 'lado izquierdo',
  right: 'lado derecho',
};

const diaperLabels: Record<DiaperEvent['condition'], string> = {
  both: 'Pipí y caca',
  dirty: 'Caca',
  wet: 'Pipí',
};

interface CareHandoffScreenProps {
  babyId?: string;
  canCreateBaby: boolean;
  contactRepository: BabyContactRepository;
  contractionRepository: ContractionRepository;
  initialAction?: CareAction;
  floatingActionBottomOffset?: number;
  onExternalActionHandled?: () => void;
  onDashboardLoaded?: (dashboard: CareDashboard | null) => void;
  onOpenBabyProfile: () => void;
  onOpenContacts: () => void;
  onOpenExpenses: () => void;
  onOpenMedications: () => void;
  repository: CareRepository;
  summaryRepository: CareSummaryRepository;
  suggestionRepository: TextSuggestionRepository;
  storiesContent?: ReactNode;
  topContent?: ReactNode;
  userId: string;
}

interface SummaryCardProps {
  accent: string;
  detail?: string;
  icon: LucideIcon;
  title: string;
  value: string;
}

function SummaryCard({
  accent,
  detail,
  icon: Icon,
  title,
  value,
  columns,
}: SummaryCardProps & { columns: number }) {
  return (
    <View style={[styles.summaryCard, {
      backgroundColor: `${accent}18`,
      flexBasis: columns === 4 ? '22%' : columns === 2 ? '45%' : '100%',
    }]}>
      <View style={styles.summaryHeading}>
        <View
          style={[styles.summaryIconBadge, { backgroundColor: `${accent}22` }]}
        >
          <Icon color={accent} size={16} />
        </View>
        <Text style={styles.summaryTitle}>{title}</Text>
      </View>
      <Text style={styles.summaryValue}>{value}</Text>
      {detail ? <Text style={styles.summaryDetail}>{detail}</Text> : null}
    </View>
  );
}

function formatBabyAgeLabel(birthDate: string | undefined, now: Date): string | undefined {
  if (!birthDate) {
    return undefined;
  }

  const birth = new Date(birthDate);
  if (Number.isNaN(birth.getTime())) {
    return undefined;
  }

  const diffMs = now.getTime() - birth.getTime();
  if (diffMs <= 0) {
    return undefined;
  }

  const totalDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (totalDays < 14) {
    return `${totalDays} ${totalDays === 1 ? 'día' : 'días'}`;
  }

  const totalWeeks = Math.floor(totalDays / 7);
  if (totalWeeks < 8) {
    return `${totalWeeks} ${totalWeeks === 1 ? 'semana' : 'semanas'}`;
  }

  const months =
    (now.getFullYear() - birth.getFullYear()) * 12 +
    (now.getMonth() - birth.getMonth()) +
    (now.getDate() < birth.getDate() ? -1 : 0);

  if (months < 1) {
    return `${totalWeeks} ${totalWeeks === 1 ? 'semana' : 'semanas'}`;
  }

  return `${months} ${months === 1 ? 'mes' : 'meses'}`;
}

function getFeedingDetail(event: FeedingEvent, volumeUnit: FeedingVolumeUnit): string {
  const details = [
    event.amountMilliliters ? formatFeedingVolume(event.amountMilliliters, volumeUnit) : undefined,
    event.breastSide ? breastSideLabels[event.breastSide] : undefined,
  ].filter(Boolean);

  return details.join(' · ') || 'Sin detalles adicionales';
}

function getEventPresentation(event: CareTimelineItem, now: Date, volumeUnit: FeedingVolumeUnit) {
  if (event.type === 'medication_administration') {
    return {
      accent: colors.aqua,
      description: `${event.medicationName} · ${new Intl.NumberFormat('es-ES', {
        maximumFractionDigits: 3,
      }).format(event.doseAmount)} ${event.doseUnit}`,
      icon: Syringe,
      title: 'Administración registrada',
    };
  }

  if (event.type === 'feeding') {
    return {
      accent: colors.coral,
      description: getFeedingDetail(event, volumeUnit),
      icon: event.icon ?? Milk,
      title: feedingLabels[event.method],
    };
  }

  if (event.type === 'diaper') {
    return {
      accent: colors.butter,
      description: event.notes || 'Cambio de pañal',
      icon: event.icon ?? BabyIcon,
      title: diaperLabels[event.condition],
    };
  }

  if (event.type === 'measurement') {
    return {
      accent: colors.aqua,
      description: getMeasurementDetail(event),
      icon: event.icon ?? Scale,
      title: 'Medidas de crecimiento',
    };
  }

  if (event.type === 'note') {
    return {
      accent: colors.primary,
      description: event.content,
      icon: event.icon ?? NotebookPen,
      title: 'Nota familiar',
    };
  }

  return {
    accent: colors.lavender,
    description: event.endedAt
      ? `Durmió ${formatCareDuration(
          getDurationMinutes(event.occurredAt, event.endedAt),
        )}`
      : `Durmiendo ${formatCareDuration(
          getDurationMinutes(event.occurredAt, now.toISOString()),
        )}`,
    icon: event.icon ?? Moon,
    title: event.endedAt ? 'Sueño terminado' : 'Sueño en curso',
  };
}

function TimelineEvent({
  canEdit,
  event,
  now,
  onEdit,
}: {
  canEdit: boolean;
  event: CareTimelineItem;
  now: Date;
  onEdit: () => void;
}) {
  const { unit } = useFeedingVolumePreference();
  const presentation = getEventPresentation(event, now, unit);

  return (
    <View style={styles.timelineEvent}>
      <View
        style={[
          styles.timelineGlyph,
          { backgroundColor: `${presentation.accent}22` },
        ]}
      >
        <presentation.icon color={presentation.accent} size={18} />
      </View>
      <View style={styles.timelineCopy}>
        <View style={styles.timelineTitleRow}>
          <Text style={styles.timelineTitle}>{presentation.title}</Text>
          <View style={styles.timelineMeta}>
            <Text style={styles.timelineTime}>
              {formatCareEventRecency(event.occurredAt, now)}
            </Text>
            {canEdit ? (
              <Pressable
                accessibilityLabel={`Editar ${presentation.title.toLocaleLowerCase('es')}`}
                accessibilityRole="button"
                onPress={onEdit}
                style={({ pressed }) => [
                  styles.timelineEditButton,
                  pressed && styles.timelineEditButtonPressed,
                ]}
              >
                <View style={styles.timelineEditGlyph}>
                  <Pencil color={colors.primaryPressed} size={14} />
                </View>
              </Pressable>
            ) : null}
          </View>
        </View>
        <Text style={styles.timelineDescription}>
          {presentation.description}
        </Text>
        {event.notes && event.type !== 'diaper' ? (
          <Text style={styles.timelineNote}>“{event.notes}”</Text>
        ) : null}
        <View style={styles.timelineAuthorRow}>
          <AnimalAvatar
            accessibilityLabel={`Avatar de ${event.recordedByName || 'un familiar'}`}
            photoUrl={event.recordedByAvatarUrl}
            size={24}
            variant={event.recordedByAvatarKey ?? resolveStableMemberAvatar(event.recordedById)}
          />
          <Text style={styles.timelineAuthor}>Registrado por {event.recordedByName || 'un familiar'}</Text>
        </View>
      </View>
    </View>
  );
}

function QuickActionsSection({
  isSleeping,
  onAction,
  onOpenExpenses,
  onOpenMedications,
}: {
  isSleeping: boolean;
  onAction: (action: CareAction) => void;
  onOpenExpenses: () => void;
  onOpenMedications: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const primaryActions = [
    { label: 'Alimentación', Icon: Milk, tone: styles.feedingAction, onPress: () => onAction('feeding') },
    { label: 'Pañal', Icon: BabyIcon, tone: styles.diaperAction, onPress: () => onAction('diaper') },
    { label: isSleeping ? 'Despertó' : 'Se durmió', Icon: Moon, tone: styles.sleepAction, onPress: () => onAction('sleep') },
  ];
  const secondaryActions = [
    { label: 'Registrar medidas', Icon: Scale, onPress: () => onAction('measurement') },
    { label: 'Añadir nota', Icon: NotebookPen, onPress: () => onAction('note') },
    { label: 'Añadir gasto', Icon: ReceiptText, onPress: onOpenExpenses },
    { label: 'Medicamentos y vacunas', Icon: Pill, onPress: onOpenMedications },
  ];

  return (
    <View style={styles.panel}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>Registrar ahora</Text>
      <View style={styles.actions}>
        {primaryActions.map(({ label, Icon, tone, onPress }) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            onPress={onPress}
            style={({ pressed }) => [styles.actionButton, tone, pressed && styles.actionPressed]}
          >
            <Icon color={colors.text} size={18} />
            <Text style={styles.actionLabel}>{label}</Text>
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          onPress={() => setExpanded((current) => !current)}
          style={({ pressed }) => [styles.actionButton, styles.moreAction, pressed && styles.actionPressed]}
        >
          <Text style={styles.actionLabel}>Más cuidados</Text>
          <ChevronDown color={colors.textMuted} size={16} style={expanded && styles.expandedChevron} />
        </Pressable>
      </View>
      {expanded ? (
        <View style={styles.actions}>
          {secondaryActions.map(({ label, Icon, onPress }) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              onPress={onPress}
              style={({ pressed }) => [styles.actionButton, styles.moreAction, pressed && styles.actionPressed]}
            >
              <Icon color={colors.primaryPressed} size={18} />
              <Text style={styles.actionLabel}>{label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function QuickActionPicker({
  isSleeping,
  onClose,
  onOpenExpenses,
  onOpenMedications,
  onSelect,
  visible,
}: {
  isSleeping: boolean;
  onClose: () => void;
  onOpenExpenses: () => void;
  onOpenMedications: () => void;
  onSelect: (action: CareAction) => void;
  visible: boolean;
}) {
  const quickActionOptions: readonly {
    action: CareAction;
    accent: string;
    icon: LucideIcon;
    label: string;
  }[] = [
    { action: 'feeding', accent: colors.coral, icon: Milk, label: 'Alimentación' },
    { action: 'diaper', accent: colors.butter, icon: BabyIcon, label: 'Pañal' },
    { action: 'sleep', accent: colors.lavender, icon: Moon, label: 'Sueño' },
    { action: 'measurement', accent: colors.aqua, icon: Scale, label: 'Medidas' },
    { action: 'note', accent: colors.primary, icon: NotebookPen, label: 'Nota' },
  ];

  return (
    <SheetModal
      onRequestClose={onClose}
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <View style={styles.pickerBackdrop}>
        <Pressable
          accessibilityLabel="Cerrar opciones de registro"
          accessibilityRole="button"
          onPress={onClose}
          style={styles.pickerDismissArea}
        />
        <SafeAreaView edges={['bottom']} style={styles.pickerSheet}>
          <View style={styles.pickerHandle} />
          <View style={styles.pickerHeading}>
            <View style={styles.pickerHeadingCopy}>
              <Text style={styles.eyebrow}>Registro rápido</Text>
              <Text style={styles.pickerTitle}>¿Qué quieres registrar?</Text>
            </View>
            <Pressable
              accessibilityLabel="Cerrar"
              accessibilityRole="button"
              onPress={onClose}
              style={({ pressed }) => [
                styles.pickerCloseButton,
                pressed && styles.actionPressed,
              ]}
            >
              <X color={colors.text} size={22} />
            </Pressable>
          </View>
          <View style={styles.pickerOptions}>
            {quickActionOptions.map(({ action, accent, icon: Icon, label }) => (
              <Pressable
                accessibilityRole="button"
                key={action}
                onPress={() => onSelect(action)}
                style={({ pressed }) => [
                  styles.pickerOption,
                  pressed && styles.actionPressed,
                ]}
              >
                <View
                  style={[
                    styles.pickerOptionIcon,
                    { backgroundColor: `${accent}22` },
                  ]}
                >
                  <Icon color={accent} size={20} />
                </View>
                <Text style={styles.pickerOptionLabel}>
                  {action === 'sleep' && isSleeping ? 'Despertó' : label}
                </Text>
              </Pressable>
            ))}
            <Pressable
              accessibilityRole="button"
              onPress={() => { onClose(); onOpenExpenses(); }}
              style={({ pressed }) => [styles.pickerOption, pressed && styles.actionPressed]}
            >
              <View style={[styles.pickerOptionIcon, { backgroundColor: `${colors.butter}22` }]}>
                <ReceiptText color={colors.butter} size={20} />
              </View>
              <Text style={styles.pickerOptionLabel}>Gasto</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => { onClose(); onOpenMedications(); }}
              style={({ pressed }) => [styles.pickerOption, pressed && styles.actionPressed]}
            >
              <View style={[styles.pickerOptionIcon, { backgroundColor: `${colors.aqua}22` }]}>
                <Pill color={colors.aqua} size={20} />
              </View>
              <Text style={styles.pickerOptionLabel}>Medicamento o vacuna</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </View>
    </SheetModal>
  );
}

function DashboardContent({
  dashboard,
  feedingSummary,
  isRefreshing,
  now,
  onAction,
  onEdit,
  onOpenBabyProfile,
  onOpenExpenses,
  onOpenMedications,
  onQuickActionsLayout,
  onQuickActionsTarget,
  onRefresh,
  prenatalContent,
  storiesContent,
  userId,
}: {
  dashboard: CareDashboard;
  feedingSummary?: DailyCareSummary['feeding'];
  isRefreshing: boolean;
  now: Date;
  onAction: (action: CareAction) => void;
  onEdit: (event: CareEvent) => void;
  onOpenBabyProfile: () => void;
  onOpenExpenses: () => void;
  onOpenMedications: () => void;
  onQuickActionsLayout: () => void;
  onQuickActionsTarget: (target: ComponentRef<typeof View> | null) => void;
  onRefresh: () => void;
  prenatalContent?: ReactNode;
  storiesContent?: ReactNode;
  userId: string;
}) {
  const { unit: feedingVolumeUnit } = useFeedingVolumePreference();
  const { width, fontScale } = useWindowDimensions();
  const wide = width >= 900;
  const stackActivityHeading = width < 360 || fontScale >= 1.5;
  const summaryColumns = width < 360 || fontScale >= 1.5 ? 1 : width < 760 ? 2 : 4;
  const snapshot = useMemo(
    () => getCareSnapshot(dashboard.events),
    [dashboard.events],
  );
  const feeding = snapshot.latestFeeding;
  const feedingRhythmEstimate = createFeedingRhythmEstimate({
    averageIntervalMinutes: feedingSummary?.averageIntervalMinutes,
    feedingCount: feedingSummary?.count ?? 0,
    latestFeedingAt: feeding?.occurredAt,
  });
  const diaper = snapshot.latestDiaper;
  const openSleep = snapshot.openSleep;
  const finishedSleep = snapshot.latestFinishedSleep;
  const measurement = snapshot.latestMeasurement;
  const isExpected = dashboard.baby.lifeStage === 'expected';
  const ageLabel = formatBabyAgeLabel(dashboard.baby.birthDate, now);
  const weightProgress = getBabyWeightProgress(
    dashboard.weightMeasurements,
    now,
  );


  if (isExpected) {
    return (
      <View style={styles.dashboardContent}>
        <ScreenHero
          eyebrow="Relevo familiar"
          subtitle="Una ayuda práctica para registrar el patrón sin intentar interpretar el parto."
          title={`Esperando a ${dashboard.baby.name}`}
        />
        {prenatalContent}
        <View style={styles.expectedNotice}>
          <View style={styles.expectedNoticeCopy}>
            <Text style={styles.expectedNoticeTitle}>Todo listo para cuando nazca</Text>
            <Text style={styles.expectedNoticeText}>
              Los cuidados de alimentación, pañal y sueño se activarán al cambiar el perfil a “ya nació”.
            </Text>
          </View>
          <Pressable
            onPress={onOpenBabyProfile}
            style={({ pressed }) => [styles.expectedButton, pressed && styles.actionPressed]}
          >
            <Text style={styles.expectedButtonText}>Ver perfil</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View
      onLayout={onQuickActionsLayout}
      style={styles.dashboardContent}
    >
      <ScreenHero
        eyebrow="Relevo familiar"
        subtitle={ageLabel ? `${ageLabel} de vida` : 'Cuidados compartidos en familia.'}
        title={`Así está ${dashboard.baby.name}`}
      >
        {weightProgress ? (
          <View style={styles.weightProgress}>
            <View style={styles.weightProgressIcon}>
              <Scale color={colors.primaryPressed} size={17} />
            </View>
            <View style={styles.weightProgressCopy}>
              <Text style={styles.weightProgressWeight}>
                {dashboard.baby.name} pesa ahora{' '}
                {formatWeight(weightProgress.currentWeightGrams)}.
              </Text>
              <Text style={styles.weightProgressChange}>
                {getWeightProgressDescription(weightProgress.differenceGrams)}
              </Text>
            </View>
          </View>
        ) : null}
      </ScreenHero>

      <View style={styles.overview}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>De un vistazo</Text>
        <View style={styles.summaryGrid}>
          <SummaryCard
            accent={colors.coral}
            columns={summaryColumns}
            detail={feeding ? getFeedingDetail(feeding, feedingVolumeUnit) : undefined}
            icon={Milk}
            title="Última alimentación"
            value={
              feeding
                ? formatCareEventRecency(feeding.occurredAt, now)
                : 'Aún no hay tomas'
            }
          />
          <SummaryCard
            accent={colors.butter}
            columns={summaryColumns}
            detail={diaper ? diaperLabels[diaper.condition] : undefined}
            icon={BabyIcon}
            title="Último pañal"
            value={
              diaper
                ? formatCareEventRecency(diaper.occurredAt, now)
                : 'Aún no hay pañales'
            }
          />
          <SummaryCard
            accent={colors.lavender}
            columns={summaryColumns}
            detail={
              openSleep
                ? `Desde ${formatCareEventRecency(
                    openSleep.occurredAt,
                    now,
                  ).toLowerCase()}`
                : finishedSleep?.endedAt
                  ? `Duró ${formatCareDuration(
                      getDurationMinutes(
                        finishedSleep.occurredAt,
                        finishedSleep.endedAt,
                      ),
                    )}`
                  : undefined
            }
            icon={Moon}
            title="Sueño"
            value={
              openSleep
                ? 'Durmiendo ahora'
                : finishedSleep?.endedAt
                  ? formatCareEventRecency(finishedSleep.endedAt, now)
                  : 'Aún no hay registros de sueño'
            }
          />
          <SummaryCard
            accent={colors.aqua}
            columns={summaryColumns}
            detail={
              measurement
                ? getMeasurementDetail(measurement)
                : undefined
            }
            icon={Scale}
            title="Últimas medidas"
            value={
              measurement?.weightGrams !== undefined
                ? formatWeight(measurement.weightGrams)
                : measurement
                  ? formatCareEventRecency(measurement.occurredAt, now)
                  : 'Aún no hay medidas'
            }
          />
        </View>
        {feedingRhythmEstimate ? (
          <FeedingRhythmInfo
            key={dashboard.baby.id}
            babyId={dashboard.baby.id}
            estimate={feedingRhythmEstimate}
            now={now}
            userId={userId}
          />
        ) : null}
      </View>

      {!dashboard.canRecord ? (
        <View style={styles.readOnlyNotice}>
          <Text style={styles.readOnlyTitle}>Vista de solo lectura</Text>
          <Text style={styles.readOnlyText}>
            Puedes consultar el relevo. Un administrador puede cambiar tu rol si
            necesitas registrar cuidados.
          </Text>
        </View>
      ) : null}

      <View
        onLayout={onQuickActionsLayout}
        style={[styles.dashboardSections, wide && styles.dashboardSectionsWide]}
      >
        {dashboard.canRecord || storiesContent ? (
          <View style={[styles.actionsColumn, wide && styles.actionsColumnWide]}>
            {!wide ? storiesContent : null}
            {dashboard.canRecord ? (
              <View
                collapsable={false}
                ref={onQuickActionsTarget}
                onLayout={onQuickActionsLayout}
              >
                <QuickActionsSection
                  isSleeping={Boolean(openSleep)}
                  onAction={onAction}
                  onOpenExpenses={onOpenExpenses}
                  onOpenMedications={onOpenMedications}
                />
              </View>
            ) : null}
            {wide ? storiesContent : null}
          </View>
        ) : null}
        <View style={[styles.panel, wide && styles.activityColumn]}>
          <View style={[styles.sectionHeading, stackActivityHeading && styles.sectionHeadingStack]}>
            <View style={styles.sectionHeadingCopy}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>Actividad reciente</Text>
              <Text style={styles.sectionSubtitle}>
                Los últimos cuidados para preparar el relevo.
              </Text>
            </View>
            <View style={styles.sectionActions}>
              <Pressable
                accessibilityLabel="Actualizar registros"
                accessibilityRole="button"
                onPress={onRefresh}
                style={({ pressed }) => [
                  styles.refreshButton,
                  pressed && styles.refreshButtonPressed,
                ]}
              >
                <RefreshCw
                  color={colors.primaryPressed}
                  size={16}
                  style={isRefreshing ? styles.refreshIconSpin : undefined}
                />
              </Pressable>
              <View style={styles.liveBadge}>
                <View style={styles.liveDot} />
                <Text numberOfLines={1} style={styles.liveText}>
                  En directo
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.timeline}>
            {dashboard.timeline.length > 0 ? (
              dashboard.timeline.map((event) => {
                const isMedicationAdministration =
                  event.type === 'medication_administration';
                const canEdit = isMedicationAdministration
                  ? dashboard.canRecord &&
                    (dashboard.canManage || event.recordedById === userId)
                  : canEditCareRecord(
                      event,
                      userId,
                      dashboard.canManage,
                      dashboard.canRecord,
                    );

                return (
                  <TimelineEvent
                    canEdit={canEdit}
                    event={event}
                    key={isMedicationAdministration
                      ? `medication:${event.id}`
                      : getCareRecordKey(event)}
                    now={now}
                    onEdit={() => isMedicationAdministration
                      ? onOpenMedications()
                      : onEdit(event)}
                  />
                );
              })
            ) : (
              <View style={styles.emptyTimeline}>
                <Star color={colors.butter} size={34} />
                <Text style={styles.emptyTimelineTitle}>
                  {dashboard.timeline.length > 0
                    ? 'No hay registros con este filtro'
                    : 'El relevo empieza aquí'}
                </Text>
                <Text style={styles.emptyTimelineText}>
                  {dashboard.timeline.length > 0
                    ? 'Prueba otro tipo de cuidado, otro día o vuelve a mostrar todo.'
                    : 'El primer registro aparecerá en esta cronología para toda la familia.'}
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>
    </View>
  );
}

export function CareHandoffScreen({
  babyId: selectedBabyId,
  canCreateBaby,
  contactRepository,
  contractionRepository,
  initialAction,
  floatingActionBottomOffset = spacing.xl,
  onExternalActionHandled,
  onDashboardLoaded,
  onOpenBabyProfile,
  onOpenContacts,
  onOpenExpenses,
  onOpenMedications,
  repository,
  summaryRepository,
  suggestionRepository,
  storiesContent,
  topContent,
  userId,
}: CareHandoffScreenProps) {
  const [dashboard, setDashboard] = useState<CareDashboard | null>();
  const [feedingSummary, setFeedingSummary] = useState<DailyCareSummary['feeding']>();
  const [isLoading, setIsLoading] = useState(Boolean(selectedBabyId));
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [action, setAction] = useState<CareAction | undefined>(initialAction);
  const [editingEvent, setEditingEvent] = useState<CareEvent>();
  const { width: screenWidth } = useWindowDimensions();
  const [isQuickActionPickerOpen, setIsQuickActionPickerOpen] = useState(false);
  const [showQuickActionAccess, setShowQuickActionAccess] = useState(true);
  const [quickActionsTarget, setQuickActionsTarget] = useState<ComponentRef<typeof View> | null>(null);
  const contentRef = useRef<ComponentRef<typeof View>>(null);
  const [collapsed, setCollapsed] = useState(false);
  const startMarker = useRef<ComponentRef<typeof View>>(null);

  const observeVisibility = typeof IntersectionObserver !== 'undefined' &&
    typeof Element !== 'undefined' && quickActionsTarget instanceof Element;

  useEffect(() => {
    if (!observeVisibility) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry) setShowQuickActionAccess(!entry.isIntersecting || entry.intersectionRatio < 1);
    }, { threshold: 1 });
    observer.observe(quickActionsTarget);
    const marker = startMarker.current;
    const startObserver = new IntersectionObserver(([entry]) => {
      if (entry) setCollapsed(!entry.isIntersecting);
    });
    if (marker instanceof Element) startObserver.observe(marker);
    return () => {
      observer.disconnect();
      startObserver.disconnect();
    };
  }, [observeVisibility, quickActionsTarget]);
  const [now, setNow] = useState(() => new Date());
  const quickActionsLayout = useRef<LayoutRectangle | null>(null);
  const scrollOffset = useRef(0);
  const scrollViewportHeight = useRef(0);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;

    if (!selectedBabyId) {
      return () => {
        active = false;
      };
    }

    void repository
      .load(userId, selectedBabyId)
      .then((loadedDashboard) => {
        if (active) {
          setLoadError(false);
          setDashboard(loadedDashboard);
          onDashboardLoaded?.(loadedDashboard);
        }
      })
      .catch(() => {
        if (active) {
          setLoadError(true);
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      });

    return () => {
      active = false;
    };
  }, [loadAttempt, onDashboardLoaded, repository, selectedBabyId, userId]);

  useEffect(() => {
    let active = true;

    if (!selectedBabyId) {
      return () => { active = false; };
    }

    void summaryRepository
      .loadSummary({
        babyId: selectedBabyId,
        ...createCareSummaryRange('24h'),
      })
      .then((summary) => {
        if (active) setFeedingSummary(summary.feeding);
      })
      .catch(() => {
        if (active) setFeedingSummary(undefined);
      });

    return () => { active = false; };
  }, [loadAttempt, selectedBabyId, summaryRepository]);

  const babyId = dashboard?.baby.id;

  useEffect(() => {
    if (!babyId) {
      return;
    }

    const reload = () => {
      setLoadAttempt((current) => current + 1);
    };
    const unsubscribeRepository = repository.subscribe(babyId, reload);
    const unsubscribeNotifications = subscribeToCareDataChanges(reload);

    return () => {
      unsubscribeRepository();
      unsubscribeNotifications();
    };
  }, [babyId, repository]);

  const snapshot = dashboard ? getCareSnapshot(dashboard.events) : undefined;

  function handleRefresh() {
    setNow(new Date());
    setIsRefreshing(true);
    setLoadAttempt((current) => current + 1);
  }

  function handleCareSaved() {
    setNow(new Date());
    setLoadAttempt((current) => current + 1);
  }

  function updateQuickActionAccess(scrollOffset: number) {
    if (observeVisibility) return;
    const layout = quickActionsLayout.current;
    const viewportHeight = scrollViewportHeight.current;

    if (
      !dashboard ||
      !dashboard.canRecord ||
      dashboard.baby.lifeStage === 'expected' ||
      !layout ||
      viewportHeight === 0
    ) {
      setShowQuickActionAccess(true);
      return;
    }

    const shouldShow = shouldShowQuickActionAccess(layout, {
      bottomInset: 0,
      height: viewportHeight,
      scrollOffset,
      topInset: 0,
    });

    setShowQuickActionAccess((current) =>
      current === shouldShow ? current : shouldShow,
    );
  }

  function handleQuickActionsLayout() {
    const content = contentRef.current;
    if (observeVisibility || !content || !quickActionsTarget) return;
    quickActionsTarget.measureLayout(content, (x, y, width, height) => {
      quickActionsLayout.current = { x, y: y + spacing.lg, width, height };
      updateQuickActionAccess(scrollOffset.current);
    });
  }

  const measureInitialActions = useEffectEvent(handleQuickActionsLayout);
  useEffect(() => {
    if (!quickActionsTarget || observeVisibility) return;
    const frame = requestAnimationFrame(() => measureInitialActions());
    return () => cancelAnimationFrame(frame);
  }, [quickActionsTarget, observeVisibility]);

  function handleScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    if (observeVisibility) return;
    scrollOffset.current = event.nativeEvent.contentOffset.y;
    if (scrollOffset.current > 48) setCollapsed(true);
    else if (scrollOffset.current <= 8) setCollapsed(false);
    updateQuickActionAccess(scrollOffset.current);
  }

  function handleSelectQuickAction(selectedAction: CareAction) {
    setIsQuickActionPickerOpen(false);
    setAction(selectedAction);
  }

  if (isLoading) {
    return (
      <SafeAreaView edges={appScreenSafeAreaEdges} style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.page}>
          <View style={styles.content}>
            {topContent}
            <ScreenSkeleton label="Preparando el relevo" />
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (loadError) {
    return (
      <SafeAreaView edges={appScreenSafeAreaEdges} style={styles.safeArea}>
        <View style={styles.stateScreen}>
          <CloudSun color={colors.lavender} size={56} />
          <Text style={styles.stateTitle}>No pudimos cargar el relevo</Text>
          <Text style={styles.stateText}>
            Comprueba la conexión y vuelve a intentarlo.
          </Text>
          <Pressable
            onPress={() => {
              setIsLoading(true);
              setLoadError(false);
              setLoadAttempt((current) => current + 1);
            }}
            style={styles.primaryButton}
          >
            <Text style={styles.primaryButtonText}>Reintentar</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (!dashboard) {
    return (
      <SafeAreaView edges={appScreenSafeAreaEdges} style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.page}>
          <View style={styles.content}>
            {topContent}
            <View style={styles.setupCard}>
              <NuniMascot size={190} />
              <Text style={styles.setupEyebrow}>Relevo familiar</Text>
              <Text style={styles.setupTitle}>
                {canCreateBaby
                  ? 'Primero necesitamos el perfil del bebé'
                  : 'Esta familia todavía no tiene un bebé'}
              </Text>
              <Text style={styles.setupText}>
                {canCreateBaby
                  ? 'El relevo se vincula a un bebé para mantener los datos separados y protegidos dentro de la familia.'
                  : 'Cuando un administrador cree el perfil, podrás consultar aquí el relevo familiar.'}
              </Text>
              {canCreateBaby ? (
                <Pressable
                  onPress={onOpenBabyProfile}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    pressed && styles.primaryButtonPressed,
                  ]}
                >
                  <Text style={styles.primaryButtonText}>Crear perfil</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={appScreenSafeAreaEdges} style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.page}
        onLayout={(event: LayoutChangeEvent) => {
          scrollViewportHeight.current = event.nativeEvent.layout.height;
          updateQuickActionAccess(scrollOffset.current);
        }}
        onContentSizeChange={handleQuickActionsLayout}
        onScroll={handleScroll}
        scrollEventThrottle={32}
      >
        <View ref={contentRef} collapsable={false} style={styles.content}>
          <View ref={startMarker} pointerEvents="none" style={styles.startMarker} />
          {topContent}
          <DashboardContent
            dashboard={dashboard}
            feedingSummary={feedingSummary}
            isRefreshing={isRefreshing}
            now={now}
            onAction={setAction}
            onEdit={setEditingEvent}
            onOpenBabyProfile={onOpenBabyProfile}
            onOpenExpenses={onOpenExpenses}
            onOpenMedications={onOpenMedications}
            onQuickActionsLayout={handleQuickActionsLayout}
            onQuickActionsTarget={setQuickActionsTarget}
            onRefresh={handleRefresh}
            prenatalContent={
              <PrenatalContractionTracker
                babyId={dashboard.baby.id}
                canManage={dashboard.canManage}
                canRecord={dashboard.canRecord}
                contactRepository={contactRepository}
                contractionRepository={contractionRepository}
                onOpenContacts={onOpenContacts}
                userId={userId}
              />
            }
            storiesContent={storiesContent}
            userId={userId}
          />
        </View>
      </ScrollView>
      {dashboard.canRecord &&
      dashboard.baby.lifeStage !== 'expected' &&
      showQuickActionAccess &&
      !action &&
      !editingEvent &&
      !isQuickActionPickerOpen ? (
        <Pressable
          accessibilityHint="Abre las opciones para registrar un cuidado"
          accessibilityLabel="Registrar cuidado"
          accessibilityRole="button"
          onPress={() => setIsQuickActionPickerOpen(true)}
          style={({ pressed }) => [
            styles.floatingQuickAction,
            collapsed && styles.floatingQuickActionCompact,
            { bottom: floatingActionBottomOffset, right: Math.max(spacing.lg, (screenWidth - 920) / 2) },
            pressed && styles.floatingQuickActionPressed,
          ]}
        >
          <Plus color={colors.onAccent} size={20} />
          {!collapsed && (
            <Text numberOfLines={1} style={styles.floatingQuickActionText}>Registrar</Text>
          )}
        </Pressable>
      ) : null}
      <QuickActionPicker
        isSleeping={Boolean(snapshot?.openSleep)}
        onClose={() => setIsQuickActionPickerOpen(false)}
        onOpenExpenses={onOpenExpenses}
        onOpenMedications={onOpenMedications}
        onSelect={handleSelectQuickAction}
        visible={isQuickActionPickerOpen}
      />
      <CareActionSheet
        action={action}
        babyId={dashboard.baby.id}
        key={`${dashboard.baby.id}:${action ?? 'closed'}`}
        onClose={() => {
          setAction(undefined);
          onExternalActionHandled?.();
        }}
        onSaved={handleCareSaved}
        openSleep={snapshot?.openSleep}
        repository={repository}
        suggestionRepository={suggestionRepository}
      />
      {editingEvent ? (
        <CareEditSheet
          event={editingEvent}
          key={getCareRecordKey(editingEvent)}
          onClose={() => setEditingEvent(undefined)}
          onSaved={handleCareSaved}
          repository={repository}
          suggestionRepository={suggestionRepository}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = createThemedStyleSheet((colors) => ({
  safeArea: { backgroundColor: colors.background, flex: 1 },
  page: {
    alignItems: 'center',
    padding: spacing.lg,
    paddingBottom: floatingActionContentBottomPadding,
  },
  content: {
    gap: spacing.xl,
    maxWidth: 920,
    width: '100%',
  },
  dashboardContent: {
    gap: spacing.xl,
  },
  eyebrow: {
    color: colors.primaryPressed,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  weightProgress: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderColor: `${colors.aqua}55`,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
    maxWidth: 470,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  weightProgressChange: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },
  weightProgressCopy: {
    flex: 1,
  },
  weightProgressIcon: {
    alignItems: 'center',
    backgroundColor: `${colors.aqua}26`,
    borderRadius: 999,
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
  weightProgressWeight: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '800',
    lineHeight: 18,
  },
  overview: { gap: spacing.sm },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  summaryCard: {
    borderRadius: radius.md,
    flexGrow: 1,
    gap: spacing.xs,
    padding: spacing.md,
  },
  summaryHeading: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  summaryIconBadge: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  summaryTitle: { color: colors.text, flex: 1, fontSize: 13, fontWeight: '800' },
  summaryValue: { color: colors.text, fontSize: 17, fontWeight: '900' },
  summaryDetail: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },
  dashboardSections: { gap: spacing.md },
  dashboardSectionsWide: { alignItems: 'flex-start', flexDirection: 'row-reverse' },
  actionsColumn: { gap: spacing.md },
  actionsColumnWide: { flex: 1, minWidth: 0 },
  activityColumn: { flex: 1.2, minWidth: 0 },
  panel: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.lg,
  },
  sectionHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  sectionHeadingCopy: { flex: 1, minWidth: 0 },
  sectionHeadingStack: { alignItems: 'stretch', flexDirection: 'column' },
  sectionTitle: {
    color: colors.text,
    fontSize: 21,
    fontWeight: '900',
  },
  sectionSubtitle: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: spacing.xs,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actionButton: {
    alignItems: 'center',
    borderRadius: radius.md,
    flexBasis: 122,
    flexDirection: 'row',
    flexGrow: 1,
    gap: spacing.sm,
    minHeight: 48,
    padding: spacing.sm,
  },
  feedingAction: { backgroundColor: colors.peach },
  diaperAction: { backgroundColor: colors.butterSoft },
  sleepAction: { backgroundColor: colors.lavenderSoft },
  moreAction: { backgroundColor: colors.surfaceMuted },
  expandedChevron: { transform: [{ rotate: '180deg' }] },
  actionPressed: { opacity: 0.72, transform: [{ scale: 0.99 }] },
  actionLabel: { color: colors.text, flex: 1, fontSize: 14, fontWeight: '800' },
  startMarker: { position: 'absolute', top: 0, left: 0, height: 24, width: 1 },
  floatingQuickActionCompact: { width: 56, height: 56, paddingHorizontal: 0, paddingVertical: 0 },
  floatingQuickAction: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    elevation: 4,
    flexDirection: 'row',
    minWidth: 56,
    justifyContent: 'center',
    minHeight: 56,
    paddingHorizontal: 18,
    position: 'absolute',
    maxWidth: '92%',
    paddingVertical: spacing.sm,
    shadowColor: colors.text,
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 9,
    zIndex: 3,
  },
  floatingQuickActionPressed: {
    backgroundColor: colors.primaryPressed,
    transform: [{ scale: 0.98 }],
  },
  floatingQuickActionText: {
    paddingLeft: spacing.sm,
    flexShrink: 1,
    textAlign: 'center',
    color: colors.onAccent,
    fontSize: 14,
    fontWeight: '900',
  },
  pickerBackdrop: {
    backgroundColor: 'rgba(24, 35, 75, 0.58)',
    flex: 1,
    justifyContent: 'flex-end',
  },
  pickerDismissArea: {
    flex: 1,
  },
  pickerSheet: {
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    gap: spacing.lg,
    maxWidth: 640,
    padding: spacing.lg,
    width: '100%',
  },
  pickerHandle: {
    alignSelf: 'center',
    backgroundColor: colors.border,
    borderRadius: radius.pill,
    height: 5,
    width: 48,
  },
  pickerHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  pickerHeadingCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  pickerTitle: {
    color: colors.text,
    fontSize: 23,
    fontWeight: '900',
    lineHeight: 29,
  },
  pickerCloseButton: { ...modalCloseTarget, backgroundColor: colors.surfaceMuted },
  pickerOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingBottom: spacing.sm,
  },
  pickerOption: {
    alignItems: 'center',
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    flexBasis: '47%',
    flexDirection: 'row',
    flexGrow: 1,
    gap: spacing.sm,
    minHeight: 64,
    minWidth: 140,
    paddingHorizontal: spacing.md,
  },
  pickerOptionIcon: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 38,
    justifyContent: 'center',
    width: 38,
  },
  pickerOptionLabel: {
    color: colors.text,
    flex: 1,
    fontSize: 14,
    fontWeight: '900',
  },
  readOnlyNotice: {
    backgroundColor: colors.butterSoft,
    borderRadius: radius.md,
    gap: spacing.xs,
    padding: spacing.lg,
  },
  readOnlyTitle: { color: colors.text, fontSize: 16, fontWeight: '900' },
  readOnlyText: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
  expectedNotice: {
    alignItems: 'center',
    backgroundColor: colors.butterSoft,
    borderRadius: radius.md,
    flexDirection: 'row',
    gap: spacing.lg,
    padding: spacing.lg,
  },
  expectedNoticeCopy: { flex: 1, gap: spacing.xs },
  expectedNoticeTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '900',
  },
  expectedNoticeText: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  expectedButton: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  expectedButtonText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '900',
  },
  sectionActions: {
    flexShrink: 0,
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    marginLeft: 'auto',
  },
  refreshButton: {
    alignItems: 'center',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.pill,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  refreshButtonPressed: { opacity: 0.72 },
  refreshIconSpin: {
    transform: [{ rotate: '180deg' }],
  },
  liveBadge: {
    alignItems: 'center',
    backgroundColor: colors.aquaSoft,
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  liveDot: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    height: 7,
    width: 7,
  },
  liveText: {
    color: colors.primaryPressed,
    fontSize: 12,
    fontWeight: '900',
  },
  timeline: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  timelineEvent: {
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.lg,
  },
  timelineGlyph: {
    alignItems: 'center',
    borderRadius: radius.md,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  timelineCopy: { flex: 1, gap: spacing.xs },
  timelineTitleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  timelineTitle: {
    color: colors.text,
    flex: 1,
    fontSize: 16,
    fontWeight: '900',
  },
  timelineTime: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '800',
  },
  timelineMeta: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  timelineEditButton: {
    alignItems: 'center',
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  timelineEditGlyph: {
    alignItems: 'center',
    backgroundColor: colors.aquaSoft,
    borderRadius: radius.pill,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  timelineEditButtonPressed: {
    opacity: 0.68,
    transform: [{ scale: 0.98 }],
  },
  timelineDescription: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  timelineNote: {
    color: colors.text,
    fontSize: 14,
    fontStyle: 'italic',
    lineHeight: 20,
  },
  timelineAuthor: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    marginTop: spacing.xs,
  },
  timelineAuthorRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  emptyTimeline: {
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.xxl,
  },
  emptyTimelineTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '900',
  },
  emptyTimelineText: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
    maxWidth: 380,
    textAlign: 'center',
  },
  stateScreen: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
  },
  stateTitle: {
    color: colors.text,
    fontSize: 23,
    fontWeight: '900',
    marginTop: spacing.md,
    textAlign: 'center',
  },
  stateText: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: spacing.lg,
    marginTop: spacing.sm,
    maxWidth: 420,
    textAlign: 'center',
  },
  setupCard: {
    alignItems: 'center',
    backgroundColor: colors.sky,
    borderRadius: radius.lg,
    gap: spacing.sm,
    padding: spacing.xl,
  },
  setupEyebrow: {
    color: colors.primaryPressed,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  setupTitle: {
    color: colors.text,
    fontSize: 26,
    fontWeight: '900',
    maxWidth: 560,
    textAlign: 'center',
  },
  setupText: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: spacing.md,
    maxWidth: 540,
    textAlign: 'center',
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    minHeight: 52,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  primaryButtonPressed: { backgroundColor: colors.primaryPressed },
  primaryButtonText: {
    color: colors.onAccent,
    fontSize: 15,
    fontWeight: '900',
  },
}));
