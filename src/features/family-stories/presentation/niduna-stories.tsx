import { ArrowLeft, ArrowRight, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { formatSummaryDuration } from '@/features/care-summary/domain/daily-care-summary';
import { supabaseCareSummaryRepository } from '@/features/care-summary/infrastructure/supabase-care-summary-repository';
import { NuniMascot } from '@/shared/presentation/nuni-mascot';
import { colors } from '@/shared/presentation/theme';
import { loadRecap } from '../application/load-recap';
import defaultCalendar from '../domain/default-calendar.json';
import { holidayStory, recapPeriods, type RecapPeriod } from '../domain/story-calendar';

import { activeStories, readCalendar, readStorySettings, type StoryCampaign, type StorySlide } from '../domain/story-campaign';

type Story = Pick<StoryCampaign, 'title' | 'slides'> | RecapPeriod;

const ink = '#161638';
const backgrounds = ['#89EFCE', '#FF9986', '#FFDA62', '#C1ACFF', '#91D5FF'];
const host = __DEV__ || process.env.EXPO_PUBLIC_WEB_ENV === 'development'
  ? 'https://dev.niduna.com' : 'https://app.niduna.com';
const endpoint = Platform.OS === 'web' ? '/api/stories' : host + '/api/stories';

function useStoryFeed(today: Date) {
  const [stories, setStories] = useState({
    campaigns: Array<StoryCampaign>(),
    calendar: defaultCalendar,
    settings: readStorySettings(null),
  });
  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint + '?v=2', { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (controller.signal.aborted || !data) return;
        setStories({
          campaigns: activeStories(Array.isArray(data) ? data : data.announcements, Date.now()),
          calendar: Array.isArray(data.calendar) ? readCalendar(data.calendar) : defaultCalendar,
          settings: readStorySettings(data.settings),
        });
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [today]);
  return stories;
}

type Profile = { babyId: string; babyName: string; familyName: string };
type Totals = NonNullable<Awaited<ReturnType<typeof loadRecap>>>;

function recapSlides(period: RecapPeriod, name: string, totals: Totals): StorySlide[] {
  const slides: StorySlide[] = [];
  const title = period.label.charAt(0).toUpperCase() + period.label.slice(1);
  const { feedings, diapers, sleepMinutes, notes } = totals;
  if (feedings) slides.push({
    headline: feedings.toLocaleString('es-ES'),
    caption: feedings === 1 ? 'toma registrada. Cada comienzo cuenta.' : 'tomas registradas. El restaurante favorito de casa abrió hasta de madrugada.',
  });
  if (diapers) slides.push({
    headline: diapers.toLocaleString('es-ES'),
    caption: diapers === 1 ? 'pañal registrado. ¡El primero de muchos!' : 'pañales cambiados. Y justo al cerrar el último… otra vez.',
  });
  if (sleepMinutes) slides.push({
    headline: formatSummaryDuration(sleepMinutes),
    caption: 'de sueño registrado. El de los mayores sigue siendo un misterio.',
  });
  if (notes) slides.push({
    headline: notes.toLocaleString('es-ES'),
    caption: notes === 1 ? 'nota para recordar.' : 'notas para recordar esos pequeños detalles.',
  });
  if (!slides.length) return [{ headline: title, caption: 'No hay tomas, pañales, sueño ni notas disponibles para este periodo.' }];
  return [
    { headline: title, caption: period.month === undefined ? 'El año de ' + name : 'El mes de ' + name },
    ...slides,
    { headline: '¡Qué equipo!', caption: 'Detrás de cada registro hubo alguien cuidando de ' + name + '. Gracias por estar ahí.' },
  ];
}

export function NidunaStories(profile: Profile) {
  const [selected, select] = useState<Story>();
  const [today, setToday] = useState(() => new Date());
  useEffect(() => {
    const next = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    const timer = setTimeout(() => setToday(new Date()), Math.max(0, next.getTime() - Date.now()));
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') setToday(new Date());
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [today]);
  const { campaigns, calendar, settings } = useStoryFeed(today);
  const holiday = holidayStory(today, calendar);
  const periods = recapPeriods(today, settings.wrappedVisibleDays).filter(period =>
    period.month === undefined ? settings.annualWrapped : settings.monthlyWrapped);

  return <>
    {holiday && <Pressable accessibilityRole="button" style={styles.bubble} onPress={() => select(holiday)}>
      <View style={[styles.cover, styles.festive]}><NuniMascot size={44} /></View>
      <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '800' }}>{holiday.title}</Text>
    </Pressable>}
    {periods.map(period => (
      <Pressable key={period.label} accessibilityRole="button" accessibilityLabel={'Niduna Wrapped ' + period.label}
        onPress={() => select(period)} style={styles.bubble}>
        <View style={[styles.cover, period.month !== undefined && styles.month]}>
          <Text style={styles.year}>{period.label.slice(0, period.month === undefined ? 4 : 3).toUpperCase()}</Text>
        </View>
        <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '800' }}>{period.month === undefined ? 'Mi año' : 'Mi mes'}</Text>
      </Pressable>
    ))}
    {activeStories(campaigns, today.getTime()).map(story => (
      <Pressable accessibilityRole="button" key={story.startsAt + story.title} style={styles.bubble} onPress={() => select(story)}>
        <View style={styles.cover}><NuniMascot size={44} /></View>
        <Text numberOfLines={1} style={{ color: colors.textMuted, fontSize: 11 }}>{story.title}</Text>
      </Pressable>
    ))}
    {selected !== undefined && <StoryViewer {...profile} selected={selected} close={() => select(undefined)} />}
  </>;
}

