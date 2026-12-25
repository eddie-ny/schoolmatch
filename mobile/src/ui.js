import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors } from './lib/constants'
import { KeyboardRoom, useKeyboard } from './keyboard'

// Where a screen sits: 'root' has the header and the tabs around it, 'sub' was opened on top and fills the phone, false is before sign-in.
export const InShell = createContext(false)
// The name of the screen underneath, for the back link.
export const BackLabel = createContext('Back')
// Lets any screen open a menu page (for example Profile) or switch tab without passing functions down.
export const ShellActions = createContext({ openPage: () => {}, goTab: () => {}, openSchool: () => {}, openScholarship: () => {}, openCheck: () => {}, signOut: () => {}, tabBack: { current: {} } })

// A sheet has its own box to type in, so the page behind it stays where it is.
let sheets = 0

// footer: buttons that stay at the bottom. hero: a picture that runs to the edges at the top.
export function Screen({ children, onRefresh, refreshing = false, footer, hero, gap = 18 }) {
  const place = useContext(InShell)
  const insets = useSafeAreaInsets()
  const root = place === 'root'
  const typing = !!useKeyboard()
  const list = useRef(null)
  const top = useRef(0)
  // The page got shorter for the keyboard: scroll until the box being typed in shows.
  const reveal = () => setTimeout(() => {
    const input = typing && !sheets && TextInput.State.currentlyFocusedInput()
    if (!input || !list.current) return
    input.measureInWindow((x, y, w, h) => list.current?.measureInWindow((lx, ly, lw, lh) => {
      const under = y + h + 16 - (ly + lh)
      if (lh > 0 && under > 0) list.current?.scrollTo({ y: top.current + Math.min(under, y - ly), animated: true })
    }))
  }, 60)
  return (
    <KeyboardRoom style={styles.flex}>
      <ScrollView ref={list} onLayout={reveal} onScroll={(e) => { top.current = e.nativeEvent.contentOffset.y }} scrollEventThrottle={16} style={styles.flex} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.orange]} tintColor={colors.orange} progressViewOffset={root ? 0 : insets.top} /> : undefined}>
        {hero}
        <View style={{ paddingHorizontal: 16, gap, paddingTop: hero ? 0 : root ? 8 : insets.top + 8, paddingBottom: root || footer ? 28 : insets.bottom + 32 }}>{children}</View>
      </ScrollView>
      {!!footer && <View style={[styles.footer, { paddingBottom: (typing ? 0 : insets.bottom) + 14 }]}>{footer}</View>}
    </KeyboardRoom>
  )
}

export function Title({ title, sub, size = 28 }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={[styles.title, { fontSize: size, lineHeight: Math.round(size * 1.21) }]} accessibilityRole="header">{title}</Text>
      {!!sub && <Text style={styles.sub}>{sub}</Text>}
    </View>
  )
}

// A heading inside a page, with a link on the right when there is more to see.
export function H2({ children, link, onPress }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <Text style={styles.h2} accessibilityRole="header">{children}</Text>
      {!!link && <Pressable onPress={onPress} accessibilityRole="button" hitSlop={12}><Text style={styles.link}>{link}</Text></Pressable>}
    </View>
  )
}

export const Card = ({ children, style }) => <View style={[styles.card, style]}>{children}</View>

// Every loader is brand orange (Rosan, 22 Dec).
export const Loader = () => <ActivityIndicator size="large" color={colors.orange} />
export const Spinner = () => <View style={{ paddingVertical: 32 }}><Loader /></View>

// A round icon. tone: orange, green or red.
const TONES = { orange: [colors.orangeSoft, colors.brown], green: [colors.greenSoft, colors.greenInk], red: ['#fbe9e7', '#b3261e'], grey: [colors.track, colors.muted] }
export function Circle({ icon, tone = 'orange', size = 44 }) {
  const [bg, fg] = TONES[tone]
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={icon} size={Math.round(size * 0.52)} color={fg} /></View>
}

// One line to tap in a list. right replaces the arrow; without onPress it is only shown.
export function Item({ left, title, sub, right, onPress, color = colors.ink, label }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={label} style={({ pressed }) => [styles.item, pressed && { opacity: 0.6 }]}>
      {left}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: 16, lineHeight: 21, fontWeight: '600', color }}>{title}</Text>
        {!!sub && <Text style={styles.small}>{sub}</Text>}
      </View>
      {right !== undefined ? right : !!onPress && <Ionicons name="chevron-forward" size={18} color="#77746a" />}
    </Pressable>
  )
}

