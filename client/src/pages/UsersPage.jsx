import { useEffect, useState } from 'react';
import { apiRequest } from '../api';

const EMPTY_FORM = { name: '', email: '', password: '', role: 'student' };

export default function UsersPage() {
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  const isAdmin = user?.role === 'admin';

  const [users, setUsers] = useState([]);
  const [status, setStatus] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!isAdmin) return;

    let cancelled = false;

    apiRequest('/api/users')
      .then((data) => {
        if (cancelled) return;
        setUsers(data.users);
        setStatus('success');
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err.message);
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [isAdmin, reloadKey]);

  function setField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleCreate(event) {
    event.preventDefault();
    setFormError('');
    setMessage('');

    if (!form.name.trim() || !form.email.trim() || !form.password) {
      setFormError('Name, email and password are required.');
      return;
    }
    if (form.password.length < 8) {
      setFormError('Password must be at least 8 characters.');
      return;
    }

    setBusy(true);
    try {
      const created = await apiRequest('/api/users', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role,
        }),
      });
      setMessage(`${created.user.name} was created as ${created.user.role}.`);
      setForm(EMPTY_FORM);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!isAdmin) {
    return (
      <section>
        <h1>Users</h1>
        <p>Only administrators can manage accounts.</p>
      </section>
    );
  }

  return (
    <section>
      <h1>Users</h1>
      <p>Create student and lab engineer accounts. Accounts cannot be created by anyone else.</p>

      <form className="edit-form" onSubmit={handleCreate} noValidate>
        <h2>Create an account</h2>

        <label>
          Full name
          <input type="text" value={form.name} onChange={(e) => setField('name', e.target.value)} />
        </label>

        <label>
          Email
          <input type="email" value={form.email} onChange={(e) => setField('email', e.target.value)} />
        </label>

        <label>
          Temporary password
          <input type="password" value={form.password} onChange={(e) => setField('password', e.target.value)} />
        </label>

        <label>
          Role
          <select value={form.role} onChange={(e) => setField('role', e.target.value)}>
            <option value="student">Student</option>
            <option value="engineer">Lab engineer</option>
          </select>
        </label>

        {formError && <p role="alert" className="form-error">{formError}</p>}

        <button type="submit" disabled={busy}>
          {busy ? 'Creating...' : 'Create account'}
        </button>
      </form>

      {message && <p role="status">{message}</p>}

      <h2>All accounts</h2>

      {status === 'loading' && <p>Loading accounts...</p>}
      {status === 'error' && <p role="alert">Could not load accounts: {loadError}</p>}

      {status === 'success' && (
        <table className="history-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.name}</td>
                <td>{u.email}</td>
                <td>{u.role}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}