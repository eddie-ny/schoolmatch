import { Linking, Text, View } from 'react-native'
import { BackLink, Card, Fold, Screen, Title, Wide, styles } from './ui'

// Same contact details as the website's Contact us page.
export function ContactPage({ onBack }) {
  const open = (url) => () => Linking.openURL(url)
  return (
    <Screen>
      <BackLink onPress={onBack} />
      <Title title="Talk to us" />
      <View style={{ gap: 12 }}>
        <Wide icon="logo-whatsapp" tone="green" title="WhatsApp" sub="Chat with the Jamba team" onPress={open('https://wa.me/233205658716')} />
        <Wide icon="call-outline" tone="green" title="Call" sub="+233 20 565 8716" onPress={open('tel:+233205658716')} />
        <Wide icon="mail-outline" tone="green" title="Email" sub="info@inbox.jambaconsult.com" onPress={open('mailto:info@inbox.jambaconsult.com')} />
        <Wide icon="flag-outline" title="Report a problem" sub="Something wrong or broken" onPress={open('mailto:info@inbox.jambaconsult.com?subject=Problem%20report')} />
      </View>
      <Fold title="Get a faster answer">
        <Card>
          {['Tell us the email you signed up with.', 'For a payment, send the payment reference from your Paystack receipt.', 'For a school or programme, send its name.'].map((x) => <Text key={x} style={styles.body}>{x}</Text>)}
        </Card>
      </Fold>
    </Screen>
  )
}
