import { useEffect, useRef, useState } from 'react'
import { Dimensions, Keyboard, Platform, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

const IOS = Platform.OS === 'ios'

// Where the keyboard is while it is open, else null.
export function useKeyboard() {
  const [at, setAt] = useState(() => (Keyboard.isVisible?.() && Keyboard.metrics?.()) || null)
  useEffect(() => {
    const subs = [
      Keyboard.addListener(IOS ? 'keyboardWillShow' : 'keyboardDidShow', (e) => { if (IOS) Keyboard.scheduleLayoutAnimation(e); setAt(e.endCoordinates) }),
      Keyboard.addListener(IOS ? 'keyboardWillHide' : 'keyboardDidHide', (e) => { if (IOS && e) Keyboard.scheduleLayoutAnimation(e); setAt(null) }),
    ]
    return () => subs.forEach((s) => s.remove())
  }, [])
  return at
}

// Keeps what is inside above the keyboard. Some Android phones shrink the app when the keyboard opens and some lay the keyboard
// over it. React Native's KeyboardAvoidingView adds the space in both cases, which pushed the whole page out of sight on the first
// kind (Rosan, 25 Dec). So this measures how much is really covered, and adds only that.
export function KeyboardRoom({ style, children }) {
  const at = useKeyboard()
  const insets = useSafeAreaInsets()
  const box = useRef(null)
  const now = useRef(null)
  const [pad, setPad] = useState(0)
  // Android gives the height without the bar at the bottom of the phone.
  now.current = !at ? null : IOS ? at.screenY : Dimensions.get('screen').height - at.height - insets.bottom
  const fit = () => {
    if (!now.current) return setPad(0)
    return box.current?.measureInWindow((x, y, w, h) => setPad(now.current ? Math.max(0, Math.round(y + h - now.current)) : 0))
  }
  useEffect(() => { fit() }, [at, insets.bottom])
  return <View ref={box} collapsable={false} onLayout={fit} style={[style, { paddingBottom: pad }]}>{children}</View>
}
