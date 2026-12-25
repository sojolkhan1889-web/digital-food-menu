import { owner, policies, website } from './config'
import PrivacyPolicy from './PrivacyPolicy'
import RefundPolicy from './RefundPolicy'
import TermsPolicy from './TermsPolicy'

export default function Policy({ path }) {
  if (path === '/refund-policy') return <RefundPolicy />
  const isTerms = path === '/terms'

  return <article className="wrap section policy">
    <div className="kicker">PhoneMenu</div>
    <h1>{policies[path]}</h1>
    <div className="provider">
      <p><strong>Effective date</strong> · <time dateTime="2026-09-10">Sep 10, 2026</time></p>
      <p><strong>{isTerms ? 'Service provider' : 'Operator'}</strong> · {owner}, trading as PhoneMenu</p>
      <p><strong>Website</strong> · <a href={website}>{website}</a></p>
    </div>
    {isTerms ? <TermsPolicy /> : <PrivacyPolicy />}
    <a className="inline" href="/contact">Contact us</a>
  </article>
}
