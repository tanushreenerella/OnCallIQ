import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getErrorMessage } from '../api';
import { useAuth } from '../context/AuthContext';
import Alert from '../components/Alert';
import './Login.css';

const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';

const DEMO_USERS = [
  { name: 'Admin', email: 'admin@oncalliq.demo', role: 'admin' },
  { name: 'Alice', email: 'alice@oncalliq.demo', role: 'engineer' },
  { name: 'Bob', email: 'bob@oncalliq.demo', role: 'engineer' },
  { name: 'Carol', email: 'carol@oncalliq.demo', role: 'engineer' },
  { name: 'Dave', email: 'dave@oncalliq.demo', role: 'engineer' },
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login({ email, password });
      navigate(user.role === 'admin' ? '/' : '/incidents', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  function selectDemo(user) {
    setEmail(user.email);
    setPassword('demo1234');
    setError('');
  }

  return (
    <main className="login-page">
      <section className="login-card card">
        <div className="login-eyebrow">ONCALLIQ</div>
        <h1>Sign in</h1>
        <p className="login-intro">
          {DEMO_MODE ? 'Choose a demo account or enter your credentials.' : 'Enter your credentials.'}
        </p>
        {DEMO_MODE && (
          <div className="login-demo-users" aria-label="Demo users">
            {DEMO_USERS.map((user) => (
              <button
                className={`login-demo-user${email === user.email ? ' selected' : ''}`}
                key={user.email}
                type="button"
                onClick={() => selectDemo(user)}
              >
                <span>{user.name}</span>
                <small>{user.role}</small>
              </button>
            ))}
          </div>
        )}
        <form className="login-form" onSubmit={handleSubmit}>
          <label>
            Email
            <input
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>
          <Alert message={error} />
          <button className="button" type="submit" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        {DEMO_MODE && <p className="login-demo-password">Demo password: <strong>demo1234</strong></p>}
        <p className="login-switch">New here? <Link to="/signup">Create a team</Link></p>
      </section>
    </main>
  );
}
