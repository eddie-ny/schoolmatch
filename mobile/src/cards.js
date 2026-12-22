import { useContext, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useAuth } from './AuthContext'
import { useSaved } from './SavedContext'
import { useScholarships } from './ScholarshipContext'
import { getAccess } from './lib/access'
import { colors, levelName } from './lib/constants'
import { Monogram } from './SchoolParts'
import { Button, Circle, ShellActions, Title, styles } from './ui'

// ---------- The cards. Short on purpose (Rosan, 22 Dec): one answer and one tag each, everything else behind a tap ----------
export const LOOK = {
  good: { color: colors.greenInk, tone: 'green', icon: 'checkmark' },
  todo: { color: colors.brown, tone: 'orange', icon: 'time-outline' },
  info: { color: colors.muted, tone: 'grey', icon: 'information' },
  fail: { color: '#b3261e', tone: 'red', icon: 'close' },
}

export function Answer({ kind, text }) {
  const l = LOOK[kind]
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
      <Ionicons name={kind === 'info' ? 'information-circle-outline' : l.icon} size={18} color={l.color} />
      <Text style={{ fontSize: 14, fontWeight: '600', color: l.color, flexShrink: 1 }}>{text}</Text>
    </View>
  )
}

export const Tag = ({ text = 'Scholarship', icon = 'school-outline' }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.orange, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
    <Ionicons name={icon} size={15} color={colors.ink} />
    <Text style={{ fontSize: 13, fontWeight: '600', color: colors.ink }}>{text}</Text>
  </View>
)

// What a scholarship pays, as a tag when it pays for everything and as plain words when it pays a part.
export const Funding = ({ type }) => (type === 'Full' ? <Tag text="Fully funded" icon="star-outline" /> : type === 'Partial' ? <Text style={{ fontSize: 14, fontWeight: '600', color: colors.ink }}>Part funded</Text> : null)

// The tag for a school that gives scholarships.
export function SchoolTag({ schoolId }) {
  const { bySchool } = useScholarships()
  const best = bySchool[schoolId]?.[0]
  return best ? <Tag text={best.fundingType === 'Full' ? 'Full scholarship' : 'Scholarship'} /> : null
}

// ids: the programme, or a function that looks up every way of studying it (one heart covers them all).
export function Heart({ id, name, ids, big }) {
  const saved = useSaved()
  const [busy, setBusy] = useState(false)
  const on = saved.ids.has(id)
  const press = async () => {
    if (busy) return
    setBusy(true)
    try { await saved.toggle(ids ? await ids() : [id], !on) } catch (e) { saved.fail?.(e.message) } finally { setBusy(false) }
  }
  return (
    <Pressable onPress={press} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={on ? `Remove ${name} from Saved` : `Save ${name}`} hitSlop={big ? 0 : 12}
      style={big && { width: 52, height: 52, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={on ? 'heart' : 'heart-outline'} size={big ? 26 : 24} color={on ? '#e58a00' : big ? colors.ink : '#77746a'} />
    </Pressable>
  )
}

// One school, programme or scholarship in a list. The whole card opens it.
export function ListCard({ name, sub, logoName, logo, kind, left, right, heart, onPress }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <Monogram name={logoName || name} logo={logo} kind={kind} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={{ fontSize: 17, lineHeight: 22, fontWeight: '700', color: colors.ink }} numberOfLines={3}>{name}</Text>
          {!!sub && <Text style={styles.small} numberOfLines={2}>{sub}</Text>}
        </View>
        {!!heart && <View style={{ alignSelf: 'flex-start' }}>{heart}</View>}
      </View>
      {!!(left || right) && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          {typeof left === 'string' ? <Text style={styles.small}>{left}</Text> : left || <View />}
          {right}
        </View>
      )}
    </Pressable>
  )
}

