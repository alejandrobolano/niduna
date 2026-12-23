import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useRef,
} from 'react';
import {
  type HostInstance,
  Platform,
  ScrollView,
  type ScrollViewInstance,
  type ScrollViewProps,
} from 'react-native';

import { spacing } from '@/shared/presentation/theme';

type FocusTarget = number | HostInstance;

const KeyboardAwareContext = createContext<
  ((target: FocusTarget) => void) | undefined
>(undefined);
const ignoreFocus = () => undefined;

export function KeyboardAwareScrollView({
  children,
  keyboardDismissMode = Platform.OS === 'ios' ? 'interactive' : 'on-drag',
  ...props
}: PropsWithChildren<ScrollViewProps>) {
  const scrollView = useRef<ScrollViewInstance>(null);
  const revealTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(
    () => () => {
      if (revealTimeout.current) {
        clearTimeout(revealTimeout.current);
      }
    },
    [],
  );

  const revealInput = useCallback((target: FocusTarget) => {
    if (Platform.OS === 'web') return;

    if (revealTimeout.current) {
      clearTimeout(revealTimeout.current);
    }

    revealTimeout.current = setTimeout(() => {
      scrollView.current
        ?.getScrollResponder()
        ?.scrollResponderScrollNativeHandleToKeyboard(
          target,
          spacing.xl,
          true,
        );
    }, 180);
  }, []);

  return (
    <KeyboardAwareContext.Provider value={revealInput}>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        // React Native Web dismisses on any scroll, including the browser's focus scroll.
        keyboardDismissMode={Platform.OS === 'web' ? 'none' : keyboardDismissMode}
        ref={scrollView}
        {...props}
      >
        {children}
      </ScrollView>
    </KeyboardAwareContext.Provider>
  );
}

export function useKeyboardAwareInput(): (target: FocusTarget) => void {
  const revealInput = useContext(KeyboardAwareContext);

  return revealInput ?? ignoreFocus;
}
