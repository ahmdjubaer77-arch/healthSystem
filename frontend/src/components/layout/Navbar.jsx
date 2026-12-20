import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Bell, ChevronDown, Globe2 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { getNotifications } from '../../services/api'
import Brand from './Brand'
import DesktopNav from './DesktopNav'
import MobileNav from './MobileNav'
import UserMenu from './UserMenu'
import GlobalSearch from './GlobalSearch'
import { useLanguage } from '../../context/LanguageContext'

function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0)
  const [notificationCountError, setNotificationCountError] = useState(false)
  const { isAuthenticated, user, logout, accessToken } = useAuth()
  const { language, toggleLanguage, t } = useLanguage()
  const { pathname, hash } = useLocation()
  const isHomePage = pathname === '/'

  useEffect(() => {
    let lastIsScrolled = window.scrollY > 12

    const handleScroll = () => {
      const nextIsScrolled = window.scrollY > 12
      if (nextIsScrolled === lastIsScrolled) return

      lastIsScrolled = nextIsScrolled
      setIsScrolled(nextIsScrolled)
    }

    handleScroll()
    window.addEventListener('scroll', handleScroll, { passive: true })

    return () => {
      window.removeEventListener('scroll', handleScroll)
    }
  }, [])

  useEffect(() => {
    setIsMobileMenuOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!accessToken) {
      setUnreadNotificationCount(0)
      setNotificationCountError(false)
      return undefined
    }

    let active = true
    const refreshNotificationCount = async () => {
      try {
        const inbox = await getNotifications(accessToken, { page: 1, limit: 1 })
        if (!active) return
        setUnreadNotificationCount(inbox.unreadCount)
        setNotificationCountError(false)
      } catch {
        if (active) setNotificationCountError(true)
      }
    }

    refreshNotificationCount()
    const intervalId = window.setInterval(refreshNotificationCount, 60_000)
    window.addEventListener('notification-inbox-updated', refreshNotificationCount)
    return () => {
      active = false
      window.clearInterval(intervalId)
      window.removeEventListener('notification-inbox-updated', refreshNotificationCount)
    }
  }, [accessToken])

  useEffect(() => {
    if (pathname !== '/' || hash !== '#quick-access') return undefined

    const scrollToSearch = () => {
      document.getElementById('quick-access')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
    const frame = window.requestAnimationFrame(() => window.requestAnimationFrame(scrollToSearch))
    const fallback = window.setTimeout(scrollToSearch, 160)

    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(fallback)
    }
  }, [hash, pathname])

  return (
    <header
      className={`navbar-shell sticky top-2 z-50 mx-auto w-[calc(100%-1.25rem)] max-w-[1440px] rounded-full sm:top-3 sm:w-[calc(100%-2rem)] ${isScrolled ? 'is-scrolled' : ''}${isHomePage ? ' navbar-home' : ''}`}
    >
      <nav
        className="navbar-layout grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-2 sm:gap-4 sm:px-5 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:px-6"
        aria-label="Main navigation"
      >
        <div className="navbar-leading col-start-1 row-start-1 min-w-0">
          <Brand />
        </div>
        <DesktopNav />
        <div className="navbar-profile-slot col-start-2 row-start-1 flex items-center justify-self-end gap-1.5 md:col-start-3 sm:gap-2">
          <MobileNav
            isOpen={isMobileMenuOpen}
            onToggle={() => setIsMobileMenuOpen((current) => !current)}
            isLoggedIn={isAuthenticated}
            user={user}
            onLogout={logout}
            className="navbar-mobile-nav"
          />
          <GlobalSearch />
          <button
            type="button"
            className="language-toggle navbar-desktop-language"
            onClick={toggleLanguage}
            aria-label={language === 'en' ? 'Switch language to Bangla' : 'Switch language to English'}
            lang={language === 'en' ? 'bn' : 'en'}
          >
            <Globe2 size={15} aria-hidden="true" />
            {language === 'en' ? 'EN' : 'বাং'}
            <ChevronDown size={14} aria-hidden="true" />
          </button>
          <Link
            to="/notifications"
            className="navbar-notification-button relative"
            aria-label={unreadNotificationCount
              ? `Notification center, ${unreadNotificationCount} unread`
              : t('notificationSettings', 'Notification center')}
            title={notificationCountError
              ? 'Notification count unavailable. Open the inbox to retry.'
              : t('notificationSettings', 'Notification center')}
          >
            <Bell size={17} aria-hidden="true" />
            {unreadNotificationCount > 0 && (
              <span className="absolute -right-1 -top-1 min-w-[1.05rem] rounded-full bg-rose-500 px-1 text-center text-[0.6rem] font-bold leading-[1.05rem] text-white">
                {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
              </span>
            )}
          </Link>
          <UserMenu
            user={isAuthenticated ? user : null}
            onLogout={logout}
            language={language}
            onToggleLanguage={toggleLanguage}
          />
        </div>
      </nav>
    </header>
  )
}

export default Navbar
