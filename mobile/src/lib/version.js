import { requireOptionalNativeModule } from 'expo'
import * as Application from 'expo-application'
import { expo } from '../../app.json'

// Which app this is, for the bottom of the You page: version and build, and when the code running now was published.
// Quick fixes change the date but not the build. In Expo Go the build number is Expo Go's own, so it says preview instead.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const read = (m) => { try { return typeof m === 'string' ? JSON.parse(m) : m || {} } catch { return {} } }

function publishedAt() {
  const updates = requireOptionalNativeModule('ExpoUpdates')
  const at = updates?.commitTime || read(updates?.manifestString).createdAt || read(requireOptionalNativeModule('ExponentConstants')?.manifest).createdAt
  const d = at ? new Date(at) : null
  return d && !Number.isNaN(d.getTime()) ? d : null
}

const installed = Application.applicationId === expo.android.package
const at = publishedAt()
export const VERSION = `Version ${installed ? Application.nativeApplicationVersion : expo.version} (${installed ? `build ${Application.nativeBuildVersion}` : 'preview'})`
export const UPDATED = at ? `Updated ${at.getDate()} ${MONTHS[at.getMonth()]} ${at.getFullYear()}, ${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}` : ''