// Lines in one white card with a thin rule between them.
export function Rows({ children }) {
  const list = (Array.isArray(children) ? children.flat(2) : [children]).filter(Boolean)
  if (!list.length) return null
  return (
    <View style={[styles.card, { paddingVertical: 6, gap: 0 }]}>
      {list.map((x, i) => <View key={x.key ?? i} style={i ? { borderTopWidth: 1, borderColor: colors.soft } : null}>{x}</View>)}
    </View>
  )
}

// A single line that is its own card.
export const Wide = ({ icon, tone, title, sub, onPress }) => (
  <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.card, { flexDirection: 'row', alignItems: 'center', gap: 14 }, pressed && styles.pressed]}>
    <Circle icon={icon} tone={tone} size={48} />
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={{ fontSize: 17, lineHeight: 22, fontWeight: '700', color: colors.ink }}>{title}</Text>
      {!!sub && <Text style={styles.small}>{sub}</Text>}
    </View>
    <Ionicons name="chevron-forward" size={20} color={colors.ink} />
  </Pressable>
)

export function Field({ label, hint, children }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {children}
      {!!hint && <Text style={styles.small}>{hint}</Text>}
    </View>
  )
}

export const Input = ({ style, ...rest }) => <TextInput placeholderTextColor="#75726a" style={[styles.input, style]} {...rest} />

