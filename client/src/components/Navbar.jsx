import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';

export default function Navbar() {
  // Re-render on every page change, so login and logout show straight away
  useLocation();
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  const isAdmin = user?.role === 'admin';
  const isEngineer = user?.role === 'engineer';

  function handleLogout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  }

  return (
    <nav className="navbar">
      <span className="brand">Seat Finder</span>

      <NavLink to="/" end>Labs</NavLink>
      {isEngineer && <NavLink to="/assigned">Assigned labs</NavLink>}
      {(isEngineer || isAdmin) && <NavLink to="/history">History</NavLink>}
      {isAdmin && <NavLink to="/manage">Manage labs</NavLink>}
      {isAdmin && <NavLink to="/add">Add a lab</NavLink>}
      {isAdmin && <NavLink to="/users">Users</NavLink>}

      <div className="nav-right">
        {user ? (
          <>
            <span className="nav-user">
              {user.name} ({user.role})
            </span>
            <button type="button" className="nav-button" onClick={handleLogout}>
              Log out
            </button>
          </>
        ) : (
          <Link to="/login">Log in</Link>
        )}
      </div>
    </nav>
  );
}