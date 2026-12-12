import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getErrorMessage } from '../api';
import { useAuth } from '../context/AuthContext';
import Alert from '../components/Alert';
import './Login.css';

const FIELDS = [
  { name: 'name', label: 'Your name', type: 'text', autoComplete: 'name', maxLength: 100 },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'username' },
  { name: 'password', label: 'Password (at least 8 characters)', type: 'password', autoComplete: 'new-password', minLength: 8 },
  { name: 'teamName', label: 'Team name', type: 'text', autoComplete: 'organization', maxLength: 100 },
];

export default function Signup() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', teamName: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await signup(form);
      navigate('/', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-card card">
        <div className="login-eyebrow">ONCALLIQ</div>
        <h1>Create your team</h1>
        <p className="login-intro">You’ll be the admin and can add teammates afterwards.</p>
        <form className="login-form" onSubmit={handleSubmit}>
          {FIELDS.map(({ name, label, ...inputProps }) => (
            <label key={name}>
              {label}
              <input
                {...inputProps}
                value={form[name]}
                onChange={(event) => setForm({ ...form, [name]: event.target.value })}
                required
              />
            </label>
          ))}
          <Alert message={error} />
          <button className="button" type="submit" disabled={submitting}>
            {submitting ? 'Creating…' : 'Sign up'}
          </button>
        </form>
        <p className="login-switch">Already have an account? <Link to="/login">Sign in</Link></p>
      </section>
    </main>
  );
}
