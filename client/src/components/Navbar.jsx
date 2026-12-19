import { Link, useLocation, useNavigate } from 'react-router-dom';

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
      <Link to="/">Labs</Link>

      {isEngineer && <Link to="/assigned">Assigned labs</Link>}
      {(isEngineer || isAdmin) && <Link to="/history">History</Link>}
      {isAdmin && <Link to="/manage">Manage labs</Link>}
      {isAdmin && <Link to="/add">Add a lab</Link>}
      {isAdmin && <Link to="/users">Users</Link>}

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