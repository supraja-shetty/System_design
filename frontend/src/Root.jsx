import { useEffect, useState } from 'react';
import App from './App';
import { api, getToken, setToken } from './services/api';

const STATUSES = ['Todo', 'In Progress', 'Completed'];

// Decides what to show: login screen, admin app or employee page
export default function Root() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(Boolean(getToken()));

  useEffect(() => {
    try { document.documentElement.dataset.theme = localStorage.getItem('theme') || 'light'; } catch { /* storage is blocked */ }
    if (getToken()) api.me().then(setUser).catch(() => {}).finally(() => setChecking(false));
    const onExpired = () => setUser(null);
    window.addEventListener('auth-logout', onExpired);
    return () => window.removeEventListener('auth-logout', onExpired);
  }, []);

  async function login(credentials) {
    const session = await api.login(credentials);
    setToken(session.token);
    setUser(session);
  }
  async function logout() {
    try { await api.logout(); } catch { /* the session may already be over */ }
    setToken(null);
    setUser(null);
  }

  if (checking) return <p className="login-wrap">Loading...</p>;
  if (!user) return <Login onLogin={login} />;
  if (user.role === 'admin') return <App onLogout={logout} />;
  return <EmployeePage user={user} onLogout={logout} />;
}

function Login({ onLogin }) {
  const [role, setRole] = useState('Employee');
  const [form, setForm] = useState({ username: '', password: '' });
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setMessage('');
    setBusy(true);
    try {
      await onLogin(form);
    } catch (err) {
      setMessage(err.message);
      setBusy(false);
    }
  }
  return (
    <div className="login-screen">
      <form className="login-card" onSubmit={submit}>
        <div className="brand-mark">W</div>
        <h1>WorkBoard</h1>
        <div className="role-switch">
          {['Employee', 'Admin'].map(name => <button type="button" key={name} className={role === name ? 'on' : ''} onClick={() => { setRole(name); setMessage(''); }}>{name}</button>)}
        </div>
        <p>{role === 'Admin' ? 'Manage projects, tasks and the team' : 'Use the login your admin gave you'}</p>
        <label className="field"><span>Username</span><input required autoComplete="username" value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} /></label>
        <label className="field"><span>Password</span><input required type="password" autoComplete="current-password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /></label>
        {message && <p className="login-error" role="alert">{message}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Checking...' : `Log in as ${role.toLowerCase()}`}</button>
      </form>
    </div>
  );
}

function EmployeePage({ user, onLogout }) {
  const [tasks, setTasks] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const today = new Date().toLocaleDateString('en-CA');

  async function load() {
    try {
      setTasks(await api.tasks({}));
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { load(); }, []);

  async function changeStatus(id, status) {
    try {
      await api.updateTask(id, { status });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }
  const done = tasks.filter(task => task.status === 'Completed').length;

  return (
    <div className="employee-page">
      <header className="hero">
        <div>
          <h2>Hello, {user.name} 👋</h2>
          <p>{loading ? 'Loading your tasks...' : `${done} of ${tasks.length} tasks completed`}</p>
        </div>
        <button className="hero-button" onClick={onLogout}>Log out</button>
      </header>
      {error && <div className="error" role="alert">{error}</div>}
      <div className="board">
        {STATUSES.map(status => {
          const column = tasks.filter(task => task.status === status);
          return (
            <div className="column" key={status}>
              <h3>{status}<span>{column.length}</span></h3>
              {column.map(task => {
                const late = task.due_date && task.due_date < today && task.status !== 'Completed';
                return (
                  <article className={`task-card ${late ? 'late' : ''}`} key={task.id}>
                    <span className={`priority ${task.priority.toLowerCase()}`}>{task.priority}</span>
                    <b>{task.title}</b>
                    {task.description && <p>{task.description}</p>}
                    <small>{task.project_name}</small>
                    {task.due_date && <small>Due {new Date(`${task.due_date}T00:00`).toLocaleDateString()}{late ? ' · Overdue' : ''}</small>}
                    <select aria-label={`Status of ${task.title}`} value={task.status} onChange={e => changeStatus(task.id, e.target.value)}>{STATUSES.map(x => <option key={x}>{x}</option>)}</select>
                  </article>
                );
              })}
              {!column.length && <p className="empty">No tasks here</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}