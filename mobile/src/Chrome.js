import { useEffect, useState } from 'react'
import { Modal, Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors } from './lib/constants'
import { getAccess } from './lib/access'
import { Button } from './ui'

export const TABS = [
  { key: 'home', label: 'Home', icon: 'home-outline' },
  { key: 'schools', label: 'Schools', icon: 'business-outline' },
  { key: 'programs', label: 'Programmes', icon: 'book-outline' },
  { key: 'scholarships', label: 'Scholarships', icon: 'school-outline' },
  { key: 'eligibility', label: 'Eligibility', icon: 'checkmark-circle-outline' },
]

export const initialOf = (user) => (user.fullName || user.email || '?').trim().charAt(0).toUpperCase()

// Top bar: the Jamba name, the Ghana / Abroad switch for the whole app, and the account.
export function Header({ user, scope = 'local', onScope, onHome, onAccount }) {
  const insets = useSafeAreaInsets()
  return (
    <View style={{ backgroundColor: colors.page, paddingTop: insets.top }}>
      <View style={{ height: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 }}>
        <Pressable onPress={onHome} accessibilityRole="button" accessibilityLabel="Jamba, home" hitSlop={8} style={{ minWidth: 44 }}>
          <Text style={{ fontSize: 25, fontWeight: '700' }}><Text style={{ color: '#ffa414' }}>Jam</Text><Text style={{ color: '#93be12' }}>ba</Text></Text>
        </Pressable>
        <View accessibilityRole="radiogroup" accessibilityLabel="Schools in Ghana or abroad" style={{ flexDirection: 'row', borderRadius: 999, backgroundColor: colors.track, padding: 3 }}>
          {[['local', 'Ghana'], ['intl', 'Abroad']].map(([value, label]) => {
            const on = scope === value
            return (
              <Pressable key={value} onPress={() => !on && onScope(value)} accessibilityRole="radio" accessibilityState={{ selected: on }}
                accessibilityLabel={value === 'local' ? 'Ghana, local schools' : 'Abroad, international schools'} hitSlop={5}
                style={{ height: 38, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 999, backgroundColor: on ? colors.green : 'transparent' }}>
                <Text style={{ fontSize: 14, fontWeight: '600', color: colors.ink }}>{label}</Text>
              </Pressable>
            )
          })}
        </View>
        <Pressable onPress={onAccount} accessibilityRole="button" accessibilityLabel="Your account" hitSlop={6}
          style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.orange, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontWeight: '700', fontSize: 18, color: colors.ink }}>{initialOf(user)}</Text>
        </Pressable>
      </View>
    </View>
  )
}

// Strip under the header, only when the account can see summaries and nothing more. The trial's time left is on the You page.
export function LimitedBanner({ user }) {
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 60000); return () => clearInterval(t) }, [])
  const a = getAccess(user)
  if (a.level !== 'summary') return null
  return (
    <View style={{ backgroundColor: colors.orangeSoft, paddingVertical: 9, paddingHorizontal: 16 }}>
      <Text style={{ fontSize: 14, lineHeight: 19, color: colors.ink, textAlign: 'center' }}>
        {a.needsParent ? 'Waiting for your parent or guardian to confirm.' : a.noTrial ? 'You can see summaries only.' : 'Your trial has ended. You can see summaries only.'}
      </Text>
    </View>
  )
}

// Shown once, the first time someone uses the app, so they know the Ghana / Abroad switch at the top is there.
export function ScopeTip({ onDone }) {
  return (
    <View accessibilityLiveRegion="polite" style={{ backgroundColor: colors.ink, marginHorizontal: 16, marginBottom: 6, borderRadius: 16, paddingVertical: 10, paddingLeft: 16, paddingRight: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Text style={{ flex: 1, fontSize: 15, lineHeight: 20, color: '#fff' }}>Tap <Text style={{ fontWeight: '700' }}>Abroad</Text> above for schools outside Ghana.</Text>
      <Pressable onPress={onDone} accessibilityRole="button" accessibilityLabel="Got it, hide this tip" hitSlop={6}
        style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.green }}>
        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.ink }}>Got it</Text>
      </Pressable>
    </View>
  )
}

// Bottom bar with the five main places.
export function TabBar({ active, onPress }) {
  const insets = useSafeAreaInsets()
  return (
    <View style={{ flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderColor: colors.soft, paddingTop: 8, paddingHorizontal: 4, paddingBottom: Math.max(insets.bottom, 8) }}>
      {TABS.map((t) => {
        const on = t.key === active
        return (
          <Pressable key={t.key} onPress={() => onPress(t.key)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.label} style={{ flex: 1, alignItems: 'center', gap: 4, minHeight: 50 }}>
            <View style={{ width: 54, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.green : 'transparent' }}><Ionicons name={t.icon} size={21} color={on ? colors.ink : colors.muted} /></View>
            <Text style={{ fontSize: 11, fontWeight: on ? '700' : '500', color: on ? colors.ink : colors.muted }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.1}>{t.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

export function ConfirmDialog({ open, title, text, confirmLabel, cancelLabel, onConfirm, onCancel }) {
  return (
    <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={onCancel}>
      <View style={{ flex: 1, backgroundColor: 'rgba(20,20,16,0.5)', justifyContent: 'center', padding: 24 }}>
        <View style={{ backgroundColor: colors.page, borderRadius: 24, padding: 22, gap: 14 }}>
          <Text style={{ fontSize: 21, lineHeight: 27, fontWeight: '700', color: colors.ink }}>{title}</Text>
          <Text style={{ fontSize: 16, color: colors.muted, lineHeight: 23 }}>{text}</Text>
          <Button label={confirmLabel} onPress={onConfirm} />
          <Button variant="outline" label={cancelLabel} onPress={onCancel} />
        </View>
      </View>
    </Modal>
  )
}
