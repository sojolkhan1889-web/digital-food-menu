import { billingEmail, office, owner, policies, website } from './config'

const billingLink = <a href={'mailto:' + billingEmail}>{billingEmail}</a>
const websiteLink = <a href={website}>{website}</a>

export default function RefundPolicy() {
  return <article className="wrap section policy">
    <div className="kicker">PhoneMenu</div>
    <h1>{policies['/refund-policy']}</h1>
    <div className="provider">
      <p><strong>Effective date</strong> · <time dateTime="2026-09-10">Sep 10, 2026</time></p>
      <p><strong>Service provider</strong> · {owner}, trading as PhoneMenu</p>
      <p><strong>Website</strong> · {websiteLink}</p>
    </div>
    <p>This Refund &amp; Cancellation Policy explains how refunds, cancellations and billing disputes are handled for PhoneMenu's digital restaurant services. It applies together with our <a href="/terms">Terms &amp; Conditions</a>, the applicable restaurant service agreement and any campaign or purchase terms provided before confirmation.</p>

    <section id="payments">
      <h2>1. Who receives your payment?</h2>
      <p>PhoneMenu provides QR-based digital menus, restaurant management tools, order and payment recording, and optional advertising services.</p>
      <p><strong>Restaurant purchases.</strong> A customer pays the restaurant directly, using the restaurant's own cash, QR, online, wallet, card or POS payment arrangements. PhoneMenu may display payment instructions, transmit payment preferences or record verification information. It does not receive, hold or distribute the customer's food-order funds under this service model.</p>
      <p><strong>PhoneMenu service fees.</strong> Restaurants pay PhoneMenu for the platform services they have agreed to use, including any applicable usage-based fees, premium features or subscriptions.</p>
      <p><strong>Advertising fees.</strong> The per-order plan includes Notification Ads and More Offers Ads at no extra charge. Section 4 applies to any advertising purchases separately agreed under other plans.</p>
      <p>These are separate transactions. A refund for a restaurant purchase does not automatically cancel a PhoneMenu platform fee or advertising charge.</p>
    </section>

    <section id="food-orders">
      <h2>2. Customer food orders and restaurant payments</h2>
      <p>The restaurant is the seller of its food, beverages and related services. Requests concerning order cancellation, missing or incorrect items, food quality, duplicate customer payments, overpayment or a refund of a restaurant bill should be directed to that restaurant.</p>
      <p>Where a customer uses an external payment provider, the provider's applicable dispute and refund procedures may also be available. The restaurant is responsible for checking its own merchant records and arranging any refund that is owed. PhoneMenu can assist with available order or payment records and investigate errors in its own software, subject to privacy and access requirements.</p>
      <p>A payment submission, uploaded receipt or pending verification badge is not confirmation that the restaurant received the money. A payment marked verified reflects the available verification record. It is not a guarantee of final settlement by a bank or payment provider.</p>
      <p>Nothing in this policy excludes a remedy for a problem attributable to PhoneMenu itself or limits any non-waivable consumer rights.</p>
    </section>

    <section id="platform-fees">
      <h2>3. Restaurant platform fees and premium services</h2>
      <p>Usage-based Digital Menu (DGM) fees are calculated under the restaurant's agreed pricing and billing rules. For a session-based plan, a qualifying table QR session can incur a charge even if the customer does not complete a food purchase. The restaurant can review accrued fees, settlement periods and payment status in its panel.</p>
      <p>Correctly billed fees for qualifying usage and services already delivered are generally not refundable merely because a customer did not complete a purchase, restaurant sales were lower than expected or the restaurant subsequently stopped using the service.</p>
      <p>A restaurant may request a correction, credit or refund in situations such as the following.</p>
      <ul>
        <li>A duplicated PhoneMenu payment or an incorrectly duplicated billable session.</li>
        <li>An incorrect rate, amount, currency or billing calculation.</li>
        <li>A payment received by PhoneMenu for a purchased service that could not be delivered due to a problem for which PhoneMenu is responsible.</li>
        <li>An unused prepaid service amount that is refundable under the agreed purchase terms or applicable law.</li>
        <li>Any other circumstance in which a refund is required by applicable law.</li>
      </ul>
      <p>Where a recurring plan is offered, its billing frequency, renewal terms, cancellation method and any prepaid-period refund conditions must be disclosed at purchase. Cancellation stops future renewals or usage-based charges in accordance with those terms. Valid charges already incurred remain due. There is no automatic recurring subscription charge unless the restaurant separately agrees to the relevant payment authorization.</p>
    </section>

    <section id="advertising">
      <h2>4. Paid advertising campaigns</h2>
      <p>PhoneMenu advertising may include sponsored offers, promotional notifications and other available advertising placements. Prices, currency, campaign duration, budgets, delivery limits and any agreed commitments are presented before the restaurant confirms a purchase.</p>
      <p>Before a campaign begins, the restaurant may request cancellation through its panel or PhoneMenu support. Cancellation and the treatment of any uncommitted budget are determined by the accepted campaign terms and applicable law.</p>
      <p>Once a campaign has started, fees corresponding to correctly delivered advertising are generally not refundable. Impressions, offer views, reach, clicks, engagement and sales are different measures. Estimates are not guarantees of performance. Lower-than-expected engagement or sales does not by itself qualify a campaign for a refund.</p>
      <p>If a paid campaign is not delivered as agreed because of a PhoneMenu technical or operational failure, we will review the campaign records and undelivered portion. An appropriate remedy may include rescheduling, an account credit or a proportional refund. Where a monetary refund is legally required, it will not be replaced with credit without the customer's agreement. If a campaign is stopped for policy violations or requested by the advertiser after starting, any retained or refunded amount will be determined under the disclosed campaign terms and applicable law.</p>
    </section>

    <section id="request">
      <h2>5. How to request a refund or billing correction</h2>
      <p>For a payment made to PhoneMenu, contact {billingLink} or use the available Support function in your restaurant panel. Submit the request promptly after identifying the issue, without prejudice to any applicable statutory claim period.</p>
      <p>Please include the following details.</p>
      <ul>
        <li>Restaurant name, restaurant ID and account contact details.</li>
        <li>Relevant invoice, settlement reference, campaign ID or PhoneMenu transaction reference.</li>
        <li>The amount, currency and date of the disputed payment or charge.</li>
        <li>A brief explanation and any relevant supporting documentation.</li>
      </ul>
      <p>Do not provide payment passwords, PINs, one-time codes, full card numbers or card security codes. Any payment evidence should be limited to what is necessary to identify the transaction.</p>
      <p>For a payment made directly to a restaurant, contact that restaurant instead.</p>
    </section>

    <section id="processing">
      <h2>6. Review and refund processing</h2>
      <p>PhoneMenu will review its billing records, relevant payment evidence and the circumstances of a request. We may ask for additional information needed to resolve the issue. We will communicate the decision and, where approved, the refund amount or other resolution.</p>
      <p>Approved monetary refunds are normally returned to the original payment method or verified original payer, where practicable. If that is not possible, we will agree on a lawful alternative. Timing depends on the review, payment method and payment provider. Any mandatory refund deadline takes priority. We will not charge a refund processing fee where prohibited by law.</p>
      <p>A payment correction may instead remove an erroneous outstanding charge. Any valid unpaid balance is handled separately.</p>
    </section>

    <section id="cancellation">
      <h2>7. Disputed charges and service cancellation</h2>
      <p>Restaurants may dispute a billed amount and request an itemized explanation. Submitting a dispute does not automatically cancel unrelated, undisputed charges. PhoneMenu will not require a user to waive rights to contact their bank, payment provider or competent authority as a condition of requesting assistance.</p>
      <p>Restaurants may request closure of their PhoneMenu account. Account closure does not itself cancel valid fees already incurred. Any remaining prepaid amounts will be handled under this policy and the accepted plan terms. Data after closure is handled as described in our <a href="/privacy-policy">Privacy Policy</a>.</p>
    </section>

    <section id="rights">
      <h2>8. Local rights and policy changes</h2>
      <p>This policy provides a general international framework. Mandatory local refund, cancellation, withdrawal, consumer protection and payment dispute rights prevail where applicable. Specific local or service terms may provide additional rights.</p>
      <p>We may update this policy and will display its effective date. Material changes will be communicated as appropriate. They will not retrospectively remove rights or refund entitlements already accrued under an accepted purchase.</p>
    </section>

    <section id="contact">
      <h2>9. Contact us</h2>
      <p><strong>PhoneMenu</strong><br />{owner}<br />{office}</p>
      <p>Billing and support · {billingLink}<br />Website · {websiteLink}</p>
    </section>
  </article>
}
