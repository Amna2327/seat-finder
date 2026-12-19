import { Navigate } from 'react-router-dom';

// Shows the page only to the listed roles. Anyone else is redirected:
// logged-out visitors go to the login page, logged-in users go to Labs.
export default function RequireRole({ roles, children }) {
  const user = JSON.parse(localStorage.getItem('user') || 'null');

  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to="/" replace />;

  return children;
}