import { Link } from 'react-router-dom';

export default function Navbar() {
  return (
    <nav className="navbar">
      <Link to="/">Labs</Link>
      <Link to="/add">Add a lab</Link>
      <Link to="/my-labs">My labs</Link>
      <Link to="/login">Log in</Link>
    </nav>
  );
}