import { useEffect, useState } from 'react'
import {
  ArrowRight, BellRing, CalendarDays, Check, ChevronRight, Heart, MapPin,
  Megaphone, Share2, Star, Users, Utensils,
} from 'lucide-react'
import { demo, orderFeeLimit } from './config'

const offers = [
  { image: 'pizza-night', restaurant: 'Monkey Bhai', area: 'Banani', title: '20% off pizza night', terms: 'Friday · 6–10 PM · Dine-in', likes: 284, shares: 46, rating: '4.9', reviews: 127 },
  { image: 'biryani', restaurant: 'Spice Lounge', area: 'Gulshan', title: 'Two biryanis for one', terms: 'Saturday · 12–3 PM · Dine-in', likes: 193, shares: 32, rating: '4.8', reviews: 98 },
]
const channels = [
  {
    label: 'Your followers', icon: Users, title: 'Turn a first visit into a second.',
    text: 'A guest can follow you from your menu or an offer. Send a new special to followers who opt in. One tap on the notification opens that exact offer in your menu.',
  },
  {
    label: 'Notification Ads', icon: BellRing, title: 'Reach people who haven’t visited yet.',
    text: 'Book a daily or weekly slot to reach opted-in diners who follow other restaurants. Your campaign can reach thousands of people across the network, depending on the eligible audience.',
  },
  {
    label: 'More Offers Ads', icon: Megaphone, title: 'Get discovered near mealtime.',
    text: 'Feature your restaurant alongside nearby specials in More Offers. Diners browsing other menus can compare discounts, ratings, likes and shares, then open your menu or follow you.',
  },
]

export default function Discovery({ followed, setFollowed }) {
  const [channel, setChannel] = useState(0)
  const [slot, setSlot] = useState('Daily')
  const [selected, setSelected] = useState(0)
  const [liked, setLiked] = useState([false, false])
  const [notice, setNotice] = useState(false)
  const [feedback, setFeedback] = useState('')
  const offer = offers[selected]
  const current = channels[channel]
  const other = offers[1 - selected]

  useEffect(() => {
    function openSharedOffer() {
      const index = offers.findIndex(item => location.hash === '#offer-' + item.image)
      if (index === -1) return
      setSelected(index)
      setChannel(2)
      setNotice(false)
      document.querySelector('.feed-stage').scrollIntoView({ block: 'center' })
    }
    openSharedOffer()
    window.addEventListener('hashchange', openSharedOffer)
    return () => window.removeEventListener('hashchange', openSharedOffer)
  }, [])

  function choose(i) {
    setChannel(i)
    setSelected(0)
    setNotice(false)
    setFeedback('')
  }

  async function share() {
    const url = location.origin + '/#offer-' + offer.image
    try {
      if (navigator.share) await navigator.share({ title: offer.title + ' · PhoneMenu demo', url })
      else {
        await navigator.clipboard.writeText(url)
        setFeedback('Sample offer link copied')
      }
    } catch (error) {
      if (error.name !== 'AbortError') setFeedback(url)
    }
  }

  function toggleFollow() {
    setFollowed(followed.map((value, i) => i === selected ? !value : value))
    setFeedback('')
  }

  return <section className="discovery" id="social">
    <div className="wrap section">
      <div className="kicker">The PhoneMenu food network</div>
      <h2>Stay in their feed. <em>Bring them back.</em></h2>
      <p className="discovery-intro">Every day, thousands of diners explore menus across our partner restaurants. More Offers puts nearby specials in one feed, where people can find your dishes, share them with friends and follow you for the next one.</p>
      <div className="discovery-layout">
        <div>
          <div className="channel-list" role="group" aria-label="Explore promotions">
            {channels.map(({ label, icon: Icon }, i) =>
              <button key={label} aria-pressed={i === channel} onClick={() => choose(i)}>
                <Icon />{label}<ChevronRight />
              </button>)}
          </div>
          <div className="channel-copy" key={channel}>
            <h3>{current.title}</h3><p>{current.text}</p>
            {channel === 1 && <div className="slots">
              {['Daily', 'Weekly'].map(value => <button key={value} aria-pressed={slot === value} onClick={() => {
                setSlot(value)
                setNotice(false)
              }}><CalendarDays size={17} />{value}</button>)}
            </div>}
            {channel !== 2 && <button className="btn orange" onClick={() => {
              if (channel === 0) setFollowed([true, followed[1]])
              if (matchMedia('(max-width: 800px)').matches) {
                document.querySelector('.feed-stage').scrollIntoView({ block: 'center' })
              }
              setNotice(true)
              setFeedback('')
            }}>{channel === 0 ? 'Preview follower alert' : 'Preview ' + slot.toLowerCase() + ' ad'} <ArrowRight /></button>}
          </div>
        </div>
        <div className="feed-stage">
          <div className="feed">
            <div className="feed-title"><Utensils />{channel === 2 ? 'More Offers' : 'Offer preview'}<small>Demo</small></div>
            {channel === 2 && <div className="feed-picks">{offers.map((item, i) =>
              <button key={item.area} aria-pressed={i === selected} onClick={() => {
                setSelected(i)
                setFeedback('')
              }}><img src={'/phone-menu/' + item.image + '.webp'} alt="" />{item.area}</button>)}</div>}
            {notice ? <div className="alert-preview">
              <div className="phone-time">6:30</div>
              <button onClick={() => setNotice(false)}>
                <span><img src="/phone-menu/fork-p.png" alt="" /> PhoneMenu · {channel === 1 ? slot + ' ad' : 'Following'}</span>
                <strong>Monkey Bhai · {offer.title}</strong>
                <span>Open offer <ArrowRight size={16} /></span>
              </button>
            </div> : <div key={offer.image} className="feed-content">
              <div className="feed-venue">
                <div><strong>{offer.restaurant}</strong><small><MapPin size={14} /> {offer.area} · Dhaka</small></div>
                <button aria-pressed={followed[selected]} onClick={toggleFollow}>{followed[selected] ? '✓ Following' : '+ Follow'}</button>
              </div>
              <div className="feed-photo"><img src={'/phone-menu/' + offer.image + '.webp'} alt={offer.title} loading="lazy" />
                <div><strong>{offer.title}</strong><span>{offer.terms}</span></div>
              </div>
              <div className="reactions">
                <button aria-label="Like this offer" aria-pressed={liked[selected]} onClick={() => setLiked(liked.map((v, i) => i === selected ? !v : v))}>
                  <Heart fill={liked[selected] ? 'currentColor' : 'none'} />{offer.likes + Number(liked[selected])}
                </button>
                <button aria-label="Share offer" onClick={share}><Share2 />{offer.shares}</button>
                <span><Star fill="#ffb328" color="#ffb328" />{offer.rating} ({offer.reviews})</span>
              </div>
              {selected === 0 && <a className="feed-link" href={demo} target="_blank" rel="noopener noreferrer">Visit demo menu <ArrowRight size={18} /></a>}
              {channel === 2 && <button className="also-nearby" onClick={() => {
                setSelected(1 - selected)
                setFeedback('')
              }}>
                <img src={'/phone-menu/' + other.image + '.webp'} alt="" />
                <span><small>{other.restaurant} · {other.rating} ★</small><strong>{other.title}</strong></span>
                <ChevronRight size={18} />
              </button>}
              <small role="status">{feedback || 'Sample offers and engagement'}</small>
            </div>}
          </div>
        </div>
      </div>
      <div className="included"><Check />Both ad channels are included in your flat fee of less than {orderFeeLimit} per order. No extra ad spend.</div>
    </div>
  </section>
}
