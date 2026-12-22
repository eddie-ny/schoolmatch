import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { CORE_SUBJECTS, ELECTIVE_SUBJECTS, GRADES, colors } from './lib/constants'
import { PickSheet, Sheet, styles } from './ui'

// One subject with its grade on the right. A tap opens nine big buttons, so a grade takes two taps.
// onSubject makes the name a button too, for electives.
export function GradeRow({ subject, grade, onChange, onSubject, placeholder }) {
  const [open, setOpen] = useState(false)
  const pick = (g) => { onChange(g); setOpen(false) }
  const name = <Text style={{ flexShrink: 1, fontSize: 16, lineHeight: 21, fontWeight: '500', color: subject ? colors.ink : colors.muted }}>{subject || placeholder}</Text>
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 58, paddingVertical: 6 }}>
      {onSubject ? (
        <Pressable onPress={onSubject} accessibilityRole="button" accessibilityLabel={subject ? `${subject}, change subject` : placeholder} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}>
          {name}<Ionicons name="chevron-down" size={15} color="#77746a" />
        </Pressable>
      ) : <View style={{ flex: 1 }}>{name}</View>}
      <Pressable onPress={() => (subject ? setOpen(true) : onSubject?.())} accessibilityRole="button" accessibilityLabel={`${subject || placeholder}, ${grade ? `grade ${grade}` : 'add grade'}`}
        style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, minWidth: 82, height: 44, paddingLeft: 16, paddingRight: 11, borderRadius: 12, backgroundColor: grade ? colors.greenSoft : colors.track }, pressed && styles.pressed]}>
        <Text style={{ fontSize: grade ? 17 : 15, fontWeight: grade ? '700' : '500', color: grade ? colors.ink : colors.muted }}>{grade || 'Grade'}</Text>
        <Ionicons name="chevron-down" size={16} color={colors.ink} />
      </Pressable>
      <Sheet open={open} title={subject || 'Grade'} onClose={() => setOpen(false)}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {GRADES.map((g) => (
            <Pressable key={g} onPress={() => pick(g)} accessibilityRole="button" accessibilityState={{ selected: g === grade }}
              style={({ pressed }) => [styles.shadow, { flexBasis: '30%', flexGrow: 1, height: 62, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: g === grade ? colors.green : '#fff' }, pressed && styles.pressed]}>
              <Text style={{ fontSize: 20, fontWeight: '700', color: colors.ink }}>{g}</Text>
            </Pressable>
          ))}
        </View>
        {!!grade && <Pressable onPress={() => pick('')} accessibilityRole="button" style={{ alignItems: 'center', minHeight: 44, justifyContent: 'center' }}><Text style={styles.link}>Take this grade away</Text></Pressable>}
      </Sheet>
    </View>
  )
}

// Type an elective, then tap it. A subject that is not in our list can be used as typed.
// at: which of the electives is being chosen, -1 for none.
const same = (a, b) => a.toLowerCase() === b.toLowerCase()
// Short names students use, so they still find the full name the schools' rules use.
const find = (t) => t.replace(/^e[- ]?(?=math)/, 'elective ').replace(/\bmaths\b/, 'math').replace(/\bict\b/, 'information communication')
export function ElectiveSheet({ at, electives, onPick, onClose }) {
  const taken = electives.filter((s, i) => s && i !== at)
  const options = ELECTIVE_SUBJECTS.filter((s) => !taken.includes(s)).map((s) => ({ value: s, label: s }))
  const custom = (text) => {
    const name = text.trim().replace(/\s+/g, ' ').slice(0, 60).replace(/^./, (c) => c.toUpperCase())
    const short = find(name.toLowerCase())
    // A short name of a subject already picked, such as E-maths, must not go in twice.
    if (short !== name.toLowerCase() && taken.some((s) => short.split(' ').every((w) => s.toLowerCase().includes(w)))) return ''
    return name.length < 3 || [...taken, ...CORE_SUBJECTS, ...ELECTIVE_SUBJECTS].some((s) => same(s, name)) ? '' : name
  }
  return <PickSheet open={at >= 0} title="Elective subject" searchable placeholder="Type the subject" custom={custom} find={find} value={electives[at]} options={options} onChange={(v) => onPick(at, v)} onClose={onClose} />
}
