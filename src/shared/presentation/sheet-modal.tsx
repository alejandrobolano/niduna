import { Modal, type ModalProps } from 'react-native';

import { useReducedMotion } from './use-reduced-motion';

export function SheetModal(props: Omit<ModalProps, 'animationType'>) {
  const reducedMotion = useReducedMotion();
  return <Modal {...props} animationType={reducedMotion ? 'fade' : 'slide'} />;
}