export function PasswordInput(props) {
  const [show, setShow] = useState(false)
  return (
    <View style={[styles.input, styles.passRow]}>
      <TextInput placeholderTextColor="#75726a" style={styles.passInput} autoCapitalize="none" autoCorrect={false} secureTextEntry={!show} {...props} />
      <Pressable onPress={() => setShow(!show)} style={styles.eyeBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel={show ? 'Hide password' : 'Show password'}>
        <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={22} color={colors.muted} />
      </Pressable>
    </View>
  )
}

const BTN = { orange: { backgroundColor: colors.orange }, outline: { backgroundColor: '#fff', borderWidth: 2, borderColor: colors.green }, dark: { backgroundColor: colors.ink }, white: { backgroundColor: '#fff' }, plain: {} }
export function Button({ label, onPress, busy, disabled, variant = 'orange', icon, style }) {
  const off = busy || disabled
  const color = variant === 'dark' ? '#fff' : variant === 'plain' ? colors.orangeInk : colors.ink
  return (
    <Pressable onPress={onPress} disabled={off} accessibilityRole="button" accessibilityState={{ disabled: !!off }}
      style={({ pressed }) => [styles.btn, BTN[variant], busy ? { backgroundColor: '#fff' } : off && { opacity: 0.5 }, pressed && styles.pressed, style]}>
      {busy ? <ActivityIndicator color={colors.orange} /> : <><Text style={[styles.btnText, { color }]}>{label}</Text>{!!icon && <Ionicons name={icon} size={19} color={color} />}</>}
    </Pressable>
  )
}

export const ErrorText = ({ children }) => (children ? <Text style={styles.error} accessibilityRole="alert">{children}</Text> : null)

// What went wrong, with a way to try again.
export const Failed = ({ text, onRetry }) => (text ? <View style={{ gap: 10 }}><ErrorText>{text}</ErrorText><Button variant="outline" label="Try again" onPress={onRetry} /></View> : null)

export const Notice = ({ children, tone = 'green' }) => (
  children ? <View style={[styles.notice, { backgroundColor: tone === 'green' ? colors.greenSoft : colors.orangeSoft }]}><Text style={styles.noticeText}>{children}</Text></View> : null
)

// A page that slides up from the bottom. children scroll, footer stays.
// tall: always the full height, so a box to type in stays at the top when the list under it gets short.
export function Sheet({ open, title, onClose, children, footer, tall }) {
  const insets = useSafeAreaInsets()
  useEffect(() => {
    if (!open) return undefined
    sheets++
    return () => { sheets-- }
  }, [open])
  return (
    <Modal visible={open} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <KeyboardRoom style={{ flex: 1 }}>
        <View style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
          <View style={[styles.sheet, tall && { height: '88%' }, { paddingBottom: insets.bottom + 18 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <Text style={[styles.title, { flex: 1, fontSize: 24, lineHeight: 30 }]} accessibilityRole="header">{title}</Text>
              <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}><Ionicons name="close" size={22} color={colors.ink} /></Pressable>
            </View>
            {children}
            {!!footer && <View style={{ flexDirection: 'row', gap: 10 }}>{footer}</View>}
          </View>
        </View>
      </KeyboardRoom>
    </Modal>
  )
}

// A list to pick from. With `searchable` there is a box at the top to narrow it.
// custom(text): lets the person use what they typed when it is not in the list. It gives the text to use, or '' when it can't be used.
export function PickSheet({ open, title, value, options, onChange, onClose, searchable, custom, placeholder = 'Type to search', find = (t) => t }) {
  const [q, setQ] = useState('')
  const words = find(q.trim().toLowerCase()).split(/\s+/).filter(Boolean)
  const own = custom && q.trim() ? custom(q) : ''
  const shown = words.length ? options.filter((o) => o.value !== '' && words.every((w) => String(o.label).toLowerCase().includes(w))) : options
  const close = () => { onClose(); setQ('') }
  return (
    <Sheet open={open} title={title} onClose={close} tall={searchable}>
      {searchable && (
        <View style={styles.search}>
          <Ionicons name="search" size={20} color={colors.greenInk} />
          <TextInput value={q} onChangeText={setQ} placeholder={placeholder} placeholderTextColor="#75726a" style={styles.searchInput} autoFocus={!!custom} autoCorrect={false} autoCapitalize={custom ? 'words' : 'none'} returnKeyType="done"
            onSubmitEditing={() => { const v = words.length && shown.length === 1 ? shown[0].value : shown.length ? '' : own; if (v) { onChange(v); close() } }} />
        </View>
      )}
      <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, flexShrink: 1 }}>
        {shown.map((o, i) => {
          const on = String(o.value) === String(value)
          return (
            <Pressable key={String(o.value)} style={[styles.option, i > 0 && { borderTopWidth: 1, borderColor: colors.soft }]} onPress={() => { onChange(o.value); close() }} accessibilityRole="button" accessibilityState={{ selected: on }}>
              <Text style={{ flex: 1, fontSize: 16, color: colors.ink, fontWeight: on ? '700' : '500' }}>{o.label}</Text>
              {on && <Ionicons name="checkmark" size={20} color={colors.greenInk} />}
            </Pressable>
          )
        })}
        {!!own && (
          <Pressable style={[styles.option, shown.length > 0 && { borderTopWidth: 1, borderColor: colors.soft }]} onPress={() => { onChange(own); close() }} accessibilityRole="button">
            <Ionicons name="add" size={22} color={colors.greenInk} />
            <Text style={{ flex: 1, fontSize: 16, color: colors.ink, fontWeight: '600' }}>Use {own}</Text>
          </Pressable>
        )}
        {shown.length === 0 && !own && <Text style={[styles.sub, { paddingVertical: 16 }]}>Nothing matches. Try fewer letters.</Text>}
      </ScrollView>
    </Sheet>
  )
}

// A box that opens a list to pick from (months, fields, levels).
export function SelectField({ value, options, onChange, placeholder, title, searchable }) {
  const [open, setOpen] = useState(false)
  const cur = options.find((o) => String(o.value) === String(value) && o.value !== '')
  return (
    <>
      <Pressable style={[styles.input, styles.selectRow]} onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`${title || placeholder}${cur ? `, ${cur.label}` : ''}`}>
        <Text style={[styles.selectText, !cur && { color: '#75726a' }]} numberOfLines={1}>{cur ? cur.label : placeholder}</Text>
        <Ionicons name="chevron-down" size={18} color={colors.muted} />
      </Pressable>
      <PickSheet open={open} title={title || placeholder} value={value} options={options} onChange={onChange} onClose={() => setOpen(false)} searchable={searchable} />
    </>
  )
}

// The code from the email, one box per digit (like the website). One hidden input sits on top, so typing and pasting both work.
export function CodeBoxes({ value, onChange, length = 6, autoFocus }) {
  const [focused, setFocused] = useState(false)
  const ref = useRef(null)
  return (
    <View>
      <View style={styles.codeRow}>
        {Array.from({ length }).map((_, i) => {
          const active = focused && (i === value.length || (i === length - 1 && value.length === length))
          return (
            <View key={i} style={[styles.codeBox, active && styles.codeBoxActive]}>
              <Text style={styles.codeDigit}>{value[i] || ''}</Text>
            </View>
          )
        })}
      </View>
      <TextInput
        ref={ref} value={value} autoFocus={autoFocus} maxLength={length} caretHidden
        keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="sms-otp"
        onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, length))}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        style={styles.codeHidden} accessibilityLabel={`${length}-digit code`}
      />
    </View>
  )
}

