import { useState } from 'react'
import { Linking, Share, Text, View } from 'react-native'
import { SITE } from './lib/constants'
import { BackLink, Button, Circle, Notice, Screen, styles } from './ui'

// ---------- Invite friends: the phone's own share list, or straight to WhatsApp. Same message as the website ----------
const MESSAGE = `Check which Ghanaian school programmes you qualify for, and find scholarships, on Jamba. ${SITE}`
export function InvitePage({ onBack }) {
  const [note, setNote] = useState('')
  const share = async () => {
    setNote('')
    try { await Share.share({ message: MESSAGE, title: 'Jamba' }) } catch { setNote('Sharing did not open. Hold the link below to copy it.') }
  }
  const whatsapp = () => { setNote(''); Linking.openURL(`https://wa.me/?text=${encodeURIComponent(MESSAGE)}`).catch(() => setNote('WhatsApp did not open. Try Share the link.')) }
  return (
    <Screen gap={20}>
      <BackLink onPress={onBack} />
      <View style={{ alignItems: 'center', gap: 14, paddingVertical: 24 }}>
        <Circle icon="gift-outline" size={112} />
        <Text style={[styles.title, { fontSize: 28, textAlign: 'center' }]} accessibilityRole="header">Bring a friend</Text>
        <Text style={[styles.sub, { textAlign: 'center' }]}>Finishing SHS too? Send them Jamba.</Text>
      </View>
      <Button label="Share the link" icon="share-outline" onPress={share} />
      <Button variant="outline" label="Send on WhatsApp" icon="logo-whatsapp" onPress={whatsapp} />
      <Text selectable style={[styles.small, { textAlign: 'center' }]}>{SITE}</Text>
      <Notice tone="orange">{note}</Notice>
    </Screen>
  )
}
