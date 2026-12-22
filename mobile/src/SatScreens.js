import { useContext, useState } from 'react'
import { Linking, Pressable, Text, View } from 'react-native'
import { Check } from './cards'
import { colors } from './lib/constants'
import { SAT_CLASSES } from './lib/satClasses'
import { SAT_SAMPLE } from './lib/satSample'
import { makeSatTest } from './lib/satMath'
import { BackLink, Button, Card, Fold, H2, Screen, ShellActions, Title, Wide, styles, useScope } from './ui'

// Short SAT practice test and SAT classes. Same content as the website's SatTest.jsx and SatClasses.jsx.
// The score is a practice score on the 400 to 1600 scale from the share of answers right. It is NOT an official SAT score.
const practiceScore = (right, total) => 400 + Math.round(((right / total) * 1200) / 10) * 10

export function SatTestPage({ onBack }) {
  const { goTab, openPage } = useContext(ShellActions)
  const { setScope } = useScope()
  const [qs, setQs] = useState(() => makeSatTest(SAT_SAMPLE))
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState([])
  const [done, setDone] = useState(false)
  const total = qs.length
  const q = qs[i]
  const right = picked.filter((a, n) => a === qs[n].answer).length
  const choose = (n) => setPicked((p) => { const c = [...p]; c[i] = n; return c })
  // A new attempt gets new questions (math made fresh, see lib/satMath.js).
  const restart = () => { setQs(makeSatTest(SAT_SAMPLE)); setI(0); setPicked([]); setDone(false) }

  if (done) {
    const score = practiceScore(right, total)
    return (
      <Screen key="done">
        <BackLink onPress={onBack} />
        <View style={{ backgroundColor: colors.green, borderRadius: 24, paddingVertical: 30, paddingHorizontal: 20, alignItems: 'center', gap: 6 }}>
          <Text style={{ fontSize: 16, fontWeight: '600', color: colors.ink }}>Practice score</Text>
          <Text style={{ fontSize: 72, lineHeight: 80, fontWeight: '700', color: colors.ink }}>{score}</Text>
          <Text style={{ fontSize: 16, color: colors.ink }}>{right} of {total} right</Text>
        </View>
        <Text style={styles.sub}>This is practice, not an official SAT score.</Text>
        <Button label="Check my chances" onPress={() => { setScope('intl'); goTab('eligibility', { sat: String(score) }) }} />
        <Button variant="outline" label="Try again" onPress={restart} />
        <H2>Get better at it</H2>
        <Wide icon="chatbubble-outline" tone="green" title="SAT classes" sub="Talk to the Jamba team" onPress={() => openPage('satclasses')} />
        <Fold title="See the answers">
          {qs.map((s, n) => {
            const ok = picked[n] === s.answer
            return (
              <Card key={s.id}>
                <Check kind={ok ? 'good' : 'fail'} title={s.q} text={ok ? s.options[s.answer] : `You chose ${s.options[picked[n]] ?? 'nothing'}. The answer is ${s.options[s.answer]}.`} />
                <Text style={styles.small}>{s.why}</Text>
              </Card>
            )
          })}
        </Fold>
      </Screen>
    )
  }

  return (
    <Screen key={i} footer={<>
      {i > 0 && <Button variant="outline" label="Back" onPress={() => setI(i - 1)} style={{ width: 104 }} />}
      <Button label={i + 1 < total ? 'Next' : 'See my score'} disabled={picked[i] == null} onPress={() => (i + 1 < total ? setI(i + 1) : setDone(true))} style={{ flex: 1 }} />
    </>}>
      <BackLink onPress={onBack} right={<Text style={styles.small}>{i + 1} of {total}</Text>} />
      <View style={{ height: 8, borderRadius: 4, backgroundColor: '#e6e3d4' }}><View style={{ width: `${((i + 1) / total) * 100}%`, height: 8, borderRadius: 4, backgroundColor: colors.green }} /></View>
      <Text style={{ fontSize: 15, fontWeight: '600', color: colors.brown }}>{q.section}</Text>
      <Title title={q.q} size={q.q.length > 90 ? 20 : q.q.length > 45 ? 23 : 28} />
      <View style={{ gap: 12 }} accessibilityRole="radiogroup">
        {q.options.map((o, n) => {
          const on = picked[i] === n
          return (
            <Pressable key={o} onPress={() => choose(n)} accessibilityRole="radio" accessibilityState={{ checked: on }}
              style={({ pressed }) => [styles.shadow, { flexDirection: 'row', gap: 14, alignItems: 'center', minHeight: 62, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 16, borderWidth: 2, borderColor: on ? colors.green : '#fff', backgroundColor: on ? colors.greenSoft : '#fff' }, pressed && styles.pressed]}>
              <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.green : colors.track }}><Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink }}>{'ABCD'[n]}</Text></View>
              <Text style={{ flex: 1, fontSize: 17, lineHeight: 23, color: colors.ink, fontWeight: '600' }}>{o}</Text>
            </Pressable>
          )
        })}
      </View>
      <Text style={styles.small}>Practice question, not from the official SAT.</Text>
    </Screen>
  )
}

// What is offered comes from lib/satClasses.js (the client fills it in; empty items are not shown, so nothing is made up).
export function SatClassesPage({ onBack }) {
  const c = SAT_CLASSES
  const { openPage } = useContext(ShellActions)
  const open = (url) => () => Linking.openURL(url)
  return (
    <Screen>
      <BackLink onPress={onBack} />
      <Title title="SAT classes" sub={c.intro} />
      {!!c.price && <Text style={styles.label}>{c.price}</Text>}
      {c.offerings.map((o) => <Card key={o.title}><H2>{o.title}</H2><Text style={styles.body}>{o.text}</Text></Card>)}
      <View style={{ gap: 12 }}>
        <Wide icon="logo-whatsapp" tone="green" title="WhatsApp" sub="Tell us your score and your goal" onPress={open(`https://wa.me/${c.whatsapp || '233205658716'}`)} />
        <Wide icon="call-outline" tone="green" title="Call" sub={c.phone || '+233 20 565 8716'} onPress={open(`tel:${(c.phone || '+233205658716').replace(/\s/g, '')}`)} />
        <Wide icon="mail-outline" tone="green" title="Email" sub={c.email || 'info@inbox.jambaconsult.com'} onPress={open(`mailto:${c.email || 'info@inbox.jambaconsult.com'}?subject=SAT%20classes`)} />
      </View>
      <Button variant="outline" label="Take the practice test" onPress={() => openPage('sat')} />
    </Screen>
  )
}
