import { NidunaStories } from './niduna-stories';
import { Image } from 'expo-image';
import { useEventListener } from 'expo';
import { type VideoPlayer, useVideoPlayer, VideoView } from 'expo-video';
import { Camera, Pause, Play, Plus, RefreshCw, ShieldCheck, Trash2, Volume2, VolumeX, X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  FamilyStoryError,
  type FamilyStoryRepository,
  type PreparedStoryMedia,
} from '@/features/family-stories/application/family-story-repository';
import {
  applyFamilyStoryReaction,
  familyStoryReactionOptions,
  formatStoryElapsedTime,
  groupFamilyStories,
  type FamilyStoryReaction,
  type FamilyStoryGroup,
} from '@/features/family-stories/domain/family-story';
import { pickAndPrepareStoryMedia } from '@/features/family-stories/infrastructure/story-image-picker';
import { StoryReactionBurst } from '@/features/family-stories/presentation/story-reaction-burst';
import { colors, createThemedStyleSheet, radius, spacing } from '@/shared/presentation/theme';
import { resolveMemberAvatar } from '@/features/avatars/domain/avatar';
import { AnimalAvatar } from '@/features/avatars/presentation/animal-avatar';

const storyDurationMilliseconds = 5_000;

function setVideoMuted(player: VideoPlayer, muted: boolean): void {
  player.muted = muted;
}

interface FamilyStoriesStripProps {
  babyId: string;
  babyName: string;
  familyName: string;
  canPublish: boolean;
  repository: FamilyStoryRepository;
  userId: string;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof FamilyStoryError) {
    if (error.reason === 'invalid_media') {
      return 'Elige una foto válida o un vídeo de hasta 15 segundos y 50 MB.';
    }

    if (error.reason === 'not_allowed') {
      return 'Necesitamos permiso para acceder a tus fotos.';
    }

    if (error.reason === 'upload_failed') {
      return 'No pudimos subir el archivo. Revisa la conexión y toca reintentar.';
    }
  }

  return 'No pudimos publicar la historia. Comprueba la conexión e inténtalo de nuevo.';
}

function StoryVideo({
  durationMs,
  isPaused,
  onEnd,
  onProgress,
  url,
}: {
  durationMs: number;
  isPaused: boolean;
  onEnd: () => void;
  onProgress: (progress: number) => void;
  url: string;
}) {
  const [isMuted, setIsMuted] = useState(true);
  const player = useVideoPlayer({ uri: url, useCaching: true }, (videoPlayer) => {
    videoPlayer.loop = false;
    videoPlayer.muted = true;
    videoPlayer.timeUpdateEventInterval = 0.1;
  });

  useEffect(() => {
    if (isPaused) {
      player.pause();
    } else {
      player.play();
    }
  }, [isPaused, player]);

  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    onProgress(Math.min(1, currentTime * 1000 / durationMs));
  });
  useEventListener(player, 'playToEnd', onEnd);

  return (
    <View style={styles.viewerImage}>
      <VideoView
        contentFit="contain"
        nativeControls={false}
        player={player}
        style={styles.viewerImage}
        surfaceType="textureView"
      />
      <Pressable
        accessibilityLabel={isMuted ? 'Activar sonido' : 'Silenciar vídeo'}
        accessibilityRole="button"
        onPress={() => {
          const nextMuted = !isMuted;
          setVideoMuted(player, nextMuted);
          setIsMuted(nextMuted);
        }}
        style={styles.videoSoundButton}
      >
        {isMuted ? (
          <VolumeX color={colors.white} size={20} />
        ) : (
          <Volume2 color={colors.white} size={20} />
        )}
      </Pressable>
    </View>
  );
}

