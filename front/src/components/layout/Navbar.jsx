import { assetUrl } from "../../services/api";
import { useState, useEffect } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { authAPI } from "../../services/api";

export default function Navbar() {
  const { user, logout, updateUser } = useAuth();
  const navigate = useNavigate();
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showFab, setShowFab] = useState(true);
  const [lastScroll, setLastScroll] = useState(0);

  const handleLogout = () => {
    setShowLogoutModal(false);
    logout();
    setTimeout(() => navigate("/"), 0);
  };

  useEffect(() => {
    const handleScroll = () => {
      const current = window.scrollY;
      if (current < 10) {
        setShowFab(true);
      } else if (current > lastScroll) {
        setShowFab(false);
      } else {
        setShowFab(true);
      }
      setLastScroll(current);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [lastScroll]);

  const handleCreateEvent = async () => {
    try {
      if (user?.role === 'organizer') {
        navigate('/organizer/create-event');
        return;
      }
      if (['superadmin', 'developer', 'coordinator'].includes(user?.role) || user?.adminRoles?.length) {
        navigate('/admin/events');
        return;
      }
      const res = await authAPI.switchRole();
      localStorage.setItem("token", res.data.token);
      updateUser(res.data.user);
      navigate("/organizer/create-event");
    } catch (err) {
      console.error("switchRole error:", err);
      navigate("/login", { state: { redirectTo: "/organizer/create-event" } });
    }
  };

  const navLinkClass = ({ isActive }) =>
    `text-lg font-medium pb-1 transition-colors ${isActive ? "text-orange font-bold border-b-2 border-orange" : "text-judge-gray"}`;

  return (
    <>
      <nav className="navbar">
        <div className="navbar-inner">
          <Link to={user ? "/events" : "/"} className="navbar-logo">
            UniPulse
          </Link>

          <div className={`navbar-links ${menuOpen ? 'open' : ''}`}>
            {user && (
              <>
                <NavLink to="/" className={navLinkClass} onClick={() => setMenuOpen(false)}>Home</NavLink>
                <NavLink to="/events" className={navLinkClass} onClick={() => setMenuOpen(false)}>Events</NavLink>
                <NavLink to="/friends" className={navLinkClass} onClick={() => setMenuOpen(false)}>Community</NavLink>
                <NavLink to="/upcoming" className={navLinkClass} onClick={() => setMenuOpen(false)}>Upcoming</NavLink>
                <NavLink to="/history" className={navLinkClass} onClick={() => setMenuOpen(false)}>History</NavLink>
                <NavLink to="/scan-qr" className={navLinkClass} onClick={() => setMenuOpen(false)}>Check in</NavLink>
              </>
            )}
            {!user && (
              <>
                <NavLink to="/" onClick={() => setMenuOpen(false)} style={({ isActive }) => ({ fontWeight: isActive ? 700 : 500, color: isActive ? "var(--orange)" : "var(--judge-gray)" })}>Home</NavLink>
                <NavLink to="/events" onClick={() => setMenuOpen(false)} style={({ isActive }) => ({ fontWeight: isActive ? 700 : 500, color: isActive ? "var(--orange)" : "var(--judge-gray)" })}>Events</NavLink>
                <NavLink to="/friends" onClick={() => setMenuOpen(false)} style={({ isActive }) => ({ fontWeight: isActive ? 700 : 500, color: isActive ? "var(--orange)" : "var(--judge-gray)" })}>Community</NavLink>
                <NavLink to="/about" onClick={() => setMenuOpen(false)} style={({ isActive }) => ({ fontWeight: isActive ? 700 : 500, color: isActive ? "var(--orange)" : "var(--judge-gray)" })}>About</NavLink>
              </>
            )}
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <>
                <button onClick={handleCreateEvent} className="btn btn-primary btn-small nav-create-btn">
                  Create Event
                </button>
                <Link to="/profile" className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full border-2 border-orange bg-orange text-white flex items-center justify-center text-base font-bold overflow-hidden">
                    {user.avatar ? (
                      <img src={assetUrl(user.avatar)} alt="" className="w-full h-full object-cover" />
                    ) : (
                      user.fullName?.charAt(0) || user.username?.charAt(0)
                    )}
                  </div>
                  <span className="navbar-user-name">{user.fullName || user.username}</span>
                </Link>
                <button onClick={() => setShowLogoutModal(true)} className="btn btn-outlined btn-small hidden md:inline-flex">
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-outlined btn-small">Log in</Link>
                <Link to="/register" className="btn btn-primary btn-small">Register</Link>
              </>
            )}
            <button className="navbar-hamburger" onClick={() => setMenuOpen(!menuOpen)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#333" strokeWidth="2" strokeLinecap="round">
                {menuOpen ? (
                  <><path d="M6 6l12 12M18 6l-12 12" /></>
                ) : (
                  <><path d="M4 6h16M4 12h16M4 18h16" /></>
                )}
              </svg>
            </button>
          </div>
        </div>
      </nav>

      {showLogoutModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-1000 animate-[fadeIn_0.15s_ease]" onClick={() => setShowLogoutModal(false)}>
          <div className="bg-white rounded-2xl p-8 w-[400px] max-w-[90vw] shadow-[0_16px_48px_rgba(0,0,0,0.15)] animate-[scaleIn_0.15s_ease]" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-[22px] text-cocoa mb-2">Leave UniPulse?</h3>
            <p className="text-base text-kabul mb-6 leading-relaxed">Are you sure you want to log out? You'll need to sign in again to access your account.</p>
            <div className="flex gap-3 justify-end">
              <button className="px-6 py-2.5 rounded-full font-semibold text-base bg-dawn-pink text-kabul hover:bg-[#E8D5CE]" onClick={() => setShowLogoutModal(false)}>Cancel</button>
              <button className="px-6 py-2.5 rounded-full font-semibold text-base bg-orange text-white hover:bg-[#E66A00]" onClick={handleLogout}>Log Out</button>
            </div>
          </div>
        </div>
      )}

      {user && (
        <button
          onClick={handleCreateEvent}
          className="create-event-fab"
          style={{
            transform: showFab ? "translateY(0)" : "translateY(100px)",
            opacity: showFab ? 1 : 0,
          }}
          aria-label="Create Event"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <path d="M12 4v16M4 12h16" />
          </svg>
        </button>
      )}
    </>
  );
}
