import { useEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import {
  ArrowRight, ArrowUpRight, BadgeCheck, Box, Check,
  CircleCheck, ClipboardList, Copy, CreditCard, Mail, MapPin, Menu,
  MessageCircle, Pause, Play, QrCode,
  ShoppingBag, Smartphone, Sparkles, Store, Users, X,
} from 'lucide-react'
import { billingEmail, company, demo, email, office, orderFeeLimit, owner, phone, policies, whatsapp } from './config'
import Policy from './Policy'
import Tour from './Tour'
import Discovery from './Discovery'
import Operations from './Operations'
import './site.css'
import './story.css'

const year = new Date().getFullYear()

const external = { target: '_blank', rel: 'noopener noreferrer' }
const nav = [['/', 'Home'], ['/#how-it-works', 'How it works'], ['/#social', 'Social offers'], ['/#features', 'Features'], ['/pricing', 'Pricing'], ['/contact', 'Contact']]

function Brand() {
  return <a className="brand" href="/" aria-label="Phone Menu home">
    <img src="/phone-menu/mark.svg" width="42" height="42" alt="" />
    <span>Phone<b>Menu</b></span>
  </a>
}

function Header({ path }) {
  const [open, toggle] = useState(false)
  const [active, select] = useState(path || '/')
  const trigger = useRef(null)
  useEffect(() => {
    if (path) return
    function scroll() {
      const section = ['features', 'social', 'how-it-works'].find(id => document.getElementById(id)?.getBoundingClientRect().top <= 150)
      select(section ? '/#' + section : '/')
    }
    scroll()
    window.addEventListener('scroll', scroll, { passive: true })
    return () => window.removeEventListener('scroll', scroll)
  }, [path])
  return <header onKeyDown={e => {
    if (e.key === 'Escape') { toggle(false); trigger.current.focus() }
  }} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) toggle(false) }}>
    <div className="wrap top">
      <Brand />
      <nav id="main-nav" className={open ? 'open' : ''} aria-label="Main">
        {nav.map(([link, name]) => <a key={link} href={link} onClick={() => toggle(false)} aria-current={active === link ? 'location' : undefined}>{name}</a>)}
      </nav>
      <a className="btn dark start" href={whatsapp} {...external}>Get started free <ArrowUpRight /></a>
      <button className="toggle" ref={trigger} aria-label="Toggle navigation" aria-expanded={open} aria-controls="main-nav" onClick={() => toggle(!open)}>{open ? <X /> : <Menu />}</button>
    </div>
  </header>
}

function Footer() {
  return <>
    <footer><div className="wrap">
      <div className="columns">
        <div><Brand /><p>Digital menus, table orders and a way to stay in touch with your guests.</p></div>
        <div><h3>Explore</h3>{nav.map(([link, name]) => <a key={link} href={link}>{name}</a>)}</div>
        <div><h3>Policies</h3>{Object.entries(policies).map(([link, name]) => <a key={link} href={link}>{name}</a>)}</div>
        <div><h3>Contact {company}</h3>
          <a href={'mailto:' + email}>{email}</a>
          <a href={'mailto:' + billingEmail}>Billing &amp; support<br />{billingEmail}</a>
          <a href={whatsapp} {...external}>{phone} (WhatsApp)</a>
          <address>{office}</address>
        </div>
      </div>
      <div className="copyright">© {year} {company}. All rights reserved.</div>
    </div></footer>
    <a className="whatsapp" href={whatsapp} {...external} aria-label="Chat with Phone Menu on WhatsApp" title="Chat on WhatsApp">
      <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
        <path fillRule="evenodd" d="M16 2a14 14 0 0 0-12.1 21L2 30.3l7.5-2A14 14 0 1 0 16 2Zm0 2.5a11.5 11.5 0 1 1-6.2 21L5.5 27l1.2-4.5A11.5 11.5 0 0 1 16 4.5Z"/>
        <path d="M12 9.3c-.3-.6-.6-.6-1-.6H10c-.5 0-2.2 1.5-2.2 3.7 0 2.3 1.7 4.5 2 4.8 2 2.9 5 5.5 8.5 6.2 2.2.5 4.6-.4 5.1-2 .2-.7.3-1.5.1-1.7-.2-.3-3.6-2-4-2s-.5.2-.8.5l-1.4 1.6c-.3.3-.5.3-.9.1-1.9-.8-4.1-2.8-5-4.4-.2-.4-.1-.6.2-.9l1.1-1.4c.2-.3.2-.6.1-.9Z"/>
      </svg>
    </a>
  </>
}

