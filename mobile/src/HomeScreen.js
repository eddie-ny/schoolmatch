import { useCallback, useContext, useEffect, useState } from 'react'
import { Image, Pressable, Text, View } from 'react-native'
import { useAuth } from './AuthContext'
import { shortSchool } from './cards'
import * as api from './lib/api'
import { FIELDS, FIELD_ICONS, colors } from './lib/constants'
import { schoolCategory } from './lib/schoolCategory'
import { Monogram } from './SchoolParts'
import { Circle, Failed, H2, Screen, SearchBox, ShellActions, Strip, Title, Wide, styles, useScope } from './ui'

const press = ({ pressed }) => pressed && styles.pressed
const COUNTRIES = 6 // the ones with the most schools

// Home: search, one big button to the chances check, then what to study and where.
export default function HomeScreen({ goTab, onOpenSchool }) {
  const { user } = useAuth()
  const first = (user?.fullName || '').trim().split(/\s+/)[0]
  const { scope } = useScope()
  const { openPage } = useContext(ShellActions)
  const abroad = scope === 'intl'
  const [st, setSt] = useState({ scope, rows: [], loading: true, error: '' })
  const [tries, setTries] = useState(0)
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    let live = true
    setSt({ scope, rows: [], loading: true, error: '' })
    const ask = abroad ? api.listCountries('intl').then((r) => [...r].sort((a, b) => Number(b.n || 0) - Number(a.n || 0)).slice(0, COUNTRIES)) : api.searchSchools({ scope, limit: 8, offset: 0 }).then((r) => r.rows)
    ask.then((rows) => live && setSt({ scope, rows, loading: false, error: '' }))
      .catch((e) => live && setSt({ scope, rows: [], loading: false, error: e.message }))
      .finally(() => live && setRefreshing(false))
    return () => { live = false }
  }, [scope, tries]) // eslint-disable-line react-hooks/exhaustive-deps

  const again = useCallback(() => setTries((n) => n + 1), [])
  // Countries and schools are different rows. Right after the Ghana / Abroad switch the old ones are still here, and drawing them as the other kind closed the app.
  const { rows, loading, error } = st.scope === scope ? st : { rows: [], loading: true, error: '' }

  return (
    <Screen onRefresh={() => { setRefreshing(true); again() }} refreshing={refreshing} gap={20}>
      <Title title={abroad ? 'Study abroad' : first ? `Hi, ${first}` : 'Welcome'} />
      <SearchBox placeholder="Search schools or programmes" onPress={() => openPage('search')} />

      <View style={{ backgroundColor: colors.green, borderRadius: 24, padding: 20, gap: 18 }}>
        <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'space-between' }}>
          <View style={{ flex: 1, gap: 8 }}>
            <Text style={{ fontSize: 25, lineHeight: 30, fontWeight: '700', color: colors.ink }}>What can you get into?</Text>
            <Text style={{ fontSize: 15, lineHeight: 21, color: colors.ink }}>Add your results. See your chances.</Text>
          </View>
          <Image source={require('../assets/cap.png')} style={{ width: 112, height: 86 }} resizeMode="contain" accessible={false} />
        </View>
        <Pressable onPress={() => goTab('eligibility')} accessibilityRole="button" style={(s) => [styles.btn, { backgroundColor: colors.ink }, press(s)]}>
          <Text style={[styles.btnText, { color: '#fff' }]}>Check my chances</Text>
        </Pressable>
      </View>

      {abroad ? (
        <>
          <H2 link="See all" onPress={() => goTab('schools', { country: '' })}>Where to?</H2>
          <Failed text={error} onRetry={again} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {loading && [0, 1, 2, 3].map((i) => <View key={i} style={{ flexBasis: '46%', flexGrow: 1, height: 78, borderRadius: 18, backgroundColor: colors.track }} />)}
            {rows.map((c) => (
              <Pressable key={c.country} onPress={() => goTab('schools', { country: c.country })} accessibilityRole="button" style={(s) => [styles.card, { flexBasis: '46%', flexGrow: 1, gap: 3, minHeight: 78, justifyContent: 'center', paddingVertical: 12 }, press(s)]}>
                <Text style={{ fontSize: 17, fontWeight: '700', color: colors.ink }}>{c.country}</Text>
                {c.n != null && <Text style={styles.small}>{Number(c.n).toLocaleString()} schools</Text>}
              </Pressable>
            ))}
          </View>
          <Wide icon="create-outline" title="Try a short SAT test" sub="10 questions" onPress={() => openPage('sat')} />
        </>
      ) : (
        <>
          <H2>What do you want to study?</H2>
          <Strip gap={6}>
            {FIELDS.map((f) => (
              <Pressable key={f} onPress={() => goTab('programs', { field: f })} accessibilityRole="button" style={(s) => [{ alignItems: 'center', width: 82, gap: 8 }, press(s)]}>
                <Circle icon={FIELD_ICONS[f]} size={60} />
                <Text numberOfLines={2} style={{ fontSize: 13, fontWeight: '600', color: colors.ink, textAlign: 'center' }}>{f}</Text>
              </Pressable>
            ))}
          </Strip>
          <H2 link="See all" onPress={() => goTab('schools', { kind: '' })}>Schools in Ghana</H2>
          <Failed text={error} onRetry={again} />
          {!error && (
            <Strip gap={12}>
              {loading && [0, 1, 2].map((i) => <View key={i} style={{ width: 168, height: 172, borderRadius: 18, backgroundColor: colors.track }} />)}
              {rows.map(({ school, count }) => (
                <Pressable key={school.id} onPress={() => onOpenSchool({ id: school.id })} accessibilityRole="button" style={(s) => [styles.card, { width: 168, gap: 10 }, press(s)]}>
                  <Monogram name={school.name} logo={school.logoUrl} kind={schoolCategory(school)} size={56} />
                  <Text numberOfLines={2} style={{ fontSize: 16, lineHeight: 21, minHeight: 42, fontWeight: '700', color: colors.ink }}>{shortSchool(school.name)}</Text>
                  {count > 0 && <Text style={styles.small}>{count.toLocaleString()} programme{count === 1 ? '' : 's'}</Text>}
                </Pressable>
              ))}
            </Strip>
          )}
        </>
      )}
      <Wide icon="school-outline" title="Scholarships" sub={abroad ? 'For study outside Ghana' : 'Money for your studies'} onPress={() => goTab('scholarships')} />
    </Screen>
  )
}
