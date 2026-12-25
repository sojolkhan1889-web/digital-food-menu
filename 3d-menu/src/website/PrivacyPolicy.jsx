import { email, office, owner, website } from './config'

const generalContact = <a href={'mailto:' + email}>{email}</a>

export default function PrivacyPolicy() {
  return <>
    <p>PhoneMenu is a QR-based digital restaurant menu and management platform. This Privacy Policy explains how personal information is handled when you visit our website, scan a restaurant's QR code, use its digital menu, place or confirm an order, submit payment information, follow a restaurant, receive offers, manage a restaurant account or contact us.</p>
    <p>The features described here may differ by restaurant, country and plan.</p>
    <section>
      <h2>1. Who is responsible for your information?</h2>
      <p>PhoneMenu operates the platform and is responsible for personal information it processes for its own purposes, including account administration, platform billing, security, support and its advertising and analytics operations.</p>
      <p>A restaurant is normally responsible for the personal information it uses to sell food, fulfil orders, manage its customer relationships, collect and verify its own payments and comply with its own obligations. PhoneMenu may process order, menu management and payment-record information on the restaurant's instructions to provide those services.</p>
      <p>Responsibility depends on the actual activity and applicable law. Where PhoneMenu acts as a processor or service provider, the applicable data processing agreement and the restaurant's instructions govern that processing. Restaurants may have separate privacy notices. For information handled by a restaurant for its own purposes, contact that restaurant. PhoneMenu will assist with requests concerning information it processes on the restaurant's behalf, as appropriate.</p>
      <p>Operator contact details are provided in Section 12.</p>
    </section>

    <section>
      <h2>2. Information we collect and its sources</h2>
      <p>Depending on the features you use, we may receive the following types of information from you, a restaurant or your device's interactions with the platform.</p>
      <ul>
        <li><strong>Restaurant account and business information:</strong> Restaurant and owner or authorized staff names, business contact details, account identifiers, country, location, preferred language, credentials, role permissions, menu configuration and business profile details.</li>
        <li><strong>Digital menu interactions:</strong> Restaurant and table QR identifiers, session identifiers, language choice, menu items selected, portions, add-ons, timestamps, waiter-confirmation actions and other events needed to display menus, calculate charges or operate enabled features.</li>
        <li><strong>Orders and customer-provided information:</strong> Order IDs, table or service mode, selected food, amounts, order status and any contact details or special requests you choose or are required to provide for an enabled ordering service.</li>
        <li><strong>Payment-related records:</strong> Selected payment method, amount, currency, merchant and transaction references, payment submission time, verification status and, where a restaurant requests manual verification, a payment account identifier or receipt image that you submit. This may also include a restaurant's platform-fee and advertising billing references.</li>
        <li><strong>Follow, offers and advertising activity:</strong> Restaurant follow or unfollow status, marketing choices, notification subscription identifiers or push tokens, campaign impressions, offer openings, clicks, reactions, shares and attribution events.</li>
        <li><strong>Device and technical information:</strong> IP address, device and browser characteristics, language settings, session or storage identifiers, error reports, access logs and security events. Approximate region may be derived from network or restaurant context where needed.</li>
        <li><strong>Support and communications:</strong> Messages, issue reports, attachments, account requests and information needed to resolve disputes.</li>
      </ul>
      <p>A QR scan can create a table session without a named customer account. We do not require every menu visitor to create a personal profile. If you provide optional information, please limit it to what is necessary. We do not request payment PINs, one-time verification codes, full card details, or card security codes through PhoneMenu's manual payment-submission forms.</p>
      <p>You may be unable to use an optional feature if information necessary to operate it is not provided. Information about a restaurant may also be supplied by its authorized representatives or generated from platform activity.</p>
    </section>

    <section>
      <h2>3. Why we use the information</h2>
      <p>We process information to:</p>
      <ul>
        <li>Operate digital menus, table-specific QR sessions, order workflows, enabled payment instructions and transaction records.</li>
        <li>Manage restaurant accounts, authentication, access permissions, service eligibility, service fees, settlements and support.</li>
        <li>Send necessary operational messages, such as order updates, verification status, billing reminders or security notices.</li>
        <li>Display and measure sponsored offers and deliver promotional notifications according to applicable permissions.</li>
        <li>Understand platform performance, improve usability and reliability, investigate errors and maintain aggregate statistics.</li>
        <li>Prevent fraud, abuse, unauthorized access, duplicate charges and inappropriate use.</li>
        <li>Resolve billing and other disputes, maintain necessary business records and comply with applicable obligations.</li>
      </ul>
      <p>Where data protection law requires a legal basis, the applicable basis depends on the activity. For example, we use information necessary to perform a contract with you or take requested pre-contractual steps; pursue legitimate interests such as maintaining secure, reliable services, preventing abuse and administering a business account, balanced against individual rights; comply with applicable legal obligations; or rely on consent for processing that requires consent, including certain advertising, notifications and optional tracking activities. When acting solely on a restaurant's instructions, the restaurant determines the appropriate purpose and basis for that processing.</p>
      <p>We do not treat acceptance of this Privacy Policy as blanket consent to optional marketing or tracking. Consent can be withdrawn without affecting processing that was lawful before withdrawal.</p>
    </section>

    <section>
      <h2>4. Customer payments and verification</h2>
      <p>For food orders, the customer pays the restaurant directly using its existing payment arrangements. PhoneMenu does not take custody of those funds under the current service model. A restaurant may enable a payment category or provider, display merchant payment instructions or ask for evidence of an external payment. The restaurant checks the payment against its own records.</p>
      <p>PhoneMenu may store the selected payment method, submitted reference, optional supporting evidence and verification record to support the restaurant's workflow. A payment provider or bank may process additional information independently under its own privacy notice. A QR image or external payment link may take you to a third-party application or website.</p>
      <p>Restaurant payments to PhoneMenu for platform fees or advertising are separate from customer food-order payments. Payment evidence for those fees may be reviewed by authorized PhoneMenu personnel.</p>
    </section>

    <section>
      <h2>5. Cookies, session storage and advertising choices</h2>
      <p>The platform may use cookies, local storage and similar browser technologies to maintain sessions, remember preferences, support security, keep accounts signed in where applicable and operate enabled features. Optional analytics or advertising technologies are used subject to applicable notice and permission requirements.</p>
      <p>Where consent is required, non-essential technologies must not be activated before the relevant choice has been made. You can manage optional choices through available in-service controls and your browser settings, or contact {generalContact} for help. Disabling essential storage may limit functions such as authentication or the continuity of a menu session. Browser settings alone may not remove a server-side follow or notification subscription.</p>
      <p>When you choose to follow a restaurant, PhoneMenu may use follow information to help it share offers with its own eligible audience. Paid sponsored promotions may also be shown or sent across participating restaurants based on applicable campaign rules, audience eligibility and relevant advertising preferences. Paid cross-restaurant notifications are intended for separately eligible, opted-in followers of other restaurants and exclude existing followers of the advertising restaurant. Following a restaurant does not by itself authorize unrelated marketing.</p>
      <p>Advertising reports may include aggregated impressions, clicks, offer views and engagement. Promoted offers may be selected by factors such as the restaurant, region, campaign schedule, follow relationships, delivery limits and available preferences. These signals may be used to personalize advertising. Advertisers receive campaign reporting; individual customer payment evidence is not provided to unrelated advertisers for advertising purposes.</p>
      <p>You can unfollow restaurants, unsubscribe from promotional messages, change available consent or advertising settings and revoke push access through your browser or device. Necessary service messages may continue independently of marketing preferences. Contact us if you cannot locate the relevant control.</p>
    </section>

    <section>
      <h2>6. When information is shared</h2>
      <p>We disclose information only as appropriate for the purposes described in this notice, including to:</p>
      <ul>
        <li>The restaurant concerned and its authorized personnel, for relevant orders, table sessions, customer support and payment verification.</li>
        <li>PhoneMenu personnel and authorized service providers that operate hosting, databases, storage, communications, notifications, analytics, security, billing or customer support, subject to applicable confidentiality and data protection requirements.</li>
        <li>The applicable bank, wallet, payment provider or billing service when needed for the relevant transaction, verification or dispute.</li>
        <li>Professional advisers, competent authorities or other parties when reasonably necessary for legal obligations, protection of rights, safety, fraud prevention or dispute resolution.</li>
        <li>A successor or prospective successor in connection with a lawful corporate transaction, subject to appropriate safeguards.</li>
      </ul>
      <p>We may share anonymous or aggregated information that does not reasonably identify a person. Contact {generalContact} for any additional sharing, advertising or transfer choices that apply in your region. Third-party websites and services have their own policies.</p>
    </section>

    <section>
      <h2>7. International processing</h2>
      <p>PhoneMenu may be accessed from many countries. Information may be stored and processed in the countries where PhoneMenu, its authorized service providers or the relevant restaurant operate.</p>
      <p>Where cross-border data transfers are subject to specific requirements, PhoneMenu will use the legally appropriate transfer mechanism and safeguards, such as an applicable adequacy decision, approved contractual terms or another permitted mechanism. Contact us to learn which safeguards apply to your information and how to obtain information about them.</p>
    </section>

    <section>
      <h2>8. How long information is retained</h2>
      <p>We retain personal information only for as long as needed for the purpose for which it is processed, taking into account applicable laws, restaurant instructions, contractual requirements and the need to protect or resolve legitimate claims.</p>
      <ul>
        <li><strong>Restaurant account, menu and profile records:</strong> During the active service relationship and a reasonable account-closure or export period. Routine data is then deleted or anonymized, subject to relevant exceptions.</li>
        <li><strong>Order and payment records:</strong> For the period required for order administration, reconciliation, the restaurant's documented instructions and relevant recordkeeping or dispute obligations.</li>
        <li><strong>Platform billing and settlement records:</strong> For applicable accounting, tax, audit, payment reconciliation and claims periods.</li>
        <li><strong>Payment evidence and support attachments:</strong> Only while necessary for verification, investigation, support or a related obligation. Avoid collecting unnecessary personal or financial information.</li>
        <li><strong>Marketing subscriptions and preferences:</strong> While the subscription or consent remains relevant, with limited suppression records retained as necessary to respect opt-outs and demonstrate choices.</li>
        <li><strong>Advertising and analytics records:</strong> For campaign reporting, measurement, investigation and operational needs, with anonymization or deletion when identifying information is no longer necessary.</li>
        <li><strong>Security logs and backups:</strong> For defined security, recovery and backup lifecycle periods. Information in restricted backups is removed through normal expiry or applicable deletion processes.</li>
      </ul>
      <p>After account closure, we apply the account-closure and export criteria described above. Legal holds, required business records and valid restaurant instructions may require limited retention beyond that period. We will protect retained information and restrict its use to the relevant purpose.</p>
    </section>

    <section>
      <h2>9. Security and children's privacy</h2>
      <p>We use appropriate technical and organizational safeguards designed to protect personal information, taking into account its sensitivity and associated risks. No system is entirely free from security risk. Please protect your account credentials and let us know promptly if you suspect unauthorized access or a payment-related error.</p>
      <p>The restaurant management service is intended for authorized business users. A public restaurant menu may be viewed by people of different ages, but PhoneMenu does not intend to collect children's personal information for marketing or other purposes without the permissions required by applicable law. If you believe a child's information has been collected inappropriately, contact us so that we can assess and address it.</p>
    </section>

    <section>
      <h2>10. Your privacy rights</h2>
      <p>Depending on where you live and the law that applies, you may have rights to access or obtain a copy of personal information, correct inaccurate information, request deletion, restrict or object to certain processing, receive information in a portable format or withdraw consent. Certain jurisdictions also provide rights to opt out of sale, sharing or targeted advertising, limit certain uses of sensitive data, appeal a decision on a privacy request or use an authorized agent.</p>
      <p>To exercise a right, contact {generalContact}. We may verify your identity and authority using proportionate methods before acting. We will respond within the time required by applicable law and explain any relevant exception. You can also complain to the competent privacy or data protection authority.</p>
      <p>When the relevant information is controlled by a restaurant, contact that restaurant directly. We will assist as required by our role and applicable law. We do not penalize users for exercising legally protected privacy rights. Where applicable, regional notices explain additional rights, procedures and preference-signal handling.</p>
    </section>

    <section>
      <h2>11. Changes to this policy</h2>
      <p>We may revise this notice as our services, practices or requirements change. The effective date identifies the current version. We will provide additional notice or obtain a new consent when required. Material changes will not silently expand previously granted marketing consent.</p>
    </section>

    <section>
      <h2>12. Contact us</h2>
      <p>For questions about personal information or to exercise a privacy right, contact:</p>
      <p><strong>PhoneMenu</strong><br />{owner}<br />{office}</p>
      <p>Privacy contact · {generalContact}<br />Website · <a href={website}>{website}</a></p>
    </section>
  </>
}