// One choice to tap.
export const Chip = ({ label, on, onPress, icon }) => (
  <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!on }} style={({ pressed }) => [styles.chip, on ? { backgroundColor: colors.green } : styles.shadow, pressed && styles.pressed]}>
    <Text style={styles.chipText}>{label}</Text>
    {!!icon && <Ionicons name={icon} size={17} color={colors.ink} />}
  </Pressable>
)

// One row of choices that slides sideways, to the edges of the phone.
export const Strip = ({ children, gap = 8 }) => (
  <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -16, flexGrow: 0 }} contentContainerStyle={{ gap, paddingHorizontal: 16, paddingVertical: 3 }}>{children}</ScrollView>
)
export const Chips = ({ value, options, onChange }) => <Strip>{options.map((o) => <Chip key={o.value || 'all'} label={o.label} on={o.value === value} onPress={() => onChange(o.value)} />)}</Strip>

// Two or three choices side by side. options: [[value, label]].
export const Seg = ({ value, options, onChange }) => (
  <View style={{ flexDirection: 'row', backgroundColor: colors.track, borderRadius: 14, padding: 3 }}>
    {options.map(([v, label]) => (
      <Pressable key={v || 'none'} onPress={() => onChange(v)} accessibilityRole="button" accessibilityState={{ selected: value === v }} style={{ flex: 1, minHeight: 44, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: value === v ? colors.green : 'transparent' }}>
        <Text style={{ fontSize: 15, fontWeight: '600', color: colors.ink, textAlign: 'center' }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{label}</Text>
      </Pressable>
    ))}
  </View>
)

// The white search box. onPress makes it a button that opens the search screen; onFilter adds the filter button next to it.
export function SearchBox({ value, onChange, placeholder, onPress, onFilter, filtering, autoFocus, onSubmit, inputRef }) {
  const inner = (
    <>
      <Ionicons name="search" size={20} color={colors.greenInk} />
      {onPress ? <Text style={{ flex: 1, fontSize: 16, color: colors.muted }} numberOfLines={1}>{placeholder}</Text>
        : <TextInput ref={inputRef} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={colors.muted} autoFocus={autoFocus} autoCorrect={false} returnKeyType="search" onSubmitEditing={onSubmit} accessibilityLabel={placeholder} style={styles.searchInput} />}
      {!onPress && !!value && <Pressable onPress={() => onChange('')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Clear search"><Ionicons name="close-circle" size={20} color={colors.muted} /></Pressable>}
    </>
  )
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {onPress ? <Pressable onPress={onPress} accessibilityRole="search" accessibilityLabel={placeholder} style={({ pressed }) => [styles.search, styles.grow, pressed && styles.pressed]}>{inner}</Pressable> : <View style={[styles.search, styles.grow]}>{inner}</View>}
      {!!onFilter && (
        <Pressable onPress={onFilter} accessibilityRole="button" accessibilityLabel="Filter" style={[styles.search, { width: 52, paddingHorizontal: 0, justifyContent: 'center' }]}>
          <Ionicons name="options-outline" size={23} color={colors.ink} />
          {filtering && <View style={{ position: 'absolute', top: 9, right: 9, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.orange }} />}
        </Pressable>
      )}
    </View>
  )
}

// How far along a short form is.
export const Steps = ({ at, of = 2 }) => (
  <View style={{ flexDirection: 'row', gap: 6 }} accessibilityLabel={`Step ${at} of ${of}`}>
    {Array.from({ length: of }).map((_, i) => <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i < at ? colors.green : '#e6e3d4' }} />)}
  </View>
)

// A box to tick, with what it says next to it.
export const Tick = ({ on, onPress, label, children }) => (
  <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
    <Pressable onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={label} hitSlop={12}
      style={{ width: 26, height: 26, borderRadius: 7, borderWidth: 2, borderColor: colors.ink, backgroundColor: on ? colors.green : '#fff', alignItems: 'center', justifyContent: 'center' }}>
      {on && <Ionicons name="checkmark" size={19} color={colors.ink} />}
    </Pressable>
    <Text style={{ flex: 1, fontSize: 15, lineHeight: 22, color: colors.ink }}>{children}</Text>
  </View>
)

