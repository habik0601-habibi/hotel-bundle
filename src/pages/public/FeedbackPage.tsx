// After check-out. Every guest, whatever they rated, gets both options:
// a public Google review and a private message to the owner.

import { MessageCircle, Star } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { findBooking } from '../../domain/bookings'
import { submitFeedback } from '../../domain/checkout'
import { act, useHotel } from '../../state/hotel'
import { Button, cx, inputCls } from '../../ui/kit'

const WORDS = ['', 'Poor', 'Not great', 'Okay', 'Good', 'Excellent']

export function FeedbackPage() {
  const { code = '' } = useParams()
  const b = useHotel((s) => findBooking(s, code))
  const given = useHotel((s) => (b ? s.feedback.some((f) => f.bookingId === b.id) : false))
  const settings = useHotel((s) => s.settings)
  const [rating, setRating] = useState(0)
  const [hover, setHover] = useState(0)
  const [comment, setComment] = useState('')

  if (!b) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-3xl font-semibold">We couldn't find booking {code}.</h1>
      </div>
    )
  }
  if (b.status !== 'checked_out') {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-3xl font-semibold">Feedback opens after check-out.</h1>
        <p className="mt-2 text-muted">If something isn't right during your stay, use "Something not right?" on your room QR page and the manager will help.</p>
        <Link to={`/booking/${b.code}`} className="mt-4 inline-block underline">
          Back to your booking
        </Link>
      </div>
    )
  }

  if (given) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-4xl font-semibold">Thank you, {b.guest.name.split(' ')[0]}.</h1>
        <p className="mt-2 text-muted">Your feedback went straight to the manager. If you'd like, you can also share your experience.</p>
        <div className="mx-auto mt-8 grid max-w-md gap-3">
          <a href={settings.googleReviewUrl} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 rounded-full bg-pine px-5 py-3 font-semibold text-snow">
            <Star size={18} /> Share on Google
          </a>
          <a
            href={`https://wa.me/${settings.ownerPhone}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-center gap-2 rounded-full border border-line bg-snow px-5 py-3 font-semibold"
          >
            <MessageCircle size={18} /> Message the owner privately
          </a>
        </div>
        <p className="mt-6 text-xs text-muted">Both options are open to every guest, whatever rating you gave.</p>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <h1 className="text-4xl font-semibold">How was your stay?</h1>
      <p className="mt-2 text-muted">
        {b.guest.name.split(' ')[0]}, thank you for staying at {settings.hotelName}. Your answer goes to the manager.
      </p>
      <div className="mt-8 flex gap-2" role="radiogroup" aria-label="Rating" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n} star${n > 1 ? 's' : ''}`}
            onMouseEnter={() => setHover(n)}
            onClick={() => setRating(n)}
            className="p-1"
          >
            <Star size={40} className={cx((hover || rating) >= n ? 'fill-lantern text-lantern' : 'text-slate/25')} />
          </button>
        ))}
      </div>
      <div className="mt-1 h-5 text-sm font-semibold text-walnut">{WORDS[hover || rating]}</div>
      <textarea className={`${inputCls} mt-4 min-h-32`} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="What did you like? What should we fix?" />
      <Button size="lg" className="mt-4" disabled={!rating} onClick={() => act((d) => submitFeedback(d, b.code, rating as 1 | 2 | 3 | 4 | 5, comment, Date.now()))}>
        Send feedback
      </Button>
    </div>
  )
}
