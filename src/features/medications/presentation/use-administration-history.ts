import { useEffect, useMemo, useState } from 'react';

import {
  MedicationError,
  type MedicationAdministrationFilterOption,
  type MedicationAdministrationPage,
  type MedicationPageSize,
  type MedicationRepository,
} from '@/features/medications/application/medication-repository';
import {
  createMedicationPresetRange,
  medicationRangeToTimestamps,
  type MedicationDateRange,
  type MedicationRangePreset,
} from '@/features/medications/domain/baby-medication';

export function messageFor(error: unknown): string {
  if (error instanceof MedicationError && error.reason === 'not_allowed')
    return 'No tienes permiso para realizar este cambio.';
  if (error instanceof MedicationError && error.reason === 'invalid')
    return 'Revisa la dosis, la unidad y los demás datos.';
  if (error instanceof MedicationError && error.reason === 'not_found')
    return 'Este registro ya no está disponible.';
  return 'No pudimos completar la acción. Comprueba la conexión e inténtalo de nuevo.';
}

interface HistoryOptions {
  babyId: string;
  enabled: boolean;
  reload: number;
  repository: MedicationRepository;
  setLoading: (loading: boolean) => void;
  setError: (message: string) => void;
}

export function useAdministrationHistory({
  babyId, enabled, reload, repository, setLoading, setError,
}: HistoryOptions) {
  const [showRetiredAdministrations, setShowRetiredAdministrations] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<MedicationPageSize>(20);
  const [administrations, setAdministrations] = useState<MedicationAdministrationPage>();
  const [administrationFilterOptions, setAdministrationFilterOptions] = useState<
    MedicationAdministrationFilterOption[]
  >([]);
  const [medicationFilter, setMedicationFilter] = useState('all');
  const [rangePreset, setRangePreset] = useState<MedicationRangePreset>('month');
  const [range, setRange] = useState<MedicationDateRange>(() => createMedicationPresetRange('month'));

  const filterOptions = useMemo(
    () => [
      { label: 'Todos los medicamentos y vacunas', value: 'all' },
      ...administrationFilterOptions.map((item) => ({
        label: item.name,
        supportingText: item.presentation,
        value: item.medicationId,
      })),
    ],
    [administrationFilterOptions],
  );
  const administrationScopeFilters = useMemo(
    () => ({
      ...medicationRangeToTimestamps(range),
      retired: showRetiredAdministrations,
    }),
    [range, showRetiredAdministrations],
  );
  const administrationFilters = useMemo(
    () => ({
      ...administrationScopeFilters,
      medicationId: medicationFilter === 'all' ? undefined : medicationFilter,
    }),
    [administrationScopeFilters, medicationFilter],
  );

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void repository
      .loadAdministrationPage(babyId, page, pageSize, administrationFilters)
      .then((result) => active && setAdministrations(result))
      .catch((reason) => active && setError(messageFor(reason)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [administrationFilters, babyId, enabled, page, pageSize, reload, repository, setError, setLoading]);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void repository
      .loadAdministrationFilterOptions(babyId, administrationScopeFilters)
      .then((options) => {
        if (!active) return;
        setAdministrationFilterOptions(options);
        setMedicationFilter((current) =>
          current === 'all' || options.some((option) => option.medicationId === current) ? current : 'all',
        );
      })
      .catch((reason) => active && setError(messageFor(reason)));
    return () => {
      active = false;
    };
  }, [administrationScopeFilters, babyId, enabled, reload, repository, setError]);

  function selectRangePreset(nextPreset: MedicationRangePreset) {
    setRangePreset(nextPreset);
    if (nextPreset !== 'custom') setRange(createMedicationPresetRange(nextPreset));
    setPage(1);
  }

  return {
    administrations, administrationFilters, filterOptions, medicationFilter, setMedicationFilter,
    page, setPage, pageSize, setPageSize, range, setRange, rangePreset, selectRangePreset,
    showRetiredAdministrations, setShowRetiredAdministrations,
  };
}
