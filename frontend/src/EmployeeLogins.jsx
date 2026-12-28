import { useEffect, useState } from 'react';
import { api } from './services/api';

const EMPTY = { employee_id: '', username: '', password: '' };

export default function EmployeeLogins({ employees }) {
  const [logins, setLogins] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [message, setMessage] = useState('');

  async function load() {
    try {
      setLogins(await api.employeeLogins());
    } catch (err) {
      setMessage(err.message);
    }
  }
  useEffect(() => { load(); }, []);

  async function submit(e) {
    e.preventDefault();
    try {
      await api.saveEmployeeLogin(form.employee_id, { username: form.username, password: form.password });
      setMessage('Login saved. Share the username and password with the employee.');
      setForm(EMPTY);
      load();
    } catch (err) {
      setMessage(err.message);
    }
  }
  async function remove(id) {
    if (!window.confirm('Remove this login?')) return;
    try {
      await api.removeEmployeeLogin(id);
      setMessage('Login removed');
      load();
    } catch (err) {
      setMessage(err.message);
    }
  }
  const nameOf = id => employees.find(x => x.id === id)?.name || 'Unknown';

  return (
    <div className="panel">
      <div className="panel-heading"><div><h2>Employee logins</h2><p>Saving again for the same employee resets the password</p></div></div>
      <form className="task-form" onSubmit={submit}>
        <label className="field"><span>Employee</span><select required value={form.employee_id} onChange={e => setForm({ ...form, employee_id: e.target.value })}><option value="">Choose employee</option>{employees.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        <label className="field"><span>Username</span><input required maxLength="80" autoComplete="off" value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} /></label>
        <label className="field"><span>Password (8 or more characters)</span><input required type="password" minLength="8" autoComplete="new-password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /></label>
        <button className="primary">Save login</button>
      </form>
      {message && <p role="status" className="login-message">{message}</p>}
      {logins.map(login => (
        <div className="project" key={login.employee_id}>
          <div className="project-info"><b>{nameOf(login.employee_id)}</b><p>Username: {login.username}</p></div>
          <div className="actions"><button className="danger" onClick={() => remove(login.employee_id)}>Remove</button></div>
        </div>
      ))}
    </div>
  );
}