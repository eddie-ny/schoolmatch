import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { GRADES, colors } from './lib/constants'
import { Sheet, styles } from './ui'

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