function FriesPreview() {
  const [paused, setPaused] = useState(false)

  function tilt(event) {
    const stage = event.currentTarget
    const bounds = stage.getBoundingClientRect()
    const x = (event.clientX - bounds.left) / bounds.width - 0.5
    const y = (event.clientY - bounds.top) / bounds.height - 0.5
    stage.style.setProperty('--yaw', x * 24 + 'deg')
    stage.style.setProperty('--pitch', -y * 20 + 'deg')
  }

  function reset(event) {
    event.currentTarget.style.removeProperty('--yaw')
    event.currentTarget.style.removeProperty('--pitch')
  }

  return <>
    <h2 id="dialog-title">Loaded fries</h2>
    <div className="fries-stage" data-paused={paused}
      onPointerMove={tilt} onPointerLeave={reset} onPointerCancel={reset} onPointerUp={reset}>
      <div className="fries-tilt">
        <div className="fries-float">
          <img src="/phone-menu/loaded-fries.png" width="1254" height="1254"
            alt="Loaded fries with melted cheese, beef, bacon and green onions" />
        </div>
      </div>
      <button className="motion-toggle" onClick={() => setPaused(!paused)}
        aria-label={paused ? 'Resume animation' : 'Pause animation'}>
        {paused ? <Play size={18} /> : <Pause size={18} />}
      </button>
    </div>
  </>
}

function Modal({ mode, close }) {
  const ref = useRef(null)
  const [copied, setCopied] = useState('')
  const password = 'password123'
  useEffect(() => {
    const el = ref.current
    el.showModal()
    return () => el.close()
  }, [])
  async function copy() {
    try {
      await navigator.clipboard.writeText(password)
      setCopied('Copied')
    } catch { setCopied('Select the password to copy it manually.') }
  }
  return <dialog aria-labelledby="dialog-title" ref={ref} onCancel={close} onClick={e => { if (e.target === ref.current) close() }}>
    <div className="dialog-inner">
      <button className="close" onClick={close} aria-label="Close"><X /></button>
      <div className="kicker">{mode === 'model' ? '3D food view' : 'Monkey Bhai'}</div>
      {mode === 'model' ? <>
        <FriesPreview />
        <a className="btn orange" href={demo} {...external}>Open live menu <ArrowUpRight /></a>
      </> : <>
        <h2 id="dialog-title">Try the live demo</h2>
        <p>Browse the menu as a guest, then see how the restaurant manages orders.</p>
        <a className="btn orange" href={demo} {...external}><Smartphone /> Customer menu <ArrowUpRight /></a>
        <a className="btn dark" href={demo + 'admin'} {...external}><Store /> Restaurant panel <ArrowUpRight /></a>
        <div className="password">Demo password <code>{password}</code><button onClick={copy} aria-label="Copy demo password">{copied === 'Copied' ? <Check /> : <Copy />}</button></div>
        <small role="status">{copied || 'Use the demo account only. Please leave personal information out.'}</small>
      </>}
    </div>
  </dialog>
}

function Hero({ show }) {
  return <section className="hero">
    <div className="wrap intro">
      <div className="pitch">
        <span className="eyebrow"><Sparkles size={16} /> All-in-one restaurant platform</span>
        <h1>Bring your<br /><em>menu to life.</em>
          <svg viewBox="0 0 220 19" className="stroke" aria-hidden="true"><path d="M3 16Q97 -7 216 10Q123 4 3 16" fill="currentColor" stroke="currentColor" strokeWidth="3" strokeLinejoin="round"/></svg>
        </h1>
        <p>Turn your 3D menu into a website where guests book tables, order food and follow your restaurant for the next special.</p>
        <div className="actions">
          <button className="btn orange" onClick={() => show('demo')}>Try live demo <ArrowUpRight /></button>
          <a href="#how-it-works" className="btn light"><Play size={17} fill="currentColor" /> How it works</a>
        </div>
        <div className="perks"><span><CircleCheck /> Free registration</span><span><CircleCheck /> No monthly fee</span></div>
      </div>
      <div className="art">
        <div className="halo" />
        <button className="product" aria-label="Explore loaded fries in 3D" onClick={() => show('model')}>
          <img src="/phone-menu/hero.webp?v=a3762760" width="1200" height="1200" fetchPriority="high" alt="Smash burger popping out of a digital restaurant menu" />
        </button>
        <button className="rotate" onClick={() => show('model')} aria-label="Open 3D food preview">
          <span>View in 3D</span>
          <svg width="80" height="65" viewBox="0 0 80 65" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M65 4C78 51 30 43 41 24S68 55 6 55M17 45 5 55 18 62"/>
          </svg>
        </button>
        <a className="qr" href={demo} {...external} aria-label="Scan or open the demo menu">
          <QRCodeSVG value={demo} level="M" fgColor="#191815" />
          <span>Scan me!</span>
        </a>
        <div className="toast"><span><ShoppingBag /></span><div><strong>New order!</strong><small>Table 04 · Just now</small></div><BadgeCheck /></div>
      </div>
    </div>
  </section>
}

