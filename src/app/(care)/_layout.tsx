import { Slot } from 'expo-router';
import { NidunaShell } from '@/features/home/presentation/niduna-shell';

export default function CareLayout() {
  return (
    <>
      <Slot />
      <NidunaShell />
    </>
  );
}
