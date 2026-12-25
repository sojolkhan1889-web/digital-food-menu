import { billingEmail, orderFeeLimit, email, office, owner, website } from './config'

const generalContact = <a href={'mailto:' + email}>{email}</a>
const billingContact = <a href={'mailto:' + billingEmail}>{billingEmail}</a>

export default function TermsPolicy() {
  return <>
    <p>These Terms &amp; Conditions govern access to and use of PhoneMenu, including its digital menus, QR tools, restaurant management dashboards, enabled ordering and payment-record features, advertising services and related support. They are intended for both diners and restaurant business users. Additional service, plan, campaign or country-specific terms may apply where disclosed and agreed.</p>
    <section>
      <h2>1. About PhoneMenu and acceptance</h2>
      <p>“PhoneMenu”, “we”, “us” and “our” refer to the service provider identified above. “Restaurant” refers to an independent business using the platform. “Customer” or “diner” refers to a person browsing a restaurant menu or interacting with its services.</p>
      <p>By using the relevant service after these Terms are appropriately presented, you agree to the applicable Terms to the extent permitted by law. A person registering a restaurant account represents that they have the authority to accept the applicable business terms on behalf of that restaurant.</p>
      <p>Our <a href="/privacy-policy">Privacy Policy</a> describes personal information handling. Our <a href="/refund-policy">Refund &amp; Cancellation Policy</a> explains requests relating to payments made to PhoneMenu and payments made directly to restaurants. Agreement to these Terms is not consent to every optional data-processing or marketing activity.</p>
    </section>

    <section>
      <h2>2. Platform services</h2>
      <p>PhoneMenu offers a digital infrastructure service for restaurants, which may include the following:</p>
      <ul>
        <li>QR-based menus, table identifiers, menu discovery and price calculations.</li>
        <li>Restaurant dashboard, menu creation, publishing and management.</li>
        <li>DGM session recording, analytics and platform-fee settlement.</li>
        <li>Optional digital ordering, waiter or counter-order confirmation, customer payment method selection and restaurant-managed verification.</li>
        <li>Restaurant offers, follower features, promotional notifications and advertising campaigns.</li>
      </ul>
      <p>Availability depends on the restaurant's enabled features, plan, country, technical conditions and platform configuration. A feature described here is not necessarily available to every restaurant. Free functionality and premium functionality are governed by the applicable plan terms shown to the restaurant.</p>
    </section>

    <section>
      <h2>3. Restaurants are independent sellers</h2>
      <p>PhoneMenu provides the technology that enables restaurants to display their menus and manage interactions. It is not the seller, manufacturer or provider of the restaurant's food or beverages.</p>
      <p>The restaurant is responsible for its products, menu descriptions, prices, currency, applicable taxes, service charges, availability, allergen and dietary information, food safety, order acceptance and fulfilment, customer service and applicable licenses. Restaurant information should be accurate, current and lawfully displayed.</p>
      <p>Customers should check menu details and ask restaurant staff about allergens, dietary needs, prices and availability before ordering. The digital menu is not a guarantee that a product is available or suitable for a particular person.</p>
      <p>Nothing in these Terms removes PhoneMenu's obligations for its own services, representations or conduct or limits rights that cannot legally be excluded.</p>
    </section>

    <section>
      <h2>4. Customer menu use, orders and confirmation</h2>
      <p>Customers may browse a menu, calculate an estimated or final order total, select items or use the ordering features made available by a restaurant.</p>
      <p>Where a restaurant uses a waiter-confirmation or counter-order workflow, a digital confirmation records the relevant interaction and does not necessarily place a new order with the kitchen. Where digital ordering is enabled, order submission sends the customer's request to the restaurant for the applicable fulfilment process. Customers should review the items, amount and order mode before confirming and contact the restaurant if details are incorrect.</p>
      <p>An order placement or confirmation message is not a payment receipt. It does not by itself indicate that the restaurant has accepted, prepared or delivered the items. The restaurant's stated workflow and applicable order terms govern acceptance and fulfilment.</p>
      <p>Customers must not submit fictitious orders, false payment claims or information intended to interfere with a restaurant or another user.</p>
    </section>

    <section>
      <h2>5. Customer payment methods</h2>
      <p>A restaurant can enable payment options from the PhoneMenu Global Payment Methods system according to its country's available methods, the permissions granted to the restaurant and the restaurant's own payment setup. Available methods may include cash, merchant QR, online payment links, wallets or card/POS payments.</p>
      <p>A customer's selection communicates the intended payment method. For a method with a supported and enabled setup, PhoneMenu may display the restaurant's payment instructions or its external provider's payment page. Other methods can be completed with restaurant staff outside the platform.</p>
      <p>Food-order payments go directly to the restaurant using its own arrangements. PhoneMenu does not take custody of those funds or settle them to the restaurant under this service model. The restaurant is responsible for checking actual receipt, matching the relevant amount and reference, confirming the payment record and handling its refunds or disputes.</p>
      <p>A customer-supplied reference or image, a payment preference, or a pending verification status is not proof that money was received. A verified or collected record reflects the applicable restaurant-side verification. PhoneMenu may record or update these statuses but does not guarantee the finality of an external payment. Users must not submit card security codes, payment PINs or one-time credentials through manual payment forms.</p>
      <p>PhoneMenu's platform fees and any separately agreed service charges are business payments and are governed by Sections 7 and 8 and the <a href="/refund-policy">Refund &amp; Cancellation Policy</a>.</p>
    </section>

    <section>
      <h2>6. Restaurant accounts and responsibilities</h2>
      <p>Restaurant accounts must be registered using accurate information and used by authorized personnel. Restaurants are responsible for managing staff access, keeping credentials confidential, reviewing published menus, maintaining current merchant details and reporting suspicious activity promptly.</p>
      <p>Restaurants may only upload content they are entitled to use, and must comply with applicable food, tax, consumer, advertising, privacy and other regulatory requirements. They must not use another restaurant's QR code, brand, payment account or customer information without authorization.</p>
      <p>Where PhoneMenu processes personal information on a restaurant's behalf, the restaurant must provide appropriate notices, determine a lawful basis, respect individual rights and give lawful instructions. The relevant data processing terms apply. Restaurants must use customer information for legitimate and authorized purposes and must not misuse payment evidence, contact details or follower information.</p>
      <p>A restaurant is responsible for reconciling external customer payments and should maintain independent business records as appropriate.</p>
    </section>

    <section>
      <h2>7. Platform pricing, DGM usage and settlement</h2>
      <p>PhoneMenu may offer free access, usage-based services, premium features or other agreed paid plans. The restaurant's applicable pricing is displayed or agreed in advance, including the billable unit, currency, taxes where applicable, billing cycle and due dates. There is no universal fixed international tariff.</p>
      <p>On the per-order plan, the fee is under {orderFeeLimit} per order. PhoneMenu and each restaurant agree on the exact flat rate before activation. The rate does not depend on the value of the order.</p>
      <p>Under PhoneMenu's current session-based DGM model, where that model is the restaurant's agreed plan:</p>
      <ul>
        <li>A qualifying QR scan at a specific table starts a table-specific session and creates one billable DGM event.</li>
        <li>The session lasts 90 minutes. Additional scans and order confirmations within the same session do not themselves create additional billable DGM events.</li>
        <li>A qualifying scan after the session expires may start a new session and create a new billable DGM event.</li>
        <li>A session is a usage record, not necessarily a completed or paid food order. Charges do not require a completed food sale where the agreed plan is session-based.</li>
      </ul>
      <p>The agreed restaurant configuration and disclosed billing terms determine whether a session qualifies. Other pricing models, including subscriptions, may be offered separately and apply only if agreed.</p>
      <p>In a weekly settlement plan using the Saturday-to-Friday cycle, the restaurant's usage charges accrue during the period and payment is due by the date shown in the panel or invoice. Other agreed cycles, including monthly settlement, may be available. The restaurant may see in-progress, pending, overdue, submitted-for-verification and settled records as applicable. A payment marked submitted is not automatically settled.</p>
      <p>Restaurants must pay valid amounts owed in the agreed currency using the authorized PhoneMenu payment process. Any external provider fees, taxes or currency conversions are handled according to the applicable disclosed terms and law.</p>
      <p>We may change prices for future usage or renewals with appropriate notice, subject to agreed terms and applicable law. New prices do not retrospectively alter valid charges for already completed billing periods. Recurring payment authorization, where offered, requires separate agreement.</p>
    </section>

    <section>
      <h2>8. Advertising, promotional notifications and offers</h2>
      <p>PhoneMenu may offer sponsored placements, More Offers campaigns, promotional notifications and other advertising services. Restaurants must provide accurate, lawful and non-misleading content, clear offer conditions and a valid offer period. Sponsored placements may be identified as advertisements.</p>
      <p>Notification Ads and More Offers Ads are included at no extra charge on the per-order plan. For any separately agreed advertising services on other plans, prices may vary by country, currency, placement, package, duration, budget, delivery limits and availability. Restaurants can review the applicable amount and campaign parameters before confirming. Any specific delivery commitment must be stated in the accepted campaign terms.</p>
      <p>Estimated impressions, views, clicks, reach, engagement and sales are not guaranteed outcomes. Actual delivery and engagement depend on audience eligibility, user preferences, availability, campaign settings and technical conditions. PhoneMenu may review, reject, pause or remove unlawful, deceptive, infringing or otherwise inappropriate advertisements. Refunds for undelivered paid services are handled under our <a href="/refund-policy">Refund &amp; Cancellation Policy</a>.</p>
      <p>Where enabled, native restaurant notifications are intended for that restaurant's own eligible followers. Paid cross-restaurant notifications are intended for separately eligible, opted-in followers of other restaurants and exclude existing followers of the advertising restaurant, including overlapping followers. The two channels have independent usage limits. The current native free plan may allow up to five sending sessions in a Saturday-to-Friday week, subject to a maximum of one per day; actual entitlements and separately paid quotas are identified in the applicable panel settings. Marketing preferences and consent requirements override audience or quota availability.</p>
      <p>Restaurants must respect opt-outs, must not use the service for unsolicited or prohibited marketing, and must not attempt to circumvent audience restrictions or notification limits.</p>
    </section>

    <section>
      <h2>9. Acceptable use</h2>
      <p>Users must not:</p>
      <ul>
        <li>Access accounts, restaurants, QR sessions or information without authorization.</li>
        <li>Interfere with the service, introduce malicious code or manipulate usage, order, payment or advertising metrics.</li>
        <li>Submit fraudulent, misleading or unlawful content, impersonate others, or collect information without authority.</li>
        <li>Circumvent security, billing, consent, rate limits or platform feature permissions.</li>
        <li>Upload content that infringes rights, violates privacy or promotes unlawful or harmful activity.</li>
        <li>Use automation that disrupts the service or extracts non-public information without authorization.</li>
      </ul>
      <p>Lawful security research, interoperability, accessibility and other activities protected by applicable law are not restricted by this clause where restrictions would be unlawful.</p>
    </section>

    <section>
      <h2>10. Intellectual property and restaurant content</h2>
      <p>PhoneMenu and its licensors retain rights in the platform software, branding, designs and related materials. Subject to these Terms and the applicable service plan, restaurants receive a limited right to use the platform for their authorized business purposes.</p>
      <p>Restaurants retain ownership of their own logos, menus, photographs, product information and other submitted content. They grant PhoneMenu a limited, non-exclusive permission to host, format, display and distribute that content as needed to provide the requested services, publish menus and run approved campaigns. That permission lasts for the purposes and period required to provide the service, including appropriate wind-down or backup handling.</p>
      <p>Restaurants are responsible for obtaining necessary permissions for uploaded content. PhoneMenu may remove content where reasonably necessary to address infringement, illegal material or other violations. Contact {generalContact} to report an intellectual property or content concern.</p>
    </section>

    <section>
      <h2>11. Service availability, support and changes</h2>
      <p>We aim to provide a reliable platform but cannot guarantee uninterrupted availability. Maintenance, connectivity, device limitations, third-party services and events outside reasonable control may affect performance.</p>
      <p>We may maintain, improve, modify or discontinue features with appropriate notice where practicable and as required by applicable law or an agreed service commitment. We will handle material undelivered paid services under the applicable purchase and refund terms.</p>
      <p>For technical issues or account assistance, use {generalContact} or the available restaurant panel Support function. For billing questions, use {billingContact}. For food-order questions, contact the restaurant.</p>
    </section>

    <section>
      <h2>12. Suspension, termination and account closure</h2>
      <p>PhoneMenu may restrict or suspend access where reasonably necessary for security, fraud prevention, unlawful use, material contractual violations or unpaid fees under applicable agreed terms. Where appropriate, we will provide notice, an opportunity to resolve the issue and a way to contact support. Immediate action may be necessary for serious risks or legal obligations.</p>
      <p>Restaurants may request account closure or cancel their agreed service in accordance with the applicable plan terms. Valid accrued charges and any prepaid entitlements are handled under the <a href="/refund-policy">Refund &amp; Cancellation Policy</a>.</p>
      <p>Where feasible and permitted, restaurants may request an export of their authorized business data before closure or within the applicable closure period. Retention and deletion are handled under the <a href="/privacy-policy">Privacy Policy</a> and relevant data processing terms. Provisions concerning accrued charges, confidentiality, intellectual property, disputes and other obligations intended to survive continue as necessary.</p>
    </section>

    <section>
      <h2>13. Third-party services and liability</h2>
      <p>The platform may link to third-party websites, merchant QR apps, banks, payment providers and other services. Their respective terms and privacy notices govern their independent services. PhoneMenu is responsible for its own acts, omissions and service commitments to the extent required by applicable law.</p>
      <p>For business users, to the extent permitted by applicable law, neither party is responsible for indirect or consequential losses that were not reasonably foreseeable when the agreement was made. Any further business-specific liability cap, service-level commitment or allocation of risk must be set out in an agreed service contract.</p>
      <p>Nothing in these Terms excludes or limits liability for fraud, wilful misconduct, death or personal injury caused by negligence, or any other liability that cannot legally be excluded or limited. Nothing removes a customer's mandatory consumer remedies or rights.</p>
    </section>

    <section>
      <h2>14. Privacy and communications</h2>
      <p>Our <a href="/privacy-policy">Privacy Policy</a> explains the types of personal information handled by PhoneMenu, the relevant purposes, sharing, retention and privacy choices. Restaurants must also meet their own obligations when handling information through the platform.</p>
      <p>Operational messages, including service notices, payment reminders and order status updates, may be sent where relevant. Optional promotional communication is subject to the applicable marketing permissions and preferences. You may withdraw marketing consent or unsubscribe using the available controls.</p>
    </section>

    <section>
      <h2>15. Governing law, disputes and local rights</h2>
      <p>Please contact PhoneMenu support so we can try to resolve platform-related disputes. Contact the restaurant for restaurant-supplied goods and services. You are not required to give up a mandatory right to approach a court, regulatory authority, consumer protection body or payment provider.</p>
      <p>A separate signed agreement may specify the governing law, dispute forum and procedures for business disputes, subject to mandatory rules.</p>
      <p>Customers retain the protection of mandatory laws applicable to them, including any non-waivable rights available in their country of residence. Any country-specific terms supplement these Terms and prevail where mandatory local requirements conflict. If a provision is unenforceable, the remaining provisions continue to the extent permitted by law.</p>
    </section>

    <section>
      <h2>16. Changes and contact details</h2>
      <p>We may update these Terms from time to time. The current effective date will be displayed. We will give notice of material changes and seek fresh acceptance where required. Changes will not retrospectively take away accrued rights or alter accepted purchases without a lawful basis and appropriate agreement.</p>
      <p><strong>PhoneMenu</strong><br />{owner}<br />{office}</p>
      <p>General support · {generalContact}<br />Billing support · {billingContact}<br />Privacy contact · {generalContact}<br />Website · <a href={website}>{website}</a></p>
    </section>
  </>
}
