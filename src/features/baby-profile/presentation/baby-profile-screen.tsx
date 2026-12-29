import { Image } from 'expo-image';
import {
  Camera,
  ChevronDown,
  ChevronRight,
  FileText,
  Heart,
  HeartHandshake,
  Lock,
  MapPinned,
  Pill,
  WalletCards,
  MoveVertical,
  Plus,
  Sparkles,
  Sun,
  Trash2,
  Unlock,
  X,
} from 'lucide-react-native';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  BabyPhotoError,
  type BabyPhotoRepository,
} from '@/features/baby-profile/application/baby-photo-repository';
import type { BabyProfileRepository } from '@/features/baby-profile/application/baby-profile-repository';
import {
  formatBloodType,
  parseBloodType,
  type BloodTypeSelection,
} from '@/features/baby-profile/application/parse-blood-type';
import { validateBabyProfile } from '@/features/baby-profile/application/validate-baby-profile';
import type {
  BabyLifeStage,
  BabyProfile,
  SexAtBirth,
} from '@/features/baby-profile/domain/baby-profile';
import { pickAndPrepareBabyPhoto } from '@/features/baby-profile/infrastructure/baby-photo-image-picker';
import type { BabyAvatarRepository } from '@/features/avatars/application/baby-avatar-repository';
import { babyAvatarVariants, resolveBabyAvatar, type BabyAvatarVariant } from '@/features/avatars/domain/avatar';
import { AnimalAvatar } from '@/features/avatars/presentation/animal-avatar';
import { AvatarPickerModal } from '@/features/avatars/presentation/avatar-picker-modal';
import { DatePickerField } from '@/features/baby-profile/presentation/date-picker-field';
import { ProfileField } from '@/features/baby-profile/presentation/profile-field';
import { SegmentedControl } from '@/features/baby-profile/presentation/segmented-control';
import {
  SelectField,
  type SelectOption,
} from '@/features/baby-profile/presentation/select-field';
import {
  formatGramsAsKilogramsInput,
  parseKilogramsToGrams,
} from '@/shared/domain/weight';
import { dateToIso } from '@/shared/presentation/date';
import { NuniMascot } from '@/shared/presentation/nuni-mascot';
import {
  appScreenContentBottomPadding,
  appScreenSafeAreaEdges,
} from '@/shared/presentation/app-screen-layout';
import { colors, createThemedStyleSheet, radius, spacing } from '@/shared/presentation/theme';

const lifeStageOptions = [
  { label: 'Aún por nacer', value: 'expected' },
  { label: 'Ya nació', value: 'born' },
] satisfies { label: string; value: BabyLifeStage }[];

const sexOptions = [
  { label: 'Niña', value: 'female' },
  { label: 'Niño', value: 'male' },
  { label: 'Otro', value: 'intersex' },
  { label: 'Sin indicar', value: 'unknown' },
] satisfies { label: string; value: SexAtBirth }[];

const bloodTypeOptions = [
  { label: 'A+', value: 'A+' },
  { label: 'A−', value: 'A-' },
  { label: 'B+', value: 'B+' },
  { label: 'B−', value: 'B-' },
  { label: 'AB+', value: 'AB+' },
  { label: 'AB−', value: 'AB-' },
  { label: 'O+', value: 'O+' },
  { label: 'O−', value: 'O-' },
  {
    label: 'No consta',
    supportingText: 'Todavía no aparece en la documentación',
    value: 'unknown',
  },
] satisfies SelectOption<BloodTypeSelection>[];

interface SectionHeadingProps {
  accent: string;
  icon?: React.ComponentType<{ color?: string; size?: number }>;
  lock?: {
    isLocked: boolean;
    onToggle?: () => void;
  };
  optional?: boolean;
  title: string;
}