function StoryViewer({
  group,
  onClose,
  onReact,
  onRetire,
  onViewed,
  userId,
}: {
  group: FamilyStoryGroup;
  onClose: () => void;
  onReact: (storyId: string, reaction?: FamilyStoryReaction) => Promise<void>;
  onRetire: (storyId: string) => Promise<void>;
  onViewed: (storyId: string) => Promise<void>;
  userId: string;
}) {
  const [storyIndex, setStoryIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [isConfirmingRetire, setIsConfirmingRetire] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isReacting, setIsReacting] = useState(false);
  const [isRetiring, setIsRetiring] = useState(false);
  const [reactionError, setReactionError] = useState<string>();
  const progressRef = useRef(0);
  const insets = useSafeAreaInsets();
  const story = group.stories[storyIndex];
  const isOwnStory = story.author.id === userId;

  useEffect(() => {
    if (!story.isViewed) {
      void onViewed(story.id);
    }
  }, [onViewed, story.id, story.isViewed]);

  useEffect(() => {
    if (story.mediaType === 'video') {
      return;
    }

    if (isConfirmingRetire || isPaused || isReacting) {
      return;
    }

    const startedAt = Date.now() - progressRef.current * storyDurationMilliseconds;
    const timer = setInterval(() => {
      const nextProgress = Math.min(
        1,
        (Date.now() - startedAt) / storyDurationMilliseconds,
      );
      progressRef.current = nextProgress;
      setProgress(nextProgress);

      if (nextProgress >= 1) {
        clearInterval(timer);
        if (storyIndex < group.stories.length - 1) {
          progressRef.current = 0;
          setProgress(0);
          setStoryIndex((current) => current + 1);
        } else {
          onClose();
        }
      }
    }, 100);

    return () => clearInterval(timer);
  }, [group.stories.length, isConfirmingRetire, isPaused, isReacting, onClose, story.mediaType, storyIndex]);

  function goBack() {
    if (storyIndex > 0) {
      progressRef.current = 0;
      setProgress(0);
      setIsPaused(false);
      setStoryIndex((current) => current - 1);
    }
  }

  function goForward() {
    if (storyIndex < group.stories.length - 1) {
      progressRef.current = 0;
      setProgress(0);
      setIsPaused(false);
      setStoryIndex((current) => current + 1);
    } else {
      onClose();
    }
  }

  async function retireStory() {
    setIsRetiring(true);

    try {
      await onRetire(story.id);
      setIsConfirmingRetire(false);
    } catch {
      return;
    } finally {
      setIsRetiring(false);
    }
  }

  async function react(reaction: FamilyStoryReaction) {
    const nextReaction = story.viewerReaction === reaction ? undefined : reaction;
    setIsReacting(true);
    setReactionError(undefined);

    try {
      await onReact(story.id, nextReaction);
      progressRef.current = 0;
      setProgress(0);
    } catch {
      setReactionError('No pudimos guardar tu reacción.');
    } finally {
      setIsReacting(false);
    }
  }

  return (
    <Modal animationType="fade" onRequestClose={onClose} statusBarTranslucent transparent visible>
      <View style={styles.viewer}>
        {story.mediaType === 'video' && story.durationMs ? (
          <StoryVideo
            durationMs={story.durationMs}
            isPaused={isPaused || isConfirmingRetire || isReacting}
            key={story.id}
            onEnd={goForward}
            onProgress={(nextProgress) => {
              progressRef.current = nextProgress;
              setProgress(nextProgress);
            }}
            url={story.mediaUrl}
          />
        ) : (
          <Image cachePolicy="memory" contentFit="contain" source={story.mediaUrl} style={styles.viewerImage} />
        )}
        <View style={[styles.progressRow, { top: insets.top + spacing.sm }]}>
          {group.stories.map((candidate, index) => (
            <View key={candidate.id} style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${index < storyIndex ? 100 : index === storyIndex ? progress * 100 : 0}%`,
                  },
                ]}
              />
            </View>
          ))}
        </View>
        <View style={[styles.viewerHeader, { top: insets.top + spacing.xl }]}>
          <View style={styles.viewerAuthorBadge}>
            <AnimalAvatar accessibilityLabel={`Avatar de ${group.author.displayName}`} photoUrl={group.author.avatarUrl} size={38} variant={resolveMemberAvatar(group.author.avatarKey, group.author.relationship)} />
          </View>
          <View style={styles.viewerAuthorCopy}>
            <Text style={styles.viewerAuthorName}>{group.author.displayName}</Text>
            <Text style={styles.viewerTime}>{formatStoryElapsedTime(story.createdAt)}</Text>
          </View>
          {isOwnStory ? (
            <Pressable
              accessibilityLabel="Retirar historia"
              onPress={() => setIsConfirmingRetire(true)}
              style={styles.viewerIconButton}
            >
              <Trash2 color={colors.white} size={20} />
            </Pressable>
          ) : null}
          <Pressable
            accessibilityLabel={isPaused ? 'Reanudar historia' : 'Pausar historia'}
            accessibilityRole="button"
            onPress={() => setIsPaused((current) => !current)}
            style={styles.viewerIconButton}
          >
            {isPaused ? (
              <Play color={colors.white} fill={colors.white} size={20} />
            ) : (
              <Pause color={colors.white} fill={colors.white} size={20} />
            )}
          </Pressable>
          <Pressable accessibilityLabel="Cerrar historias" onPress={onClose} style={styles.viewerIconButton}>
            <X color={colors.white} size={24} />
          </Pressable>
        </View>
        <View
          pointerEvents="box-none"
          style={[
            styles.viewerNavigation,
            { bottom: insets.bottom + 132, top: insets.top + 84 },
          ]}
        >
          <Pressable accessibilityLabel="Historia anterior" onPress={goBack} style={styles.viewerHalf} />
          <Pressable accessibilityLabel="Historia siguiente" onPress={goForward} style={styles.viewerHalf} />
        </View>
        {isOwnStory ? (
          <StoryReactionBurst reactions={story.reactions} storyId={story.id} />
        ) : null}
        <View style={[styles.reactionArea, { bottom: insets.bottom + 62 }]}>
          <View style={styles.reactionRow}>
            {familyStoryReactionOptions.map((option) => {
              const count = story.reactions.find(
                ({ reaction }) => reaction === option.value,
              )?.count ?? 0;

              if (isOwnStory && count === 0) {
                return null;
              }

              return (
                <Pressable
                  accessibilityLabel={isOwnStory
                    ? `${option.label}: ${count}`
                    : `${option.label}${count > 0 ? `: ${count}` : ''}`}
                  accessibilityRole="button"
                  disabled={isOwnStory || isReacting}
                  key={option.value}
                  onPress={() => void react(option.value)}
                  style={[
                    styles.reactionButton,
                    story.viewerReaction === option.value && styles.selectedReactionButton,
                  ]}
                >
                  <Text style={styles.reactionEmoji}>{option.emoji}</Text>
                  {count > 0 ? (
                    <Text
                      style={[
                        styles.reactionCount,
                        story.viewerReaction === option.value && styles.selectedReactionCount,
                      ]}
                    >
                      {count}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
          {isOwnStory && story.reactions.length === 0 ? (
            <Text style={styles.reactionHint}>Tu familia aún no ha reaccionado</Text>
          ) : null}
          {reactionError ? <Text style={styles.reactionError}>{reactionError}</Text> : null}
        </View>
        <View style={[styles.screenshotNotice, { bottom: insets.bottom + spacing.lg }]}>
          <ShieldCheck color={colors.white} size={15} />
          <Text style={styles.screenshotNoticeText}>Solo tu familia puede verla, pero no podemos impedir capturas de pantalla.</Text>
        </View>
        {isConfirmingRetire ? (
          <View accessibilityViewIsModal style={styles.confirmationOverlay}>
            <View style={styles.confirmationCard}>
              <View style={styles.confirmationIcon}>
                <Trash2 color={colors.error} size={23} />
              </View>
              <Text style={styles.confirmationTitle}>¿Retirar esta historia?</Text>
              <Text style={styles.confirmationCopy}>
                La foto dejará de estar visible inmediatamente para toda la familia.
              </Text>
              <View style={styles.confirmationActions}>
                <Pressable
                  disabled={isRetiring}
                  onPress={() => setIsConfirmingRetire(false)}
                  style={[styles.confirmationButton, styles.confirmationCancelButton]}
                >
                  <Text style={styles.confirmationCancelText}>Cancelar</Text>
                </Pressable>
                <Pressable
                  disabled={isRetiring}
                  onPress={() => void retireStory()}
                  style={[styles.confirmationButton, styles.confirmationRetireButton]}
                >
                  {isRetiring ? (
                    <ActivityIndicator color={colors.onAccent} />
                  ) : (
                    <Text style={styles.confirmationRetireText}>Retirar</Text>
                  )}
                </Pressable>
              </View>
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

export function FamilyStoriesStrip({
  babyId,
  babyName,
  familyName,
  canPublish,
  repository,
  userId,
}: FamilyStoriesStripProps) {
  const [stories, setStories] = useState<Awaited<ReturnType<FamilyStoryRepository['load']>>>([]);
  const [selectedAuthorId, setSelectedAuthorId] = useState<string>();
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [pendingMedia, setPendingMedia] = useState<PreparedStoryMedia>();
  const [error, setError] = useState<string>();
  const loadPromiseRef = useRef<Promise<void> | undefined>(undefined);
  const viewedStoryIdsRef = useRef(new Set<string>());
  const groups = useMemo(() => groupFamilyStories(stories), [stories]);
  const selectedGroup = groups.find((group) => group.author.id === selectedAuthorId);

  const loadStories = useCallback(() => {
    if (loadPromiseRef.current) {
      return loadPromiseRef.current;
    }

    const request = repository.load(babyId, userId)
      .then((loaded) => {
        loaded.forEach((story) => {
          if (story.isViewed) {
            viewedStoryIdsRef.current.add(story.id);
          }
        });
        setStories(loaded);
        setError(undefined);
      })
      .catch(() => {
        setError('No pudimos cargar las historias familiares.');
      })
      .finally(() => {
        loadPromiseRef.current = undefined;
        setIsLoading(false);
      });

    loadPromiseRef.current = request;
    return request;
  }, [babyId, repository, userId]);

  useEffect(() => {
    const initialLoadTimer = setTimeout(() => void loadStories(), 0);
    let realtimeTimer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = repository.subscribe(babyId, () => {
      clearTimeout(realtimeTimer);
      realtimeTimer = setTimeout(() => void loadStories(), 150);
    });
    const signedUrlRefreshTimer = setInterval(() => void loadStories(), 4 * 60_000);

    return () => {
      clearInterval(signedUrlRefreshTimer);
      clearTimeout(realtimeTimer);
      clearTimeout(initialLoadTimer);
      unsubscribe();
    };
  }, [babyId, loadStories, repository]);

  useEffect(() => {
    const nextExpiry = stories.reduce(
      (nearest, story) => Math.min(nearest, Date.parse(story.expiresAt)),
      Number.POSITIVE_INFINITY,
    );

    if (!Number.isFinite(nextExpiry)) {
      return;
    }

    const timer = setTimeout(() => {
      const now = Date.now();
      setStories((current) =>
        current.filter((story) => Date.parse(story.expiresAt) > now),
      );
      setSelectedAuthorId(undefined);
    }, Math.max(0, nextExpiry - Date.now()) + 25);

    return () => clearTimeout(timer);
  }, [stories]);

  async function uploadStory(media: PreparedStoryMedia) {
    setIsUploading(true);

    try {
      await repository.create(babyId, media);
      setPendingMedia(undefined);
      await loadStories();
    } catch (caughtError) {
      setPendingMedia(media);
      setError(getErrorMessage(caughtError));
    } finally {
      setIsUploading(false);
    }
  }

  async function publishStory() {
    setError(undefined);

    try {
      const media = await pickAndPrepareStoryMedia();
      if (!media) {
        return;
      }

      await uploadStory(media);
    } catch (caughtError) {
      setError(getErrorMessage(caughtError));
    }
  }

  const markViewed = useCallback(async (storyId: string) => {
    if (viewedStoryIdsRef.current.has(storyId)) {
      return;
    }

    viewedStoryIdsRef.current.add(storyId);

    try {
      await repository.markViewed(storyId);
      setStories((current) =>
        current.map((story) => story.id === storyId ? { ...story, isViewed: true } : story),
      );
    } catch {
      viewedStoryIdsRef.current.delete(storyId);
      setError('No pudimos guardar que ya viste esta historia.');
    }
  }, [repository]);

  const closeViewer = useCallback(() => setSelectedAuthorId(undefined), []);

  async function setReaction(storyId: string, reaction?: FamilyStoryReaction) {
    await repository.setReaction(storyId, reaction);
    setStories((current) => current.map((story) =>
      story.id === storyId ? applyFamilyStoryReaction(story, reaction) : story,
    ));
  }

  async function retire(storyId: string) {
    try {
      await repository.retire(storyId);
      setSelectedAuthorId(undefined);
      await loadStories();
    } catch (caughtError) {
      setError('No pudimos retirar la historia.');
      throw caughtError;
    }
  }

  return (
    <View style={styles.container}>
      <View>
        <Text style={styles.eyebrow}>Momentos de hoy</Text>
        <Text style={styles.title}>Historias de la familia</Text>
      </View>
      <ScrollView contentContainerStyle={styles.bubbles} horizontal showsHorizontalScrollIndicator={false}>
        {canPublish ? (
          <Pressable disabled={isUploading} onPress={() => void publishStory()} style={styles.bubbleAction}>
            <View style={[styles.avatar, styles.addAvatar]}>
              {isUploading ? <ActivityIndicator color={colors.primaryPressed} /> : <Camera color={colors.primaryPressed} size={22} />}
              {!isUploading ? <View style={styles.plusBadge}><Plus color={colors.onAccent} size={12} /></View> : null}
            </View>
            <Text numberOfLines={1} style={styles.bubbleLabel}>{isUploading ? 'Publicando…' : 'Tu historia'}</Text>
          </Pressable>
        ) : null}
        <NidunaStories babyId={babyId} babyName={babyName} familyName={familyName} />
        {isLoading && !groups.length ? (
          <View accessible accessibilityLabel="Cargando historias" accessibilityRole="progressbar"
            accessibilityState={{ busy: true }} style={styles.loadingRow}>
            {[0, 1, 2].map((index) => (
              <View key={index} style={styles.bubbleAction}>
                <View style={styles.loadingAvatar} />
                <View style={styles.loadingName} />
              </View>
            ))}
          </View>
        ) : null}
        {groups.map((group) => (
          <Pressable key={group.author.id} onPress={() => setSelectedAuthorId(group.author.id)} style={styles.bubbleAction}>
            <View style={[styles.storyRing, group.hasUnseenStories ? styles.unseenRing : styles.seenRing]}>
              <View style={styles.avatar}>
                <AnimalAvatar accessibilityLabel={`Avatar de ${group.author.displayName}`} photoUrl={group.author.avatarUrl} size={50} variant={resolveMemberAvatar(group.author.avatarKey, group.author.relationship)} />
              </View>
            </View>
            <Text numberOfLines={1} style={styles.bubbleLabel}>{group.author.id === userId ? 'Tú' : group.author.displayName}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {!isLoading && !groups.length && !canPublish && !error ? (
        <Text style={styles.bubbleLabel}>Hoy todavía no hay historias familiares.</Text>
      ) : null}
      {error ? (
        <View style={styles.errorRow}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable
            accessibilityLabel="Reintentar"
            accessibilityRole="button"
            style={styles.retry}
            disabled={isUploading}
            onPress={() => pendingMedia ? void uploadStory(pendingMedia) : void loadStories()}
          >
            <RefreshCw color={colors.error} size={17} />
          </Pressable>
        </View>
      ) : null}
      {selectedGroup ? (
        <StoryViewer
          group={selectedGroup}
          onClose={closeViewer}
          onReact={setReaction}
          onRetire={retire}
          onViewed={markViewed}
          userId={userId}
        />
      ) : null}
    </View>
  );
}

const styles = createThemedStyleSheet((colors) => ({
  container: { backgroundColor: colors.surface, borderRadius: radius.lg, gap: spacing.md, padding: spacing.lg },
  loadingRow: { flexDirection: 'row', gap: spacing.md },
  loadingAvatar: { backgroundColor: colors.surfaceMuted, borderRadius: radius.pill, height: 62, width: 62 },
  loadingName: { backgroundColor: colors.surfaceMuted, borderRadius: radius.pill, height: 12, width: 44 },
  retry: { alignItems: 'center', justifyContent: 'center', height: 48, width: 48 },
  eyebrow: { color: colors.primaryPressed, fontSize: 11, fontWeight: '900', letterSpacing: 1, textTransform: 'uppercase' },
  title: { color: colors.text, fontSize: 19, fontWeight: '900', marginTop: 2 },
  bubbles: { gap: spacing.md, paddingRight: spacing.md },
  bubbleAction: { alignItems: 'center', gap: spacing.xs, width: 72 },
  storyRing: { alignItems: 'center', borderRadius: radius.pill, borderWidth: 3, height: 62, justifyContent: 'center', width: 62 },
  unseenRing: { borderColor: colors.coral },
  seenRing: { borderColor: colors.border },
  avatar: { alignItems: 'center', backgroundColor: colors.lavenderSoft, borderColor: colors.surface, borderRadius: radius.pill, borderWidth: 2, height: 54, justifyContent: 'center', width: 54 },
  addAvatar: { backgroundColor: colors.aquaSoft, borderColor: colors.primary, borderStyle: 'dashed' },
  plusBadge: { alignItems: 'center', backgroundColor: colors.coral, borderRadius: radius.pill, bottom: -2, height: 20, justifyContent: 'center', position: 'absolute', right: -2, width: 20 },
  bubbleLabel: { color: colors.textMuted, fontSize: 11, fontWeight: '800', maxWidth: 72 },
  errorRow: { alignItems: 'center', backgroundColor: colors.errorSoft, borderRadius: radius.md, flexDirection: 'row', gap: spacing.sm, justifyContent: 'space-between', padding: spacing.md },
  errorText: { color: colors.error, flex: 1, fontSize: 12, fontWeight: '700' },
  viewer: { backgroundColor: '#111522', flex: 1 },
  viewerImage: { height: '100%', width: '100%' },
  progressRow: { flexDirection: 'row', gap: 4, left: spacing.md, position: 'absolute', right: spacing.md, top: spacing.sm },
  progressTrack: { backgroundColor: '#FFFFFF55', borderRadius: radius.pill, flex: 1, height: 3, overflow: 'hidden' },
  progressFill: { backgroundColor: colors.white, height: '100%' },
  viewerHeader: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm, left: spacing.md, position: 'absolute', right: spacing.md, top: spacing.xl },
  viewerAuthorBadge: { alignItems: 'center', backgroundColor: colors.lavender, borderRadius: radius.pill, height: 38, justifyContent: 'center', width: 38 },
  viewerAuthorCopy: { flex: 1 },
  viewerAuthorName: { color: colors.white, fontSize: 14, fontWeight: '900' },
  viewerTime: { color: '#FFFFFFBB', fontSize: 11, fontWeight: '700' },
  viewerIconButton: { alignItems: 'center', backgroundColor: '#00000055', borderRadius: radius.pill, height: 40, justifyContent: 'center', width: 40 },
  videoSoundButton: { alignItems: 'center', backgroundColor: '#00000088', borderRadius: radius.pill, height: 40, justifyContent: 'center', position: 'absolute', right: spacing.md, top: 92, width: 40 },
  viewerNavigation: { bottom: 132, flexDirection: 'row', left: 0, position: 'absolute', right: 0, top: 84 },
  viewerHalf: { flex: 1 },
  reactionArea: { alignItems: 'center', bottom: 62, gap: spacing.xs, left: spacing.lg, position: 'absolute', right: spacing.lg },
  reactionRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm, justifyContent: 'center' },
  reactionButton: { alignItems: 'center', backgroundColor: '#00000099', borderColor: '#FFFFFF44', borderRadius: radius.pill, borderWidth: 1, flexDirection: 'row', gap: 3, justifyContent: 'center', minHeight: 42, minWidth: 48, paddingHorizontal: spacing.sm },
  selectedReactionButton: { backgroundColor: '#FFFFFFEE', borderColor: colors.coral },
  reactionEmoji: { fontSize: 20 },
  reactionCount: { color: colors.white, fontSize: 12, fontWeight: '900' },
  selectedReactionCount: { color: colors.text },
  reactionHint: { color: '#FFFFFFBB', fontSize: 10, fontWeight: '700' },
  reactionError: { color: '#FFD5D2', fontSize: 10, fontWeight: '800' },
  screenshotNotice: { alignItems: 'center', backgroundColor: '#00000088', borderRadius: radius.pill, bottom: spacing.lg, flexDirection: 'row', gap: spacing.sm, left: spacing.lg, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, position: 'absolute', right: spacing.lg },
  screenshotNoticeText: { color: colors.white, flex: 1, fontSize: 10, lineHeight: 14 },
  confirmationOverlay: { alignItems: 'center', backgroundColor: '#070A12CC', bottom: 0, justifyContent: 'center', left: 0, padding: spacing.xl, position: 'absolute', right: 0, top: 0 },
  confirmationCard: { alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.lg, gap: spacing.md, maxWidth: 420, padding: spacing.xl, width: '100%' },
  confirmationIcon: { alignItems: 'center', backgroundColor: colors.errorSoft, borderRadius: radius.pill, height: 48, justifyContent: 'center', width: 48 },
  confirmationTitle: { color: colors.text, fontSize: 21, fontWeight: '900', textAlign: 'center' },
  confirmationCopy: { color: colors.textMuted, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  confirmationActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm, width: '100%' },
  confirmationButton: { alignItems: 'center', borderRadius: radius.md, flex: 1, justifyContent: 'center', minHeight: 48, paddingHorizontal: spacing.md },
  confirmationCancelButton: { backgroundColor: colors.background },
  confirmationRetireButton: { backgroundColor: colors.error },
  confirmationCancelText: { color: colors.text, fontSize: 14, fontWeight: '900' },
  confirmationRetireText: { color: colors.onAccent, fontSize: 14, fontWeight: '900' },
}));