function StoryViewer({ babyId, babyName, familyName, selected, close }: Profile & {
  selected: Story; close: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [slides, setSlides] = useState<StorySlide[]>('year' in selected ? [] : selected.slides);
  useEffect(() => {
    if (!('year' in selected)) return;
    const controller = new AbortController();
    loadRecap(supabaseCareSummaryRepository, babyId, selected, controller.signal)
      .then(totals => {
        if (totals && !controller.signal.aborted) setSlides(recapSlides(selected, babyName, totals));
      })
      .catch(() => {
        if (!controller.signal.aborted) setSlides([{ headline: 'Sin conexión', caption: 'No pudimos cargar el resumen. Vuelve a abrir la historia para intentarlo.' }]);
      });
    return () => controller.abort();
  }, [babyId, babyName, selected]);
  const slide = slides[index];
  const last = index === slides.length - 1;
  return <Modal transparent animationType="fade" onRequestClose={close}>
    <View style={styles.overlay}>
      <View style={[styles.card, { backgroundColor: backgrounds[index % backgrounds.length] }]}>
        <View style={[styles.orbit, { top: -158, right: -112 }]} />
        <View style={[styles.orbit, { bottom: -214, left: -104 }]} />
        <View style={styles.row}>
          {slides.map((_, i) => <View key={i} style={{ height: 4, flex: 1, backgroundColor: ink, opacity: i <= index ? 1 : 0.18 }} />)}
        </View>
        <View style={styles.row}>
          <Text style={styles.brand}>{'year' in selected ? 'NIDUNA WRAPPED' : selected.title}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={close} style={styles.control}><X color={ink} /></Pressable>
        </View>
        {!slide ? <View style={styles.center}><ActivityIndicator color={ink} /><Text style={styles.caption}>Sumando recuerdos…</Text></View> :
          <ScrollView key={index} contentContainerStyle={styles.center}>
            {slide.image ? <Image resizeMode="contain" source={{ uri: slide.image }} style={{ width: '100%', height: 210 }} /> :
              index === 0 && <NuniMascot size={122} />}
            <Text accessibilityRole="header" adjustsFontSizeToFit numberOfLines={slide.headline.length > 12 ? 6 : 2}
              style={[styles.headline, { fontSize: slide.headline.length > 6 ? 42 : 86 }]}>{slide.headline}</Text>
            <Text style={styles.caption}>{slide.caption}</Text>
            {'year' in selected && <Text style={styles.family}>{familyName} · {babyName}{'\n'}Según los registros disponibles de {selected.month === undefined ? selected.year : selected.label + ' de ' + selected.year}</Text>}
          </ScrollView>}
        {slide && <View style={styles.row}>
          {index > 0 && <Pressable accessibilityRole="button" accessibilityLabel="Anterior" style={styles.control} onPress={() => setIndex(index - 1)}><ArrowLeft color={ink} /></Pressable>}
          <Pressable accessibilityRole="button" style={styles.next} onPress={last ? close : () => setIndex(index + 1)}>
            <Text style={{ fontWeight: '900', color: 'white' }}>{last ? 'Terminar' : 'Siguiente'}</Text>
            {!last && <ArrowRight color="white" size={18} />}
          </Pressable>
        </View>}
      </View>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  bubble: { width: 72, alignItems: 'center', gap: 4 },
  cover: { width: 60, height: 60, borderRadius: 30, backgroundColor: backgrounds[0], borderWidth: 3, borderColor: '#9064FF', alignItems: 'center', justifyContent: 'center' },
  festive: { backgroundColor: backgrounds[2] },
  month: { backgroundColor: backgrounds[3] },
  year: { color: ink, fontWeight: '900', fontSize: 18, transform: [{ rotate: '-10deg' }] },
  overlay: { flex: 1, backgroundColor: '#080C22EB', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  card: { width: '100%', maxWidth: 420, height: '90%', maxHeight: 780, padding: 20, borderRadius: 30, overflow: 'hidden' },
  orbit: { position: 'absolute', width: 340, height: 340, borderRadius: 170, borderWidth: 56, borderColor: '#5027BF29' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  brand: { flex: 1, fontWeight: '900', fontSize: 14, letterSpacing: 2, color: ink },
  control: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingVertical: 20 },
  headline: { color: ink, fontWeight: '900', textAlign: 'center', letterSpacing: -2 },
  caption: { color: ink, fontSize: 23, fontWeight: '800', textAlign: 'center' },
  family: { color: ink, fontSize: 13, textAlign: 'center', lineHeight: 19 },
  next: { marginLeft: 'auto', flexDirection: 'row', gap: 8, backgroundColor: ink, borderRadius: 30, minHeight: 48, paddingHorizontal: 22, alignItems: 'center' },
});