function SectionHeading({
  accent,
  icon: Icon,
  lock,
  optional = false,
  title,
}: SectionHeadingProps) {
  const LockIcon = lock?.isLocked ? Lock : Unlock;

  return (
    <View style={styles.sectionHeading}>
      <View style={styles.sectionTitleRow}>
        <View style={[styles.sectionIcon, { backgroundColor: accent }]}>
          {Icon ? <Icon color={colors.text} size={16} /> : null}
        </View>
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      <View style={styles.sectionHeadingActions}>
        {optional && !lock ? <Text style={styles.optional}>Opcional</Text> : null}
        {lock ? (
          <Pressable
            accessibilityHint={
              lock.onToggle
                ? lock.isLocked
                  ? 'Permite editar los datos de esta sección'
                  : 'Protege los datos de esta sección'
                : undefined
            }
            accessibilityLabel={lock.isLocked ? `Desbloquear ${title}` : `Bloquear ${title}`}
            accessibilityRole="button"
            accessibilityState={{ disabled: !lock.onToggle }}
            disabled={!lock.onToggle}
            hitSlop={6}
            onPress={lock.onToggle}
            style={({ pressed }) => [
              styles.sectionLockButton,
              !lock.isLocked && styles.sectionLockButtonUnlocked,
              pressed && styles.sectionLockButtonPressed,
            ]}
          >
            <LockIcon
              color={lock.isLocked ? colors.textMuted : colors.coralPressed}
              size={18}
            />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

type LockableProfileSection = 'birthMeasurements' | 'gestation' | 'health' | 'main';

function hasSectionData(
  profile: BabyProfile | undefined,
  section: LockableProfileSection,
): boolean {
  if (!profile) {
    return false;
  }

  if (section === 'main') {
    return Boolean(
      profile.name.trim() ||
        profile.birthDate ||
        profile.expectedDueDate ||
        (profile.sexAtBirth && profile.sexAtBirth !== 'unknown'),
    );
  }

  if (section === 'gestation') {
    return (
      profile.gestationalAgeWeeks !== undefined ||
      profile.gestationalAgeDays !== undefined
    );
  }

  if (section === 'birthMeasurements') {
    const measurement = profile.birthMeasurement;

    return Boolean(
      measurement &&
        (measurement.weightGrams !== undefined ||
          measurement.lengthCentimeters !== undefined ||
          measurement.headCircumferenceCentimeters !== undefined),
    );
  }

  return Boolean(profile.bloodGroup || profile.rhesusFactor || profile.notes?.trim());
}

function parseOptionalNumber(value: string): number | undefined {
  if (!value.trim()) {
    return undefined;
  }

  const number = Number(value.replace(',', '.'));
  return Number.isFinite(number) ? number : undefined;
}

interface BabyProfileScreenProps {
  babyId?: string;
  babyAvatarRepository: BabyAvatarRepository;
  babyPhotoRepository: BabyPhotoRepository;
  canManageBabies?: boolean;
  familyId: string;
  onArchive?: () => Promise<void>;
  onPhotoChanged?: () => Promise<void> | void;
  onOpenDocuments?: () => void;
  onOpenContacts?: () => void;
  onOpenExpenses?: () => void;
  onOpenMedications?: () => void;
  onSaved?: (babyId: string) => void;
  onUnfollow?: () => Promise<void>;
  repository: BabyProfileRepository;
  topContent?: ReactNode;
}

export function BabyProfileScreen({
  babyId: selectedBabyId,
  babyAvatarRepository,
  babyPhotoRepository,
  canManageBabies = false,
  familyId,
  onArchive,
  onPhotoChanged,
  onOpenDocuments,
  onOpenContacts,
  onOpenExpenses,
  onOpenMedications,
  onSaved,
  onUnfollow,
  repository,
  topContent,
}: BabyProfileScreenProps) {
  const { width, fontScale } = useWindowDimensions();
  const wide = width >= 860 && fontScale < 1.4;
  const [isProfileOpen, setProfileOpen] = useState(false);
  const [lifeStage, setLifeStage] = useState<BabyLifeStage>('expected');
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [sexAtBirth, setSexAtBirth] = useState<SexAtBirth>('unknown');
  const [gestationalWeeks, setGestationalWeeks] = useState('');
  const [gestationalDays, setGestationalDays] = useState('');
  const [weightKilograms, setWeightKilograms] = useState('');
  const [lengthCentimeters, setLengthCentimeters] = useState('');
  const [headCircumference, setHeadCircumference] = useState('');
  const [bloodType, setBloodType] = useState<BloodTypeSelection>();
  const [notes, setNotes] = useState('');
  const [hasReviewed, setHasReviewed] = useState(false);
  const [storedBabyId, setStoredBabyId] = useState<string>();
  const [lastSavedProfile, setLastSavedProfile] = useState<BabyProfile>();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [pendingAccessAction, setPendingAccessAction] = useState<
    'archive' | 'unfollow'
  >();
  const [isChangingAccess, setIsChangingAccess] = useState(false);
  const [accessError, setAccessError] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string>();
  const [avatarKey, setAvatarKey] = useState<BabyAvatarVariant>();
  const [isAvatarPickerOpen, setIsAvatarPickerOpen] = useState(false);
  const [isPhotoLoading, setIsPhotoLoading] = useState(Boolean(selectedBabyId));
  const [isPhotoSaving, setIsPhotoSaving] = useState(false);
  const [photoError, setPhotoError] = useState<string>();
  const [isConfirmingPhotoRemoval, setIsConfirmingPhotoRemoval] = useState(false);
  const [isPhotoViewerOpen, setIsPhotoViewerOpen] = useState(false);
  const [isLifeStageUnlocked, setIsLifeStageUnlocked] = useState(false);
  const [unlockedSections, setUnlockedSections] = useState<
    ReadonlySet<LockableProfileSection>
  >(() => new Set());
  const isReadOnly = !canManageBabies;
  const isBornLifeStageLocked =
    lastSavedProfile?.lifeStage === 'born' && !isLifeStageUnlocked;
  const parsedWeightGrams = parseKilogramsToGrams(
    weightKilograms,
    0.3,
    7,
  );
  const weightInputIsInvalid =
    Boolean(weightKilograms.trim()) && parsedWeightGrams === undefined;

  useEffect(() => {
    let active = true;

    void repository
      .load(selectedBabyId)
      .then((storedProfile) => {
        if (!active || !storedProfile) {
          return;
        }

        const loadedProfile = storedProfile.profile;
        const measurement = loadedProfile.birthMeasurement;

        setStoredBabyId(storedProfile.id);
        setLifeStage(loadedProfile.lifeStage);
        setName(loadedProfile.name);
        setDate(
          loadedProfile.lifeStage === 'expected'
            ? (loadedProfile.expectedDueDate ?? '')
            : (loadedProfile.birthDate ?? ''),
        );
        setSexAtBirth(loadedProfile.sexAtBirth ?? 'unknown');
        setGestationalWeeks(
          loadedProfile.gestationalAgeWeeks?.toString() ?? '',
        );
        setGestationalDays(loadedProfile.gestationalAgeDays?.toString() ?? '');
        setWeightKilograms(
          formatGramsAsKilogramsInput(measurement?.weightGrams),
        );
        setLengthCentimeters(
          measurement?.lengthCentimeters?.toString() ?? '',
        );
        setHeadCircumference(
          measurement?.headCircumferenceCentimeters?.toString() ?? '',
        );
        setBloodType(
          formatBloodType(
            loadedProfile.bloodGroup,
            loadedProfile.rhesusFactor,
          ),
        );
        setNotes(loadedProfile.notes ?? '');
        setLastSavedProfile(loadedProfile);
        setIsLifeStageUnlocked(false);
        setUnlockedSections(new Set());
      })
      .catch(() => {
        if (active) {
          setLoadError(true);
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [loadAttempt, repository, selectedBabyId]);

  useEffect(() => {
    let active = true;

    if (!selectedBabyId) {
      return () => {
        active = false;
      };
    }

    void babyPhotoRepository
      .load(selectedBabyId)
      .then((url) => {
        if (active) {
          setPhotoUrl(url);
        }
      })
      .catch(() => {
        if (active) {
          setPhotoError('No pudimos cargar la foto. Inténtalo de nuevo.');
        }
      })
      .finally(() => {
        if (active) {
          setIsPhotoLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [babyPhotoRepository, selectedBabyId]);

  useEffect(() => {
    let active = true;

    if (!selectedBabyId) return () => { active = false; };

    void babyAvatarRepository.load(selectedBabyId).then((storedAvatar) => {
      if (active) setAvatarKey(storedAvatar);
    }).catch(() => {
      if (active) setPhotoError('No pudimos cargar el animalito del bebé.');
    });

    return () => { active = false; };
  }, [babyAvatarRepository, selectedBabyId]);

  async function handleSelectAvatar(nextAvatar: BabyAvatarVariant) {
    if (!storedBabyId) return;

    try {
      await babyAvatarRepository.save(storedBabyId, nextAvatar);
      setAvatarKey(nextAvatar);
      void onPhotoChanged?.();
    } catch {
      setPhotoError('No pudimos guardar el animalito. Inténtalo de nuevo.');
    }
  }

  async function handlePickPhoto() {
    if (!storedBabyId) {
      setPhotoError('Guarda primero el perfil para poder añadir la foto.');
      return;
    }

    setIsPhotoSaving(true);
    setPhotoError(undefined);

    try {
      const image = await pickAndPrepareBabyPhoto();

      if (!image) {
        return;
      }

      const url = await babyPhotoRepository.replace({
        babyId: storedBabyId,
        familyId,
        image,
      });
      setPhotoUrl(url);
      void onPhotoChanged?.();
    } catch (error) {
      const message =
        error instanceof BabyPhotoError && error.code === 'not_allowed'
          ? 'Necesitamos permiso para acceder a tus fotos.'
          : error instanceof BabyPhotoError && error.code === 'invalid_image'
            ? 'Elige una imagen JPG, PNG o WebP de hasta 10 MB.'
            : 'No pudimos guardar la foto. Comprueba la conexión e inténtalo de nuevo.';
      setPhotoError(message);
    } finally {
      setIsPhotoSaving(false);
    }
  }

  async function handleRemovePhoto() {
    if (!storedBabyId) {
      return;
    }

    setIsPhotoSaving(true);
    setPhotoError(undefined);

    try {
      await babyPhotoRepository.remove(storedBabyId);
      setPhotoUrl(undefined);
      setIsConfirmingPhotoRemoval(false);
      void onPhotoChanged?.();
    } catch {
      setPhotoError('No pudimos retirar la foto. Inténtalo de nuevo.');
    } finally {
      setIsPhotoSaving(false);
    }
  }

  async function handleAccessAction() {
    const action =
      pendingAccessAction === 'archive' ? onArchive : onUnfollow;

    if (!action) {
      return;
    }

    setIsChangingAccess(true);
    setAccessError(false);

    try {
      await action();
    } catch {
      setAccessError(true);
      setIsChangingAccess(false);
    }
  }

  const profile = useMemo<BabyProfile>(
    () => {
      const bloodDetails = parseBloodType(bloodType);

      return {
        lifeStage,
        name,
        expectedDueDate: lifeStage === 'expected' ? date : undefined,
        birthDate: lifeStage === 'born' ? date : undefined,
        sexAtBirth,
        ...bloodDetails,
        gestationalAgeWeeks: parseOptionalNumber(gestationalWeeks),
        gestationalAgeDays: parseOptionalNumber(gestationalDays),
        birthMeasurement:
          lifeStage === 'born'
            ? {
                weightGrams: parsedWeightGrams,
                lengthCentimeters: parseOptionalNumber(lengthCentimeters),
                headCircumferenceCentimeters: parseOptionalNumber(headCircumference),
              }
            : undefined,
        notes: notes.trim() || undefined,
      };
    },
    [
      bloodType,
      date,
      gestationalDays,
      gestationalWeeks,
      headCircumference,
      lengthCentimeters,
      lifeStage,
      name,
      notes,
      parsedWeightGrams,
      sexAtBirth,
    ],
  );

  const validationErrors = useMemo(
    () => {
      if (!hasReviewed) {
        return [];
      }

      const errors = validateBabyProfile(profile);

      if (weightInputIsInvalid) {
        errors.push({
          field: 'birthMeasurement',
          message: 'El peso debe estar entre 0,3 y 7 kg.',
        });
      }

      return errors;
    },
    [hasReviewed, profile, weightInputIsInvalid],
  );
  const isValid = hasReviewed && validationErrors.length === 0;
  const hasUnsavedChanges =
    !lastSavedProfile ||
    JSON.stringify(profile) !== JSON.stringify(lastSavedProfile);
  const isSaved = Boolean(lastSavedProfile) && !hasUnsavedChanges;
  const resourceLinks = [
    { Icon: FileText, label: 'Documentos', onPress: onOpenDocuments, tone: styles.documentsTone },
    { Icon: MapPinned, label: 'Contactos importantes', onPress: onOpenContacts, tone: styles.contactsTone },
    { Icon: WalletCards, label: 'Gastos', onPress: onOpenExpenses, tone: styles.expensesTone },
    { Icon: Pill, label: 'Medicamentos y vacunas', onPress: onOpenMedications, tone: styles.medicationTone },
  ];
  const storedMeasurements = lastSavedProfile?.birthMeasurement;
  const birthDetails = [
    storedMeasurements?.weightGrams !== undefined
      ? `${formatGramsAsKilogramsInput(storedMeasurements.weightGrams)} kg`
      : undefined,
    storedMeasurements?.lengthCentimeters !== undefined
      ? `${storedMeasurements.lengthCentimeters.toLocaleString('es-ES')} cm`
      : undefined,
  ].filter(Boolean).join(' · ');
  const storedBloodType = formatBloodType(lastSavedProfile?.bloodGroup, lastSavedProfile?.rhesusFactor);
  const storedProfileFacts = [
    {
      label: 'Gestación',
      value: lastSavedProfile?.gestationalAgeWeeks !== undefined
        ? `${lastSavedProfile.gestationalAgeWeeks} sem.${lastSavedProfile.gestationalAgeDays ? ` + ${lastSavedProfile.gestationalAgeDays} d` : ''}`
        : 'Sin registrar',
    },
    { label: 'Medidas al nacer', value: birthDetails || 'Sin registrar' },
    {
      label: 'Grupo sanguíneo y Rh',
      value: storedBloodType === 'unknown' ? 'No indicado' : storedBloodType ?? 'Sin registrar',
    },
  ];

  function isSectionLocked(section: LockableProfileSection): boolean {
    return hasSectionData(lastSavedProfile, section) && !unlockedSections.has(section);
  }

  function getSectionLock(section: LockableProfileSection) {
    if (!hasSectionData(lastSavedProfile, section)) {
      return undefined;
    }

    return {
      isLocked: isSectionLocked(section),
      onToggle: isReadOnly
        ? undefined
        : () => {
            setUnlockedSections((current) => {
              const next = new Set(current);

              if (next.has(section)) {
                next.delete(section);
              } else {
                next.add(section);
              }

              return next;
            });
          },
    };
  }

  function getError(field: keyof BabyProfile | 'birthMeasurement'): string | undefined {
    return validationErrors.find((error) => error.field === field)?.message;
  }

  async function handleSave() {
    setHasReviewed(true);
    setSaveError(false);

    if (validateBabyProfile(profile).length > 0) {
      return;
    }

    setIsSaving(true);

    try {
      const storedProfile = await repository.save({
        babyId: storedBabyId,
        familyId,
        profile,
      });
      setStoredBabyId(storedProfile.id);
      setName(storedProfile.profile.name);
      setNotes(storedProfile.profile.notes ?? '');
      setLastSavedProfile(storedProfile.profile);
      setProfileOpen(true);
      setIsLifeStageUnlocked(false);
      setUnlockedSections(new Set());
      onSaved?.(storedProfile.id);
    } catch {
      setSaveError(true);
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) {
    return (
      <SafeAreaView edges={appScreenSafeAreaEdges} style={styles.safeArea}>
        <View style={styles.stateScreen}>
          <NuniMascot size={150} />
          <Text style={styles.stateTitle}>Preparando el perfil</Text>
          <Text style={styles.stateText}>
            Estamos recuperando la información guardada de tu familia.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (loadError) {
    return (
      <SafeAreaView edges={appScreenSafeAreaEdges} style={styles.safeArea}>
        <View style={styles.stateScreen}>
          <NuniMascot size={150} />
          <Text style={styles.stateTitle}>No pudimos cargar el perfil</Text>
          <Text style={styles.stateText}>
            Revisa tu conexión e inténtalo de nuevo. Tus datos siguen seguros.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setIsLoading(true);
              setLoadError(false);
              setLoadAttempt((attempt) => attempt + 1);
            }}
            style={({ pressed }) => [
              styles.primaryButton,
              styles.retryButton,
              pressed && styles.primaryButtonPressed,
            ]}
          >
            <Text style={styles.primaryButtonText}>Volver a intentar</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={appScreenSafeAreaEdges} style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {topContent}
          <View style={[styles.profileOverview, wide && styles.profileOverviewWide]}>
            <View style={styles.profileColumn}>
              <View style={styles.profileHeading}>
                <Text accessibilityRole="header" style={styles.profileTitle}>
                  {lastSavedProfile ? `Perfil de ${lastSavedProfile.name}` : 'Perfil del bebé'}
                </Text>
                {lastSavedProfile ? (
                  <Text style={styles.profileStage}>
                    {lastSavedProfile.lifeStage === 'born' ? 'Ya nació' : 'En camino'}
                  </Text>
                ) : null}
              </View>
              <View style={styles.photoCard}>
                <View style={styles.photoMain}>
                  <Pressable
                    accessibilityLabel={photoUrl ? `Ampliar foto de ${name || 'bebé'}` : undefined}
                    accessibilityRole={photoUrl ? 'button' : undefined}
                    disabled={!photoUrl}
                    onPress={() => setIsPhotoViewerOpen(true)}
                    style={({ pressed }) => [
                      styles.photoPlaceholder,
                      pressed && photoUrl && styles.photoActionPressed,
                    ]}
                  >
                    {photoUrl ? (
                      <Image
                        contentFit="cover"
                        source={{ uri: photoUrl }}
                        style={styles.photoImage}
                        transition={180}
                      />
                    ) : (
                      <AnimalAvatar
                        accessibilityLabel={`Avatar de ${name || 'bebé'}`}
                        size={64}
                        variant={resolveBabyAvatar(avatarKey, sexAtBirth)}
                      />
                    )}
                  </Pressable>
                  <View style={styles.photoCopy}>
                    <Text style={styles.photoTitle}>Foto del bebé</Text>
                    <Text style={styles.photoHint}>
                      {isPhotoLoading
                        ? 'Cargando la foto privada…'
                        : 'Solo las personas autorizadas de la familia pueden verla.'}
                    </Text>
                    {canManageBabies ? (
                      <View style={styles.photoActions}>
                        <Pressable
                          accessibilityRole="button"
                          disabled={!storedBabyId}
                          onPress={() => setIsAvatarPickerOpen(true)}
                          style={({ pressed }) => [styles.photoAction, pressed && styles.photoActionPressed, !storedBabyId && styles.photoActionDisabled]}
                        >
                          <Sparkles color={colors.primaryPressed} size={16} />
                          <Text style={styles.photoActionText}>Elegir animalito</Text>
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          disabled={isPhotoSaving || !storedBabyId}
                          onPress={() => void handlePickPhoto()}
                          style={({ pressed }) => [
                            styles.photoAction,
                            pressed && styles.photoActionPressed,
                            (isPhotoSaving || !storedBabyId) && styles.photoActionDisabled,
                          ]}
                        >
                          <Camera color={colors.primaryPressed} size={16} />
                          <Text style={styles.photoActionText}>
                            {isPhotoSaving
                              ? 'Actualizando…'
                              : photoUrl
                                ? 'Cambiar foto'
                                : 'Añadir foto'}
                          </Text>
                        </Pressable>
                        {photoUrl ? (
                          <Pressable
                            accessibilityRole="button"
                            disabled={isPhotoSaving}
                            onPress={() => setIsConfirmingPhotoRemoval(true)}
                            style={({ pressed }) => [
                              styles.photoRemoveAction,
                              pressed && styles.photoActionPressed,
                            ]}
                          >
                            <Trash2 color={colors.error} size={15} />
                            <Text style={styles.photoRemoveText}>Retirar foto</Text>
                          </Pressable>
                        ) : null}
                      </View>
                    ) : null}
                    {canManageBabies && !storedBabyId ? (
                      <Text style={styles.photoSaveFirst}>
                        Guarda el perfil antes de añadir una foto.
                      </Text>
                    ) : null}
                  </View>
                  <View style={styles.privateBadge}>
                    <Text style={styles.privateBadgeText}>PRIVADA</Text>
                  </View>
                </View>
                {isConfirmingPhotoRemoval ? (
                  <View style={styles.photoConfirmation}>
                    <Text style={styles.confirmationTitle}>¿Retirar esta foto?</Text>
                    <Text style={styles.confirmationText}>
                      Dejará de estar disponible para toda la familia. Podrás añadir otra cuando quieras.
                    </Text>
                    <View style={styles.confirmationActions}>
                      <Pressable
                        accessibilityRole="button"
                        disabled={isPhotoSaving}
                        onPress={() => setIsConfirmingPhotoRemoval(false)}
                        style={styles.confirmationCancel}
                      >
                        <Text style={styles.confirmationCancelText}>Cancelar</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        disabled={isPhotoSaving}
                        onPress={() => void handleRemovePhoto()}
                        style={styles.confirmationAccept}
                      >
                        <Text style={styles.confirmationAcceptText}>
                          {isPhotoSaving ? 'Retirando…' : 'Retirar foto'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}
                {photoError ? (
                  <Text accessibilityLiveRegion="polite" style={styles.photoError}>
                    {photoError}
                  </Text>
                ) : null}
              </View>

              <AvatarPickerModal
                current={resolveBabyAvatar(avatarKey, sexAtBirth)}
                hasPhoto={Boolean(photoUrl)}
                onClose={() => setIsAvatarPickerOpen(false)}
                onPickPhoto={handlePickPhoto}
                onSelect={handleSelectAvatar}
                title="Elige su animalito"
                variants={babyAvatarVariants}
                visible={isAvatarPickerOpen}
              />
            </View>

            {storedBabyId && resourceLinks.some(({ onPress }) => onPress) ? (
              <View style={[styles.resources, wide && styles.resourcesWide]}>
                <Text accessibilityRole="header" style={styles.resourceTitle}>Información del bebé</Text>
                {resourceLinks.map(({ Icon, label, onPress, tone }) => onPress ? (
                  <Pressable
                    accessibilityRole="button"
                    key={label}
                    onPress={onPress}
                    style={({ pressed }) => [styles.documentsCard, pressed && styles.photoActionPressed]}
                  >
                    <View style={[styles.documentsIcon, tone]}>
                      <Icon color={colors.text} size={20} />
                    </View>
                    <Text style={[styles.photoTitle, styles.photoCopy]}>{label}</Text>
                    <ChevronRight color={colors.primaryPressed} size={18} />
                  </Pressable>
                ) : null)}
              </View>
            ) : null}
          </View>

          {lastSavedProfile ? (
            <View style={styles.profileDetails}>
              <View style={styles.profileDetailsHeading}>
                <Text accessibilityRole="header" style={styles.resourceTitle}>Datos del perfil</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: isProfileOpen }}
                  onPress={() => setProfileOpen((open) => !open)}
                  style={({ pressed }) => [styles.photoAction, pressed && styles.photoActionPressed]}
                >
                  <Text style={styles.photoActionText}>
                    {isProfileOpen ? 'Ocultar datos' : isReadOnly ? 'Ver datos' : 'Editar perfil'}
                  </Text>
                  <ChevronDown color={colors.primaryPressed} size={16} />
                </Pressable>
              </View>
              <View style={styles.profileFacts}>
                {storedProfileFacts.map(({ label, value }) => (
                  <View key={label} style={styles.profileFact}>
                    <Text style={styles.photoHint}>{label}</Text>
                    <Text style={styles.photoTitle}>{value}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {!lastSavedProfile || isProfileOpen ? (
            <View style={styles.profileFields}>
              {lastSavedProfile && !isReadOnly ? (
                <View style={styles.fieldsProtectionLegend}>
                  <Lock color={colors.textMuted} size={15} />
                  <Text style={styles.fieldsProtectionLegendText}>
                    Los datos guardados están protegidos. Toca el candado de una sección para editarlos.
                  </Text>
                </View>
              ) : null}

              <View style={[styles.section, styles.momentSection]}>
                <SectionHeading
                  accent={colors.butter}
                  icon={Sun}
                  lock={
                    lastSavedProfile?.lifeStage === 'born'
                      ? {
                          isLocked: isBornLifeStageLocked,
                          onToggle: isReadOnly
                            ? undefined
                            : () => setIsLifeStageUnlocked((value) => !value),
                        }
                      : undefined
                  }
                  title="Momento"
                />
                <SegmentedControl
                  disabled={isReadOnly || isBornLifeStageLocked}
                  onChange={(value) => {
                    setLifeStage(value);
                    setDate('');
                    setHasReviewed(false);
                  }}
                  options={lifeStageOptions}
                  value={lifeStage}
                />
              </View>

              <View style={styles.section}>
                <SectionHeading
                  accent={colors.aquaSoft}
                  icon={Heart}
                  lock={getSectionLock('main')}
                  title="Datos principales"
                />
                <ProfileField
                  autoCapitalize="words"
                  disabled={isReadOnly || isSectionLocked('main')}
                  error={getError('name')}
                  label="Nombre"
                  onChangeText={setName}
                  placeholder="Nombre del bebé"
                  value={name}
                />
                <DatePickerField
                  disabled={isReadOnly || isSectionLocked('main')}
                  error={getError(lifeStage === 'expected' ? 'expectedDueDate' : 'birthDate')}
                  label={lifeStage === 'expected' ? 'Fecha probable de parto' : 'Fecha de nacimiento'}
                  maximumDate={lifeStage === 'born' ? dateToIso(new Date()) : undefined}
                  onChange={setDate}
                  value={date}
                />
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Sexo registrado al nacer</Text>
                  <SegmentedControl
                    disabled={isReadOnly || isSectionLocked('main')}
                    onChange={setSexAtBirth}
                    options={sexOptions}
                    value={sexAtBirth}
                  />
                  <Text style={styles.fieldHint}>
                    Es opcional y se utiliza únicamente cuando aporta contexto de salud.
                  </Text>
                </View>
              </View>

              <View style={styles.section}>
                <SectionHeading
                  accent={colors.lavenderSoft}
                  icon={Sparkles}
                  lock={getSectionLock('gestation')}
                  optional
                  title="Gestación"
                />
                <View style={styles.inlineFields}>
                  <ProfileField
                    disabled={isReadOnly || isSectionLocked('gestation')}
                    error={getError('gestationalAgeWeeks')}
                    keyboardType="number-pad"
                    label="Semanas"
                    maxLength={2}
                    onChangeText={setGestationalWeeks}
                    placeholder="40"
                    value={gestationalWeeks}
                  />
                  <ProfileField
                    disabled={isReadOnly || isSectionLocked('gestation')}
                    error={getError('gestationalAgeDays')}
                    keyboardType="number-pad"
                    label="Días"
                    maxLength={1}
                    onChangeText={setGestationalDays}
                    placeholder="0"
                    value={gestationalDays}
                  />
                </View>
                <Text style={styles.explainer}>
                  Ayuda a calcular la edad corregida si el nacimiento fue prematuro.
                </Text>
              </View>

              {lifeStage === 'born' ? (
                <View style={styles.section}>
                  <SectionHeading
                    accent={colors.butterSoft}
                    icon={MoveVertical}
                    lock={getSectionLock('birthMeasurements')}
                    optional
                    title="Medidas al nacer"
                  />
                  <ProfileField
                    disabled={isReadOnly || isSectionLocked('birthMeasurements')}
                    error={getError('birthMeasurement')}
                    keyboardType="decimal-pad"
                    label="Peso"
                    onChangeText={setWeightKilograms}
                    placeholder="Ej. 3,250"
                    trailing={<Text style={styles.unit}>kg</Text>}
                    value={weightKilograms}
                  />
                  <View style={styles.inlineFields}>
                    <ProfileField
                      disabled={isReadOnly || isSectionLocked('birthMeasurements')}
                      keyboardType="decimal-pad"
                      label="Longitud"
                      onChangeText={setLengthCentimeters}
                      placeholder="50"
                      trailing={<Text style={styles.unit}>cm</Text>}
                      value={lengthCentimeters}
                    />
                    <ProfileField
                      disabled={isReadOnly || isSectionLocked('birthMeasurements')}
                      keyboardType="decimal-pad"
                      label="Perímetro cefálico"
                      onChangeText={setHeadCircumference}
                      placeholder="35"
                      trailing={<Text style={styles.unit}>cm</Text>}
                      value={headCircumference}
                    />
                  </View>
                </View>
              ) : null}

              <View style={styles.section}>
                <SectionHeading
                  accent={colors.peach}
                  icon={Plus}
                  lock={getSectionLock('health')}
                  optional
                  title="Información de salud"
                />
                <SelectField
                  disabled={isReadOnly || isSectionLocked('health')}
                  eyebrow="INFORMACIÓN DE SALUD"
                  hint="No lo deduzcas. Déjalo vacío si no aparece en documentación clínica."
                  label="Grupo sanguíneo y Rh"
                  onChange={setBloodType}
                  options={bloodTypeOptions}
                  placeholder="Seleccionar si consta"
                  title="Grupo sanguíneo y Rh"
                  value={bloodType}
                />
                <ProfileField
                  disabled={isReadOnly || isSectionLocked('health')}
                  label="Observaciones"
                  multiline
                  numberOfLines={4}
                  onChangeText={setNotes}
                  placeholder="Información que ayude a la familia a cuidar mejor"
                  style={styles.notesInput}
                  textAlignVertical="top"
                  value={notes}
                />
              </View>

              <View style={styles.privacyNotice}>
                <View style={styles.privacyIcon}>
                  <HeartHandshake color={colors.primary} size={20} />
                </View>
                <View style={styles.privacyCopy}>
                  <Text style={styles.privacyTitle}>Privado para tu familia</Text>
                  <Text style={styles.privacyText}>
                    Cada persona necesitará una invitación y tendrá permisos propios.
                  </Text>
                </View>
              </View>

              <Pressable
                accessibilityRole="button"
                disabled={isSaving || isReadOnly || (!hasUnsavedChanges && Boolean(storedBabyId))}
                onPress={() => void handleSave()}
                style={({ pressed }) => [
                  styles.primaryButton,
                  pressed && styles.primaryButtonPressed,
                  (isSaving || isReadOnly || (!hasUnsavedChanges && Boolean(storedBabyId))) &&
                    styles.primaryButtonDisabled,
                ]}
              >
                <Text style={styles.primaryButtonText}>
                  {isSaving
                    ? 'Guardando…'
                    : isReadOnly
                      ? 'Sin permisos para editar'
                      : !hasUnsavedChanges && storedBabyId
                        ? 'Perfil al día'
                        : storedBabyId
                          ? 'Guardar cambios'
                          : 'Guardar perfil'}
                </Text>
              </Pressable>
              {hasReviewed || saveError || isSaved ? (
                <View
                  accessibilityLiveRegion="polite"
                  style={[
                    styles.reviewNotice,
                    (isSaved || isValid) && !saveError
                      ? styles.reviewNoticeSuccess
                      : styles.reviewNoticeError,
                  ]}
                >
                  <View
                    style={[
                      styles.reviewMark,
                      (isSaved || isValid) &&
                        !saveError &&
                        styles.reviewMarkSuccess,
                    ]}
                  >
                    <Text
                      style={[
                        styles.reviewMarkText,
                        (isSaved || isValid) &&
                          !saveError &&
                          styles.reviewMarkTextSuccess,
                      ]}
                    >
                      {(isSaved || isValid) && !saveError
                        ? '✓'
                        : validationErrors.length || '!'}
                    </Text>
                  </View>
                  <View style={styles.reviewCopy}>
                    <Text style={styles.reviewTitle}>
                      {saveError
                        ? 'No pudimos guardar el perfil'
                        : isSaved
                          ? 'Perfil guardado'
                          : isValid
                            ? 'Datos listos para guardar'
                            : 'Hay datos que necesitan revisión'}
                    </Text>
                    <Text style={styles.reviewText}>
                      {saveError
                        ? 'Tus cambios siguen en pantalla. Revisa la conexión y vuelve a intentarlo.'
                        : isSaved
                          ? 'La información está protegida y disponible cuando vuelvas a entrar.'
                          : isValid
                            ? 'Pulsa guardar para conservar los cambios de forma segura.'
                            : 'Los campos marcados indican exactamente qué debes corregir.'}
                    </Text>
                  </View>
                </View>
              ) : null}
            </View>
          ) : null}
          {storedBabyId && onUnfollow ? (
            <View style={styles.accessSection}>
              <Text style={styles.accessTitle}>Seguimiento en esta familia</Text>
              <Text style={styles.accessText}>
                Puedes ocultar este perfil sólo para ti. 
                {canManageBabies && (
                  <Text>
                    Como administrador/a de la
                    familia, también puedes retirarlo para todos sin borrar su
                    historial.
                  </Text>
                )}
              </Text>
              <Pressable
                accessibilityRole="link"
                disabled={isChangingAccess}
                onPress={() => {
                  setAccessError(false);
                  setPendingAccessAction('unfollow');
                }}
              >
                <Text style={styles.accessLink}>Dejar de seguir a {name}</Text>
              </Pressable>
              {canManageBabies && onArchive ? (
                <Pressable
                  accessibilityRole="link"
                  disabled={isChangingAccess}
                  onPress={() => {
                    setAccessError(false);
                    setPendingAccessAction('archive');
                  }}
                >
                  <Text style={[styles.accessLink, styles.destructiveLink]}>
                    Quitar a {name} de esta familia
                  </Text>
                </Pressable>
              ) : null}
              {pendingAccessAction ? (
                <View style={styles.confirmationCard}>
                  <Text style={styles.confirmationTitle}>
                    {pendingAccessAction === 'archive'
                      ? `¿Quitar a ${name} de la familia?`
                      : `¿Dejar de seguir a ${name}?`}
                  </Text>
                  <Text style={styles.confirmationText}>
                    {pendingAccessAction === 'archive'
                      ? `${name} dejará de estar disponible para todos. Su perfil y su historial se conservarán para poder restaurarlos.`
                      : `Sólo dejarás de verlo tú. El resto de la familia continuará con su seguimiento.`}
                  </Text>
                  <View style={styles.confirmationActions}>
                    <Pressable
                      accessibilityRole="button"
                      disabled={isChangingAccess}
                      onPress={() => setPendingAccessAction(undefined)}
                      style={styles.confirmationCancel}
                    >
                      <Text style={styles.confirmationCancelText}>Cancelar</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      disabled={isChangingAccess}
                      onPress={() => void handleAccessAction()}
                      style={styles.confirmationAccept}
                    >
                      <Text style={styles.confirmationAcceptText}>
                        {isChangingAccess
                          ? 'Actualizando…'
                          : pendingAccessAction === 'archive'
                            ? 'Quitar de la familia'
                            : 'Dejar de seguir'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}
              {accessError ? (
                <Text accessibilityLiveRegion="polite" style={styles.accessError}>
                  No pudimos actualizar el seguimiento. Inténtalo de nuevo.
                </Text>
              ) : null}
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
      <Modal
        animationType="fade"
        onRequestClose={() => setIsPhotoViewerOpen(false)}
        transparent
        visible={isPhotoViewerOpen && Boolean(photoUrl)}
      >
        <View style={styles.photoViewerRoot}>
          <Pressable
            accessibilityLabel="Cerrar foto ampliada"
            accessibilityRole="button"
            onPress={() => setIsPhotoViewerOpen(false)}
            style={styles.photoViewerBackdrop}
          />
          <SafeAreaView pointerEvents="box-none" style={styles.photoViewerSafeArea}>
            <View style={styles.photoViewerHeader}>
              <View>
                <Text style={styles.photoViewerEyebrow}>FOTO PRIVADA</Text>
                <Text style={styles.photoViewerTitle}>{name || 'Bebé'}</Text>
              </View>
              <Pressable
                accessibilityLabel="Cerrar"
                accessibilityRole="button"
                onPress={() => setIsPhotoViewerOpen(false)}
                style={({ pressed }) => [
                  styles.photoViewerClose,
                  pressed && styles.photoViewerClosePressed,
                ]}
              >
                <X color={colors.white} size={25} />
              </Pressable>
            </View>
            {photoUrl ? (
              <Image
                accessibilityLabel={`Foto ampliada de ${name || 'bebé'}`}
                contentFit="contain"
                source={{ uri: photoUrl }}
                style={styles.photoViewerImage}
                transition={180}
              />
            ) : null}
            <Text style={styles.photoViewerPrivacy}>
              Solo las personas autorizadas de la familia pueden verla.
            </Text>
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = createThemedStyleSheet((colors) => ({
  flex: { flex: 1 },
  safeArea: { backgroundColor: colors.background, flex: 1 },
  content: {
    alignSelf: 'center',
    gap: spacing.lg,
    maxWidth: 920,
    paddingBottom: appScreenContentBottomPadding,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    width: '100%',
  },
  profileOverview: { gap: spacing.md },
  profileOverviewWide: { alignItems: 'flex-start', flexDirection: 'row' },
  profileColumn: { flex: 1, gap: spacing.md, minWidth: 0 },
  profileHeading: { gap: spacing.xs },
  profileTitle: { color: colors.text, fontSize: 26, fontWeight: '900' },
  profileStage: { color: colors.primaryPressed, fontSize: 13, fontWeight: '800' },
  profileDetails: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.lg,
  },
  profileDetailsHeading: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'space-between' },
  profileFacts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  profileFact: { backgroundColor: colors.surfaceMuted, borderRadius: radius.md, flexBasis: 140, flexGrow: 1, gap: spacing.xs, padding: spacing.sm },
  profileFields: { gap: spacing.lg },
  resources: { gap: spacing.sm },
  resourcesWide: { flex: 1, minWidth: 0 },
  resourceTitle: { color: colors.text, fontSize: 18, fontWeight: '900' },
  documentsTone: { backgroundColor: colors.aquaSoft },
  contactsTone: { backgroundColor: colors.butterSoft },
  expensesTone: { backgroundColor: colors.peach },
  medicationTone: { backgroundColor: colors.lavenderSoft },
  photoCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.lg,
  },
  photoMain: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  photoPlaceholder: {
    alignItems: 'center',
    backgroundColor: colors.peach,
    borderRadius: radius.pill,
    height: 56,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 56,
  },
  photoImage: { height: '100%', width: '100%' },
  photoCopy: { flex: 1, minWidth: 0 },
  photoTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  photoHint: { color: colors.textMuted, fontSize: 12, lineHeight: 17, marginTop: 2 },
  privateBadge: {
    backgroundColor: colors.aquaSoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  privateBadgeText: { color: colors.primaryPressed, fontSize: 10, fontWeight: '900' },
  photoActions: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  photoAction: {
    alignItems: 'center',
    backgroundColor: colors.aquaSoft,
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: spacing.xs,
    minHeight: 48,
    paddingHorizontal: spacing.md,
  },
  photoActionPressed: { opacity: 0.7 },
  photoActionDisabled: { opacity: 0.5 },
  photoActionText: { color: colors.primaryPressed, fontSize: 12, fontWeight: '900' },
  photoRemoveAction: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
    minHeight: 36,
    paddingHorizontal: spacing.xs,
  },
  photoRemoveText: { color: colors.error, fontSize: 12, fontWeight: '800' },
  photoSaveFirst: { color: colors.textMuted, fontSize: 11, marginTop: spacing.sm },
  photoConfirmation: {
    backgroundColor: colors.peach,
    borderRadius: radius.md,
    gap: spacing.sm,
    padding: spacing.lg,
  },
  photoError: { color: colors.error, fontSize: 12, lineHeight: 17 },
  documentsCard: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 56,
    padding: spacing.sm,
  },
  documentsIcon: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  photoViewerRoot: {
    backgroundColor: 'rgba(12, 18, 40, 0.96)',
    flex: 1,
  },
  photoViewerBackdrop: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  photoViewerSafeArea: {
    flex: 1,
    gap: spacing.lg,
    padding: spacing.lg,
  },
  photoViewerHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  photoViewerEyebrow: {
    color: colors.aqua,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.8,
  },
  photoViewerTitle: {
    color: colors.white,
    fontSize: 22,
    fontWeight: '900',
    marginTop: spacing.xs,
  },
  photoViewerClose: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: radius.pill,
    height: 46,
    justifyContent: 'center',
    width: 46,
  },
  photoViewerClosePressed: { backgroundColor: 'rgba(255, 255, 255, 0.24)' },
  photoViewerImage: { flex: 1, width: '100%' },
  photoViewerPrivacy: {
    color: colors.white,
    fontSize: 12,
    opacity: 0.76,
    paddingBottom: spacing.sm,
    textAlign: 'center',
  },
  section: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: spacing.lg,
    padding: spacing.xl,
  },
  momentSection: { backgroundColor: colors.butterSoft },
  fieldsProtectionLegend: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  fieldsProtectionLegendText: {
    color: colors.textMuted,
    flex: 1,
    fontSize: 11,
    lineHeight: 16,
  },
  sectionHeadingActions: {
    alignItems: 'center',
    flexDirection: 'row',
    flexShrink: 0,
    gap: spacing.sm,
  },
  sectionLockButton: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    justifyContent: 'center',
    minHeight: 44,
    minWidth: 44,
  },
  sectionLockButtonUnlocked: { backgroundColor: colors.peach },
  sectionLockButtonPressed: { opacity: 0.68, transform: [{ scale: 0.96 }] },
  sectionHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sectionTitleRow: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: spacing.md,
    minWidth: 0,
  },
  sectionIcon: {
    alignItems: 'center',
    borderRadius: radius.md,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  sectionTitle: { color: colors.text, flexShrink: 1, fontSize: 18, fontWeight: '800' },
  optional: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  fieldGroup: { gap: spacing.sm },
  fieldLabel: { color: colors.text, fontSize: 14, fontWeight: '700' },
  fieldHint: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  inlineFields: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  unit: { color: colors.textMuted, fontSize: 14, fontWeight: '700' },
  explainer: {
    backgroundColor: colors.lavenderSoft,
    borderRadius: radius.md,
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
    padding: spacing.md,
  },
  notesInput: { minHeight: 92 },
  privacyNotice: {
    alignItems: 'center',
    backgroundColor: colors.lavenderSoft,
    borderRadius: radius.lg,
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.lg,
  },
  privacyIcon: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  privacyCopy: { flex: 1, gap: spacing.xs },
  privacyTitle: { color: colors.text, fontSize: 14, fontWeight: '800' },
  privacyText: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: colors.coral,
    borderRadius: radius.md,
    justifyContent: 'center',
    minHeight: 58,
    paddingHorizontal: spacing.xl,
  },
  primaryButtonPressed: { backgroundColor: colors.coralPressed },
  primaryButtonDisabled: { opacity: 0.6 },
  primaryButtonText: { color: colors.onAccent, fontSize: 16, fontWeight: '900' },
  retryButton: { marginTop: spacing.md, minWidth: 220 },
  stateScreen: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
  },
  stateTitle: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '900',
    marginTop: spacing.lg,
    textAlign: 'center',
  },
  stateText: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 21,
    marginTop: spacing.sm,
    maxWidth: 360,
    textAlign: 'center',
  },
  reviewNotice: {
    alignItems: 'center',
    backgroundColor: colors.peach,
    borderRadius: radius.lg,
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.lg,
  },
  reviewNoticeSuccess: { backgroundColor: colors.aquaSoft },
  reviewNoticeError: { borderColor: colors.error, borderWidth: 1 },
  reviewMark: {
    alignItems: 'center',
    backgroundColor: colors.error,
    borderRadius: radius.pill,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  reviewMarkSuccess: { backgroundColor: colors.primary },
  reviewMarkText: { color: colors.onAccent, fontSize: 14, fontWeight: '900' },
  reviewMarkTextSuccess: { fontSize: 18 },
  reviewCopy: { flex: 1 },
  reviewTitle: { color: colors.text, fontSize: 14, fontWeight: '800' },
  reviewText: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
    marginTop: spacing.xs,
  },
  accessSection: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.xl,
  },
  accessTitle: { color: colors.text, fontSize: 16, fontWeight: '900' },
  accessText: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  accessLink: {
    color: colors.primaryPressed,
    fontSize: 14,
    fontWeight: '800',
    paddingVertical: spacing.xs,
  },
  destructiveLink: { color: colors.error },
  confirmationCard: {
    backgroundColor: colors.peach,
    borderRadius: radius.md,
    gap: spacing.sm,
    padding: spacing.lg,
  },
  confirmationTitle: { color: colors.text, fontSize: 15, fontWeight: '900' },
  confirmationText: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  confirmationActions: { flexDirection: 'row', gap: spacing.sm },
  confirmationCancel: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    flex: 1,
    justifyContent: 'center',
    minHeight: 44,
  },
  confirmationCancelText: { color: colors.textMuted, fontWeight: '800' },
  confirmationAccept: {
    alignItems: 'center',
    backgroundColor: colors.coral,
    borderRadius: radius.md,
    flex: 1,
    justifyContent: 'center',
    minHeight: 44,
  },
  confirmationAcceptText: { color: colors.onAccent, fontWeight: '900' },
  accessError: { color: colors.error, fontSize: 12 },
}));