const highlights = [
  [QrCode, 'QR ordering', 'Scan, browse and order', '#f95616', '#fff0e8'],
  [Box, '3D food view', 'See the details', '#7f55d9', '#f3eeff'],
  [ClipboardList, 'Order management', 'From table to kitchen', '#13885c', '#e5f8ed'],
  [Users, 'Social offers', 'Grow your following', '#e84668', '#ffebef'],
]
function Highlights({ show, openStep }) {
  return <div className="wrap highlights">{highlights.map(([Icon, name, text, color, background], i) =>
    <button key={name} onClick={() => {
      if (i === 1) show('model')
      else if (i === 3) location.hash = 'social'
      else {
        openStep(i === 2 ? 4 : 2)
        location.hash = 'how-it-works'
      }
    }}>
      <span style={{ color, background }}><Icon /></span>
      <div><strong>{name}</strong><small>{text}</small></div>
    </button>)}
  </div>
}

function Pricing() {
  return <section className="wrap section pricing">
    <div className="kicker">Pricing</div>
    <h1>One flat fee <em>per order.</em></h1>
    <p>Registration is free. The per-order plan has no monthly subscription and takes no percentage of the bill.</p>
    <div className="plan">
      <div><h2><small>Less than</small> {orderFeeLimit}</h2>
        <strong>per order</strong>
        <p>Your actual cost is less than {orderFeeLimit} per order. We agree on the exact rate with your restaurant before activation. The fee stays the same for every order, regardless of the bill total.</p>
        <a className="btn orange" href={whatsapp} {...external}>Get started free <ArrowUpRight /></a>
      </div>
      <div><h3>Included with Phone Menu</h3>
        {['Personal domain, logo and menu design', 'Restaurant website and table QR codes', '3D food view and live menu updates', 'Order and payment management', 'Online bookings and optional deposits', 'Follower updates and Notification Ads', 'More Offers Ads', 'Cloud backups and monthly reports'].map(item => <p key={item}><Check /> {item}</p>)}
      </div>
    </div>
    <h3>How does session billing work?</h3>
    <p>The price above applies to the per-order plan. If your restaurant agrees to session billing, the rate in your agreement applies to each qualifying table QR session, even if the guest does not complete a purchase. You can review fees and settlement periods in your panel.</p>
    <h3>How much do ads cost?</h3>
    <p>Notification Ads and More Offers Ads are included in your per-order fee at no extra cost. Choose a daily or weekly notification slot, or promote a special in the More Offers feed. Availability and audience size vary.</p>
    <h3>What does the software fee cover?</h3>
    <p>The restaurant pays Phone Menu for using the platform. Guests pay the restaurant separately for food. See our <a href="/refund-policy">Refund &amp; Cancellation Policy</a> for billing help.</p>
    <a className="inline" href="/contact">Discuss pricing <ArrowRight /></a>
  </section>
}

function Contact() {
  return <section className="wrap section contact">
    <div className="kicker">Contact us</div>
    <h1>Talk to <em>Phone Menu.</em></h1>
    <p>Tell us your restaurant name and city to start registration, discuss a campaign or get help with your account.</p>
    <div className="contact-options">
      <a href={whatsapp} {...external}><MessageCircle /><h3>WhatsApp</h3>{phone}<ArrowUpRight /></a>
      <a href={'mailto:' + email}><Mail /><h3>General enquiries</h3>{email}<ArrowUpRight /></a>
      <a href={'mailto:' + billingEmail}><CreditCard /><h3>Billing &amp; support</h3>{billingEmail}<ArrowUpRight /></a>
      <a href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(office)} {...external}><MapPin /><h3>Bangladesh office</h3><b>Owner · {owner}</b><br />{office}<ArrowUpRight /></a>
    </div>
  </section>
}

function Home({ show }) {
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  function openStep(step) {
    setPlaying(false)
    setIndex(step)
  }
  const [followed, setFollowed] = useState([false, false])
  return <>
    <Hero show={show} />
    <Highlights show={show} openStep={openStep} />
    <Tour {...{ index, setIndex, playing, setPlaying, show }} follow={() => setFollowed([true, followed[1]])} />
    <Discovery followed={followed} setFollowed={setFollowed} />
    <Operations />
    <section className="wrap section ending">
      <div className="kicker">Free registration</div>
      <h2>Less than {orderFeeLimit} per order.</h2>
      <p>Your flat rate includes the website, 3D menu, bookings, POS tools, reports and both ad channels. We agree on your rate before activation.</p>
      <div className="actions"><a href="/pricing" className="btn orange">See pricing <ArrowRight /></a>
        <button className="btn light" onClick={() => show('demo')}>Try both demos <ArrowUpRight /></button></div>
    </section>
  </>
}

export default function Site({ path }) {
  const [mode, show] = useState(null)
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({behavior: 'instant'})
    if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return
      entry.target.classList.add('appear')
      observer.unobserve(entry.target)
    }))
    document.querySelectorAll('.tour, .discovery-layout, .benefit, .ending').forEach(item => observer.observe(item))
    return () => observer.disconnect()
  }, [])
  return <>
    <Header path={path} />
    <main>{policies[path] ? <Policy path={path} /> : path === '/pricing' ? <Pricing /> : path === '/contact' ? <Contact /> : <Home show={show} />}</main>
    <Footer />
    {mode && <Modal mode={mode} close={() => show(null)} />}
  </>
}