const SHORT = { 'United Kingdom': 'UK', 'United States': 'US' }
export const place = (name, country) => [name, SHORT[country] || country].filter(Boolean).join(', ')
export const isGhana = (c) => /^ghana$/i.test(String(c || '').trim())
// "University of Ghana, Accra" at home, "Coventry University, UK" abroad.
const LONG = 'Kwame Nkrumah University of Science and Technology'
export const shortSchool = (n) => (n === LONG ? 'KNUST' : n || '')
export const schoolLine = (name, city, country) => (isGhana(country) || !country ? [shortSchool(name), String(name || '').includes(city) ? '' : city].filter(Boolean).join(', ') : place(name, country))
// "Masters, Health". A bachelor's degree is the usual case, so it is not repeated on every line.
export const programLine = (p) => [p.level && p.level !== 'Undergraduate' ? levelName(p.level) : '', p.field === 'Other' ? '' : p.field].filter(Boolean).join(', ') || levelName(p.level)

// The top of a page about one thing: logo, name, and where it is.
export function Head({ name, sub, logoName, logo, kind }) {
  return (
    <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
      <Monogram name={logoName || name} logo={logo} kind={kind} size={60} />
      <View style={{ flex: 1, gap: 4 }}>
        <Title title={name} size={23} />
        {!!sub && <Text style={{ fontSize: 15, lineHeight: 21, color: colors.muted }}>{sub}</Text>}
      </View>
    </View>
  )
}

// One line of a check: a round icon, what it is, and one short sentence.
export function Check({ kind = 'good', title, text }) {
  const l = LOOK[kind]
  return (
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
      <Circle icon={l.icon} tone={l.tone} size={38} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 16, lineHeight: 21, fontWeight: '600', color: colors.ink }}>{title}</Text>
        {!!text && <Text style={{ fontSize: 14, lineHeight: 20, color: colors.muted }}>{text}</Text>}
      </View>
    </View>
  )
}

// Small boxes with one number or word each. items: [icon, value, label], empty ones are left out.
export function Facts({ items }) {
  const list = items.filter((x) => x && x[1] != null && x[1] !== '')
  if (!list.length) return null
  const width = list.length === 1 ? '100%' : list.length === 3 ? '31%' : '47%'
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {list.map(([icon, value, label]) => (
        <View key={label} style={[styles.card, { flexGrow: 1, flexBasis: width, padding: 14, gap: 7 }]}>
          <Ionicons name={icon} size={22} color={colors.brown} />
          <Text style={{ fontSize: 17, lineHeight: 22, fontWeight: '700', color: colors.ink }} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>{value}</Text>
          <Text style={{ fontSize: 13, lineHeight: 17, color: colors.muted }}>{label}</Text>
        </View>
      ))}
    </View>
  )
}

// Shown in place of details that need full access. It says why, with no price and no link to pay (app store payment rules).
export function Gate({ text = 'Full details need full access.' }) {
  const { user } = useAuth()
  const { openPage } = useContext(ShellActions)
  const a = getAccess(user)
  if (a.level === 'full') return null
  const title = a.needsParent ? 'Waiting for your parent or guardian' : a.noTrial ? 'Full access needed' : 'Your trial has ended'
  return (
    <View style={{ backgroundColor: colors.orangeSoft, borderRadius: 24, paddingVertical: 28, paddingHorizontal: 20, gap: 12, alignItems: 'center' }}>
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="lock-closed-outline" size={30} color={colors.brown} /></View>
      <Text style={{ fontSize: 21, lineHeight: 27, fontWeight: '700', color: colors.ink, textAlign: 'center' }}>{title}</Text>
      <Text style={[styles.body, { textAlign: 'center' }]}>{text}</Text>
      <Button variant="plain" label="See my plan" onPress={() => openPage('plan')} />
    </View>
  )
}

// Nothing to show yet: a big icon, one line, and what to do next.
export function Empty({ icon, title, text, action, onPress }) {
  return (
    <View style={{ alignItems: 'center', gap: 12, paddingVertical: 36, paddingHorizontal: 12 }}>
      <Circle icon={icon} size={96} />
      <Text style={{ fontSize: 21, lineHeight: 27, fontWeight: '700', color: colors.ink, textAlign: 'center' }}>{title}</Text>
      {!!text && <Text style={[styles.sub, { textAlign: 'center' }]}>{text}</Text>}
      {!!action && <Button label={action} onPress={onPress} style={{ alignSelf: 'stretch', marginTop: 6 }} />}
    </View>
  )
}
