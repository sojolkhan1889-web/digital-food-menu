import { useEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import {
  ArrowLeft, ArrowRight, BellRing, Box, Check, ChevronRight, CreditCard, Minus,
  Monitor, Pause, Play, Plus, Printer, QrCode, ScanLine, ShoppingBag, Store, UserPlus,
} from 'lucide-react'
import { demo } from './config'

const scenes = [
  {
    image: 'join', icon: Store, label: 'Register', role: 'Restaurant owner',
    title: 'Give your menu a home online.',
    text: 'Register for free. Add your logo, dishes, prices and location in the restaurant panel. Publish once to put your 3D menu and restaurant website online.',
    caption: 'Menu published', detail: 'Website live · Available 24/7', next: 'Set up the tables',
  },
  {
    image: 'print', icon: QrCode, label: 'Set up', role: 'Restaurant owner',
    title: 'A QR code for every table.',
    text: 'Print the table codes PhoneMenu provides. Place each one on its matching table so the cashier knows exactly where every order belongs.',
    caption: 'Table 08', detail: 'Ready for guests', next: 'Welcome a guest',
  },
  {
    image: 'scan', icon: ScanLine, label: 'Scan', role: 'Guest at Table 08',
    title: 'One scan opens your menu.',
    text: 'A guest sits down and scans the table code with their phone camera. Your live menu opens in the browser with today’s prices, specials and 3D dishes.',
    caption: 'Table 08 connected', detail: 'No app download needed', next: 'Browse the menu',
  },
  {
    image: 'order', icon: ShoppingBag, label: 'Order', role: 'Guest at Table 08',
    title: 'Pick a dish and a way to pay.',
    text: 'Guests explore dishes in 3D, confirm their order and choose from the payment methods you accept. Payment comes after the meal.',
    caption: 'Table 08 · Guest menu', detail: 'Pay after dining', next: 'Confirm demo order',
  },
  {
    image: 'receive', icon: Monitor, label: 'Receive', role: 'Cashier · Restaurant panel',
    title: 'A new order lands on the tablet.',
    text: 'The cashier sees the table number, items and payment preference at the POS. Review the pending order and switch it to Preparing.',
    caption: 'New order #105', detail: 'Table 08 · Pending', next: 'Start preparing',
  },
  {
    image: 'prepare', icon: Printer, label: 'Kitchen', role: 'Cashier & kitchen',
    title: 'Send the ticket to the kitchen.',
    text: 'Print the receipt at the POS and pass the ticket to the chef. The kitchen prepares the food and your team serves Table 08.',
    caption: 'Order #105', detail: 'Preparing · Table 08', next: 'Print ticket & serve',
  },
  {
    image: 'pay', icon: CreditCard, label: 'Payment', role: 'Cashier · After the meal',
    title: 'Collect payment at the POS.',
    text: 'Guests pay your restaurant directly. Check receipt through your own cash, card, wallet or QR setup, then record the payment in PhoneMenu.',
    caption: 'Meal served', detail: 'Table 08 · Payment due', next: 'Record payment',
  },
  {
    image: 'follow', icon: UserPlus, label: 'Follow', role: 'Guest · After checkout',
    title: 'Stay connected after dinner.',
    text: 'Your guest taps Follow on the menu and opts in to offers. Next time you launch a special, a notification can take them straight back to that dish.',
    caption: 'Order #105 · Paid', detail: 'Payment saved in the cloud', next: 'Try the offer feed',
  },
]

function OrderDetails({ index, qty, setQty, method, setMethod, show }) {
  const total = '$' + (qty * 12 + 5).toFixed(2)
  if (index === 1 || index === 2) {
    return <a className="tour-qr" href={demo} target="_blank" rel="noopener noreferrer">
      <QRCodeSVG value={demo} size={74} />
      Scan or tap to try the live menu <ChevronRight size={18} />
    </a>
  }
  if (index < 3 || index === 7) return null
  return <div className="order-example">
    <div className="order-line">
      <b>{qty} × Grilled chicken</b>
      {index === 3 && <div className="quantity">
        <button disabled={qty <= 1} aria-label="Remove one" onClick={() => setQty(qty - 1)}><Minus /></button>
        <button disabled={qty >= 20} aria-label="Add one" onClick={() => setQty(qty + 1)}><Plus /></button>
      </div>}
    </div>
    <div className="order-line">1 × Caesar salad <strong>{total} total</strong></div>
    {index === 3 ? <div className="order-line">
      <button className="inline" onClick={() => show('model')}><Box /> 3D sample</button>
      <select value={method} onChange={e => setMethod(e.target.value)} aria-label="Payment method">
        {['Card', 'Cash', 'Wallet', 'QR code'].map(name => <option key={name}>{name}</option>)}
      </select>
    </div> : <div className="order-line">Payment method <b>{method}</b></div>}
  </div>
}

export default function Tour({ index, setIndex, playing, setPlaying, show, follow }) {
  const [qty, setQty] = useState(1)
  const [method, setMethod] = useState('Card')
  const panel = useRef(null)
  const scene = scenes[index]
  const last = index === scenes.length - 1

  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => {
      if (last) setPlaying(false)
      else setIndex(index + 1)
    }, 7000)
    return () => clearTimeout(timer)
  }, [playing, index, last, setIndex, setPlaying])

  useEffect(() => {
    if (!('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) setPlaying(false)
    })
    observer.observe(panel.current.querySelector('.scene'))
    return () => observer.disconnect()
  }, [setPlaying])

  function toggleTour() {
    if (!playing) {
      if (last) setIndex(0)
      panel.current.querySelector('.scene').scrollIntoView({ block: 'start' })
    }
    setPlaying(!playing)
  }

  function jump(i) {
    setPlaying(false)
    setIndex(i)
  }

  function next() {
    if (last) {
      setPlaying(false)
      follow()
      location.hash = 'social'
    } else jump(index + 1)
  }

  return <section className="wrap section tour" id="how-it-works" ref={panel}>
    <div className="tour-head">
      <div><div className="kicker">How it works</div>
        <h2>A night at <em>Table 08.</em></h2>
      </div>
      <button className="btn light" onClick={toggleTour}>{playing ? <Pause /> : <Play fill="currentColor" />}
        {playing ? 'Pause tour' : last ? 'Replay tour' : 'Play tour'}
      </button>
    </div>
    <div className="route" role="group" aria-label="Tour steps">
      {scenes.map(({ label, icon: Icon }, i) =>
        <button key={label} aria-current={index === i ? 'step' : undefined}
          className={i < index ? 'past' : ''} onClick={() => jump(i)}>
          <span>{i < index ? <Check /> : <Icon />}</span>{label}
        </button>)}
    </div>
    <div className="scene">
      <div className="scene-photo">
        <img key={scene.image} src={'/phone-menu/' + scene.image + '.webp'} alt="" />
        <div className="scene-note" key={scene.caption}>
          <span>{index === 4 ? <BellRing /> : <scene.icon />}</span>
          <div><strong>{scene.caption}</strong><small>{index === 7 ? method + ' · ' : ''}{scene.detail}</small></div>
        </div>
        <button className="scene-play" onClick={toggleTour} aria-label={playing ? 'Pause slideshow' : 'Play slideshow'}>
          {playing ? <Pause size={18} /> : <Play size={18} fill="currentColor" />}
        </button>
        {playing && <div key={index} className="timer" />}
      </div>
      <div className="scene-body">
        <div className="scene-copy" key={index} aria-live={playing ? 'off' : 'polite'}>
          <div className="kicker">0{index + 1} / 08　 {scene.role}</div>
          <h3>{scene.title}</h3>
          <p>{scene.text}</p>
        </div>
        <div onFocus={() => setPlaying(false)} onPointerDown={() => setPlaying(false)}>
          <OrderDetails {...{ index, qty, setQty, method, setMethod, show }} />
        </div>
        <div className="scene-nav">
          <button className="circle" disabled={!index} onClick={() => jump(index - 1)} aria-label="Previous scene"><ArrowLeft /></button>
          <button className="btn orange" onClick={next}>{scene.next} <ArrowRight /></button>
        </div>
        <small>Interactive demo · Sample orders and payments</small>
      </div>
    </div>
  </section>
}
