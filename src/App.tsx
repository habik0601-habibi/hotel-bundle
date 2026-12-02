import { Suspense, useEffect, type ReactNode } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router'
import { PinGate } from './ui/chrome'
import { Shell } from './pages/Shell'
import { StaffShell } from './pages/StaffShell'
import { HomePage } from './pages/public/HomePage'
import { ProductPage } from './pages/product/ProductPage'
import { RoomTypePage } from './pages/public/RoomTypePage'
import { BookPage } from './pages/public/BookPage'
import { BookingPage } from './pages/public/BookingPage'
import { MyBookingPage } from './pages/public/MyBookingPage'
import { ToursPage } from './pages/public/ToursPage'
import { PrecheckinPage } from './pages/public/PrecheckinPage'
import { DeskPage } from './pages/desk/DeskPage'
import { StayPage } from './pages/stay/StayPage'
import { StaffBoard } from './pages/staff/StaffBoard'
import { FeedbackPage } from './pages/public/FeedbackPage'
import { OwnerLayout } from './pages/owner/OwnerLayout'
import { CapturePage } from './pages/owner/CapturePage'

function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center">
      <h1 className="text-4xl font-semibold">This page doesn't exist.</h1>
      <Link to="/aurora" className="mt-4 inline-block font-semibold text-pine underline">
        Go to the hotel home page
      </Link>
    </div>
  )
}

function ScrollToHash() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' })
    else window.scrollTo(0, 0)
  }, [pathname, hash])
  return null
}

const staff = (role: 'reception' | 'staff' | 'owner', title: string, el: ReactNode) => (
  <PinGate role={role}>
    <StaffShell title={title}>{el}</StaffShell>
  </PinGate>
)

export function App() {
  return (
    <Suspense fallback={null}>
      <ScrollToHash />
      <Routes>
        <Route path="/" element={<ProductPage />} />
        <Route path="/aurora" element={<Shell overlay><HomePage /></Shell>} />
        <Route path="/rooms/:typeId" element={<Shell><RoomTypePage /></Shell>} />
        <Route path="/tours/:sceneId?" element={<Shell><ToursPage /></Shell>} />
        <Route path="/book" element={<Shell><BookPage /></Shell>} />
        <Route path="/booking/:code" element={<Shell><BookingPage /></Shell>} />
        <Route path="/my-booking" element={<Shell><MyBookingPage /></Shell>} />
        <Route path="/checkin/:code" element={<Shell><PrecheckinPage /></Shell>} />
        <Route path="/feedback/:code" element={<Shell><FeedbackPage /></Shell>} />
        <Route path="/stay/:token" element={<StayPage />} />
        <Route path="/desk" element={staff('reception', 'Reception', <DeskPage />)} />
        <Route path="/staff" element={staff('staff', 'Staff board', <StaffBoard />)} />
        <Route path="/capture" element={<PinGate role="owner"><CapturePage /></PinGate>} />
        <Route path="/owner/*" element={staff('owner', 'Owner dashboard', <OwnerLayout />)} />
        <Route path="*" element={<Shell><NotFound /></Shell>} />
      </Routes>
    </Suspense>
  )
}

