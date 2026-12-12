import { Link } from 'react-router-dom'
import { PageTitle } from '../components/ui'

// Public page for deleting a Jamba account. Google Play asks for a web page like this for every app that has accounts.
// Matches supabase/step306_self_delete_account.sql: 7 days in the Trash, then erased; payment records are kept.
export default function DeleteAccount() {
  return (
    <div className="max-w-2xl space-y-6">
      <PageTitle title="Delete your Jamba account" sub="For the Jamba website and the Jamba app" />
      <section className="space-y-2">
        <h2 className="text-lg font-bold">How to delete it</h2>
        <p><b>In the app:</b> tap your profile circle, then Settings, then Delete account.</p>
        <p><b>On the website:</b> sign in, open <Link to="/settings" className="underline">Settings</Link>, then Delete account.</p>
        <p><b>Cannot sign in?</b> Email info@inbox.jambaconsult.com from the email address on your account and ask us to delete it. We may ask you to show that the account is yours.</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-bold">What happens</h2>
        <p>You are signed out on every device and cannot sign in again. For 7 days you can change your mind by contacting us. After 7 days your account is erased.</p>
        <p><b>Erased:</b> your name, email, phone number, date of birth, profile details, parent or guardian details, exam results and scores, saved programmes and uploaded documents.</p>
        <p><b>Kept:</b> payment records (plan, amount, date, Paystack reference and the name and email on the payment), for accounting and legal reasons; a protected (hashed) copy of your phone number, which stops repeat free trials; and a note that an account existed and when it was deleted, without your name or contact details.</p>
      </section>
    </div>
  )
}
