import { useState } from 'react'
import {
  ArrowUpRight, CalendarCheck, Check, Cloud, Globe, MapPin, Users, ArrowRight,
  ChartNoAxesCombined, Star, Clock, DatabaseBackup,
} from 'lucide-react'
import { demo } from './config'

function Booking() {
  const [time, setTime] = useState('7:30 PM')
  const [guests, setGuests] = useState('2 guests')
  const [day, setDay] = useState('Friday')
  const [reserved, reserve] = useState(false)
  return <article className="benefit reverse">
    <div className="venue-photo">
      <img loading="lazy" src="/phone-menu/book.webp" alt="A table set for two with a reserved sign" />
      <div className="booking-sample">
        <div className="booking-title"><CalendarCheck />{reserved ? 'Restaurant panel' : 'Book a table'}<small>Demo</small></div>
        {reserved ? <p>{guests} · {day} · {time}</p> : <p className="booking-options">
          <Users size={17} />
          <select aria-label="Party size" value={guests} onChange={e => setGuests(e.target.value)}>
            {['1 guest', '2 guests', '3 guests', '4 guests', '5 guests', '6 guests'].map(size => <option key={size}>{size}</option>)}
          </select>
          <Clock size={17} />
          <select aria-label="Booking day" value={day} onChange={e => setDay(e.target.value)}>
            {['Friday', 'Saturday', 'Sunday'].map(name => <option key={name}>{name}</option>)}
          </select>
        </p>}
        {reserved ? <div className="booking-result" role="status"><Check /> Reservation received</div> :
          <div className="times">{['7:00 PM', '7:30 PM', '8:00 PM'].map(slot =>
            <button key={slot} aria-pressed={time === slot} onClick={() => setTime(slot)}>{slot}</button>)}</div>}
        <small>Sample deposit · $10 applied to your bill, retained for a missed booking.</small>
        <button className="feed-link" onClick={() => reserve(!reserved)}>
          {reserved ? 'Try another time' : 'Book demo table'} <ArrowRight size={17} />
        </button>
      </div>
    </div>
    <div className="benefit-text">
      <div className="kicker">Online reservations</div>
      <h2>Let guests book <em>while they browse.</em></h2>
      <p>Guests pick a party size and an available time right from your menu. Your team manages reservations in the restaurant panel.</p>
      <p>For busy nights, request an advance deposit. Show the amount and cancellation terms before guests confirm so they know what happens if they miss their booking.</p>
    </div>
  </article>
}

const reports = [
  { name: 'Sales', value: '$18,420', change: '+12%', bars: [29,38,34,46,40,58,48,66,59,79,67,93] },
  { name: 'Orders', value: '1,240', change: '+8%', bars: [42,38,45,60,58,51,68,76,78,72,84,90] },
  { name: 'Ad views', value: '26,800', change: '+21%', bars: [20,32,34,28,55,51,62,46,78,63,79,96] },
]
function Reports() {
  const [index, select] = useState(0)
  const report = reports[index]
  return <article className="benefit">
    <div className="reports-stage">
      <div className="report">
        <div className="booking-title"><ChartNoAxesCombined /> Monthly report <small>Sample</small></div>
        <div className="times">{reports.map(({ name }, i) =>
          <button key={name} aria-pressed={i === index} onClick={() => select(i)}>{name}</button>)}</div>
        <div className="report-value" aria-live="polite"><strong>{report.value}</strong><span>{report.change}</span></div>
        <small>December vs. November</small>
        <div className="bars" key={index} aria-label={report.name + ' from January to December'} role="img">
          {report.bars.map((height, i) => <div key={i}><i style={{ height: height + '%', animationDelay: i * 35 + 'ms' }} />{'JFMAMJJASOND'[i]}</div>)}
        </div>
        <div className="bestseller">
          <img src="/phone-menu/fries-thumb.webp" alt="" />
          <div><small>Best seller</small><b>Loaded fries</b></div>
          <span><Star fill="#ffb328" color="#ffb328" size={17} /> 4.9</span>
        </div>
      </div>
    </div>
    <div className="benefit-text">
      <div className="kicker">Cloud records &amp; reports</div>
      <h2>See what’s selling <em>from anywhere.</em></h2>
      <p>Open your restaurant panel to check sales, orders, payments and revenue, even when you’re away. Keep records in the cloud and download a backup whenever you need it.</p>
      <p>Generate monthly reports to compare growth, track ad performance, spot best sellers and read customer reviews.</p>
      <div className="data-flow"><Cloud />Cloud storage <ArrowRight /> <DatabaseBackup />Backups</div>
    </div>
  </article>
}

export default function Operations() {
  return <section className="wrap section benefits" id="features">
    <article className="benefit">
      <div className="venue-photo">
        <img loading="lazy" src="/phone-menu/venue.webp" alt="A warmly lit restaurant welcoming guests at dusk" />
        <a href={demo} className="venue-link" target="_blank" rel="noopener noreferrer">
          <Globe /><div><strong>Monkey Bhai</strong><small><MapPin size={15} /> Banani, Dhaka · Demo menu</small></div><ArrowUpRight />
        </a>
      </div>
      <div className="benefit-text">
        <div className="kicker">Your restaurant website</div>
        <h2>Open online <em>24/7.</em></h2>
        <p>Your 3D menu doubles as your website, with a free personal domain, logo and custom design. Share the link anywhere. Guests around the world can browse your food, follow you and get directions on Google Maps before they visit.</p>
        <p>Update prices, specials, discounts and availability in the panel. The same link and printed QR codes always lead to the latest menu.</p>
        <a className="inline" href={demo} target="_blank" rel="noopener noreferrer">Explore a live menu <ArrowUpRight /></a>
      </div>
    </article>
    <Booking />
    <Reports />
  </section>
}
