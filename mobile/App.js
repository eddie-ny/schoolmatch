import { useEffect, useState } from 'react'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { ActivityIndicator, BackHandler, View } from 'react-native'
import { AuthProvider, useAuth } from './src/AuthContext'
import { Login, MfaChallenge, Signup, Welcome } from './src/AuthScreens'
import Shell from './src/Shell'
import { colors } from './src/lib/constants'

function Root() {
  const { user, loading } = useAuth()
  const [view, setView] = useState('welcome')
  // Android's back button goes from sign-in or sign-up to the first page.
  useEffect(() => {
    if (user || view === 'welcome') return undefined
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setView('welcome'); return true })
    return () => sub.remove()
  }, [user, view])

  if (loading) {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.page }}><ActivityIndicator color={colors.orangeInk} /></View>
  }
  if (!user && view === 'signup') return <Signup onBack={() => setView('welcome')} goLogin={() => setView('login')} />
  if (!user && view === 'login') return <Login onBack={() => setView('welcome')} goSignup={() => setView('signup')} />
  if (!user) return <Welcome goLogin={() => setView('login')} goSignup={() => setView('signup')} />
  if (user.mfaPending) return <MfaChallenge />
  return <Shell />
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <Root />
        <StatusBar style="dark" />
      </AuthProvider>
    </SafeAreaProvider>
  )
}
