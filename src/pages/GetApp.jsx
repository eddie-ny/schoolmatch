import { PageTitle } from '../components/ui'
import { isIphone } from '../lib/device'

// Android app download from the website (owner, 15 Dec 2026). Android only: iPhones cannot install apps from a website.
// /download/jamba.apk is a redirect in vercel.json to the newest APK on the repo's GitHub Releases.
const APK = '/download/jamba.apk'

export default function GetApp() {
  const iphone = isIphone()
  return (
    <div className="max-w-2xl space-y-6">
      <PageTitle title="Get the Jamba app" sub="For Android phones. Same account as the website." />

      {iphone ? (
        <section className="card space-y-2">
          <h2 className="text-lg font-bold">On an iPhone?</h2>
          <p>The iPhone app is not ready yet. iPhones can only install apps from the App Store, so you cannot download it here. Keep using this website in Safari: everything works the same.</p>
        </section>
      ) : (
        <section className="card space-y-3">
          <a href={APK} className="btn btn-orange w-full sm:w-auto" download>Download for Android</a>
          <p className="text-sm text-neutral-700 bg-brand-green-soft rounded-xl p-3"><b>Good to know:</b> the button opens a page on <b>github.com</b>, where the Jamba app file is kept. This is not an ad. Stay on it: the file <b>jamba.apk</b> starts downloading by itself.</p>
          <p className="text-sm text-neutral-600">Open this page on your Android phone and tap the button. On a computer, the file downloads to the computer, so use your phone instead.</p>
        </section>
      )}

      {!iphone && (
        <section className="space-y-2">
          <h2 className="text-lg font-bold">How to install it</h2>
          <ol className="list-decimal pl-5 space-y-1">
            <li>Tap <b>Download for Android</b>. A github.com page opens and the download starts. If your phone warns that the file may be harmful, tap <b>Download anyway</b>.</li>
            <li>When it finishes, tap <b>Open</b> (or find <b>jamba.apk</b> in your Downloads).</li>
            <li>If your phone says it cannot install apps from this source, tap <b>Settings</b>, turn on <b>Allow from this source</b>, then go back.</li>
            <li>Tap <b>Install</b>, then <b>Open</b>. Sign in with your Jamba email and password.</li>
          </ol>
          <p className="text-sm text-neutral-600">The app is not on Google Play yet. Only download it from jambaconsult.com.</p>
        </section>
      )}
    </div>
  )
}
