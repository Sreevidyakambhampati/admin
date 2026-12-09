import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate, RouterProvider, useRouteError, Link } from 'react-router-dom'
import { Compass, ShieldAlert } from 'lucide-react'
import { RequireAuth, useAuth } from './auth/AuthContext'
import { AppLayout, Page } from './components/layout/AppLayout'
import { EmptyState, ErrorState, PageLoading } from './components/ui/Feedback'
import { Button } from './components/ui/Button'
import { Login, Verify, ForgotPassword, ResetPassword } from './pages/auth/AuthPages'

const Overview = lazy(() => import('./pages/Overview'))
const Profile = lazy(() => import('./pages/content/Profile'))
const AboutJourney = lazy(() => import('./pages/content/AboutJourney'))
const PublicService = lazy(() => import('./pages/content/PublicService'))
const Events = lazy(() => import('./pages/content/Events'))
const EventForm = lazy(() => import('./pages/content/EventForm'))
const Updates = lazy(() => import('./pages/content/Updates'))
const UpdateEditor = lazy(() => import('./pages/content/UpdateEditor'))
const Gallery = lazy(() => import('./pages/content/Gallery'))
const Enquiries = lazy(() => import('./pages/engagement/Enquiries'))
const Appointments = lazy(() => import('./pages/engagement/Appointments'))
const Publish = lazy(() => import('./pages/engagement/Publish'))
const History = lazy(() => import('./pages/engagement/History').then((m) => ({ default: m.History })))
const HistoryDetail = lazy(() => import('./pages/engagement/History').then((m) => ({ default: m.HistoryDetail })))
const SocialAccounts = lazy(() => import('./pages/engagement/SocialAccounts'))
const Settings = lazy(() => import('./pages/system/Settings'))
const Admins = lazy(() => import('./pages/system/Admins'))

const s = (el) => <Suspense fallback={<PageLoading />}>{el}</Suspense>

function RequirePerm({ perm, children }) {
  const { can } = useAuth()
  if (can(perm)) return children
  return <Page><EmptyState icon={ShieldAlert} title="You don’t have access to this page" message="Ask a Super Admin if you need it." action={<Button to="/">Back to overview</Button>} /></Page>
}

function NotFound() {
  return <Page><EmptyState icon={Compass} title="Page not found" message="The page you’re looking for doesn’t exist or was moved." action={<Button variant="primary" to="/">Go to overview</Button>} /></Page>
}

function RouteError() {
  const err = useRouteError()
  const chunk = /dynamically imported module|Importing a module script failed/i.test(err?.message || '')
  return (
    <div className="grid min-h-dvh place-items-center p-6">
      <div className="panel max-w-md">
        <ErrorState title={chunk ? 'A new version is available' : 'Something went wrong'} message={chunk ? 'Reload the page to continue.' : err?.message || 'Unexpected error.'} onRetry={() => window.location.reload()} />
        <p className="pb-6 text-center"><Link to="/" className="text-[12px] font-semibold text-maroon">Back to overview</Link></p>
      </div>
    </div>
  )
}

const router = createBrowserRouter([
  { path: '/login', element: <Login />, errorElement: <RouteError /> },
  { path: '/login/verify', element: <Verify />, errorElement: <RouteError /> },
  { path: '/forgot-password', element: <ForgotPassword />, errorElement: <RouteError /> },
  { path: '/reset-password', element: <ResetPassword />, errorElement: <RouteError /> },
  {
    path: '/',
    element: <RequireAuth><AppLayout /></RequireAuth>,
    errorElement: <RouteError />,
    children: [
      { index: true, element: s(<Overview />) },
      { path: 'profile', element: s(<Profile />) },
      { path: 'about', element: s(<AboutJourney />) },
      { path: 'public-service', element: s(<PublicService />) },
      { path: 'events', element: s(<Events />) },
      { path: 'events/new', element: s(<EventForm />) },
      { path: 'events/:id', element: s(<EventForm />) },
      { path: 'updates', element: s(<Updates />) },
      { path: 'updates/new', element: s(<UpdateEditor />) },
      { path: 'updates/:id', element: s(<UpdateEditor />) },
      { path: 'gallery', element: s(<Gallery />) },
      { path: 'enquiries', element: s(<Enquiries />) },
      { path: 'enquiries/:id', element: s(<Enquiries />) },
      { path: 'appointments', element: <RequirePerm perm="manageAppointments">{s(<Appointments />)}</RequirePerm> },
      { path: 'social', element: <Navigate to="/social/publish" replace /> },
      { path: 'social/publish', element: s(<Publish />) },
      { path: 'social/history', element: s(<History />) },
      { path: 'social/history/:id', element: s(<HistoryDetail />) },
      { path: 'social/accounts', element: s(<SocialAccounts />) },
      { path: 'settings', element: <RequirePerm perm="manageSettings">{s(<Settings />)}</RequirePerm> },
      { path: 'admins', element: <RequirePerm perm="manageAdmins">{s(<Admins />)}</RequirePerm> },
      { path: '*', element: <NotFound /> },
    ],
  },
])

export default function App() {
  return <RouterProvider router={router} />
}