// The phone's own back button (Android) steps back inside a tab before it leaves the tab. fn: null when there is nothing to step back to.
export function useTabBack(tab, fn) {
  const { tabBack } = useContext(ShellActions)
  useEffect(() => {
    tabBack.current[tab] = fn
    return () => { if (tabBack.current[tab] === fn) tabBack.current[tab] = null }
  })
}

// A part of the page that opens with a tap.
export function Fold({ title, children, open: start = false }) {
  const [open, setOpen] = useState(start)
  return (
    <View style={{ gap: 12 }}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={[styles.card, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 56, paddingVertical: 14 }]}>
        <Text style={{ flex: 1, fontSize: 16, lineHeight: 21, fontWeight: '600', color: colors.ink }}>{title}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.ink} />
      </Pressable>
      {open && children}
    </View>
  )
}

// Local (Ghana) or International: one choice for the whole app, switched in the header.
export const ScopeContext = createContext({ scope: 'local', setScope: () => {} })
export const useScope = () => useContext(ScopeContext)

export function BackLink({ label, onPress, right }) {
  const from = useContext(BackLabel)
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Back to ${label || from}`} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, marginLeft: -4 }}>
        <Ionicons name="chevron-back" size={22} color={colors.orangeInk} />
        <Text style={{ fontSize: 16, fontWeight: '600', color: colors.orangeInk }}>{label || from}</Text>
      </Pressable>
      {right}
    </View>
  )
}

const shadow = { shadowColor: '#3c320a', shadowOpacity: 0.1, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }
export const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.page },
  shadow,
  pressed: { opacity: 0.75 },
  footer: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 14, backgroundColor: colors.page, borderTopWidth: 1, borderColor: colors.soft },
  title: { fontWeight: '700', color: colors.ink },
  h2: { flexShrink: 1, fontSize: 19, lineHeight: 25, fontWeight: '700', color: colors.ink },
  sub: { fontSize: 16, lineHeight: 23, color: colors.muted },
  small: { fontSize: 14, lineHeight: 19, color: colors.muted },
  body: { fontSize: 16, lineHeight: 23, color: colors.ink },
  card: { backgroundColor: '#fff', borderRadius: 18, padding: 16, gap: 14, ...shadow },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8 },
  field: { gap: 7 },
  label: { fontSize: 15, fontWeight: '600', color: colors.ink },
  input: { minHeight: 52, borderWidth: 1, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12, fontSize: 16, color: colors.ink, backgroundColor: '#fff' },
  passRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 0, paddingRight: 8 },
  passInput: { flex: 1, minHeight: 50, fontSize: 16, color: colors.ink },
  eyeBtn: { paddingHorizontal: 8, paddingVertical: 10 },
  btn: { flexDirection: 'row', gap: 8, minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  btnText: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
  error: { color: colors.error, fontSize: 15, lineHeight: 21 },
  notice: { borderRadius: 14, padding: 14 },
  noticeText: { fontSize: 15, color: colors.ink, lineHeight: 21 },
  link: { fontSize: 15, fontWeight: '600', color: colors.orangeInk },
  selectRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  selectText: { flex: 1, fontSize: 16, color: colors.ink },
  grow: { flex: 1 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, maxHeight: 60, paddingHorizontal: 16, borderRadius: 16, backgroundColor: '#fff', ...shadow },
  searchInput: { flex: 1, minWidth: 0, minHeight: 50, paddingVertical: 0, fontSize: 16, color: colors.ink },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(20,20,16,0.5)' },
  sheet: { maxHeight: '88%', backgroundColor: colors.page, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 16, paddingTop: 18, gap: 16 },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.track, alignItems: 'center', justifyContent: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingVertical: 12, paddingHorizontal: 4 },
  codeRow: { flexDirection: 'row', gap: 8 },
  codeBox: { flex: 1, height: 64, borderWidth: 2, borderColor: colors.line, borderRadius: 14, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  codeBoxActive: { borderColor: colors.green },
  codeDigit: { fontSize: 26, fontWeight: '700', color: colors.ink },
  codeHidden: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.02, color: 'transparent' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: '#fff' },
  chipText: { fontSize: 15, fontWeight: '600', color: colors.ink },
})
