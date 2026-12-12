import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { members as membersApi, getErrorMessage } from '../api';
import Loading from '../components/Loading';
import Alert from '../components/Alert';
import { useToast } from '../hooks/useToast';
import './Login.css';
import './Members.css';

const EMPTY_FORM = { name: '', email: '', password: '', skills: '' };

export default function Members() {
  const { team } = useOutletContext();
  const showToast = useToast();
  const [members, setMembers] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    membersApi.list()
      .then(setMembers)
      .catch((err) => setError(getErrorMessage(err)));
  }, [team._id]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const created = await membersApi.create({
        ...form,
        skills: form.skills.split(',').map((skill) => skill.trim()).filter(Boolean),
      });
      setMembers((current) => [...(current || []), created]);
      setForm(EMPTY_FORM);
      showToast(`${created.name} can now sign in`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  const field = (name) => ({
    value: form[name],
    onChange: (event) => setForm({ ...form, [name]: event.target.value }),
  });

  return (
    <div className="members">
      <h1>Members</h1>
      <Alert message={error} />

      {!members && !error && <Loading label="Loading members…" />}
      {members && (
        <ul className="card members-list">
          {members.map((member) => (
            <li key={member._id}>
              <strong>{member.name}</strong>
              <span>{member.skills.join(', ') || 'No skills listed'}</span>
            </li>
          ))}
        </ul>
      )}

      <h2 className="section-title">Add member</h2>
      <form className="card login-form members-form" onSubmit={handleSubmit}>
        <label>Name<input type="text" autoComplete="off" required {...field('name')} /></label>
        <label>Email<input type="email" autoComplete="off" required {...field('email')} /></label>
        <label>
          Temporary password (at least 8 characters)
          <input type="password" autoComplete="new-password" minLength={8} required {...field('password')} />
        </label>
        <label>Skills, comma-separated<input type="text" placeholder="db, api" {...field('skills')} /></label>
        <button className="button" type="submit" disabled={submitting}>
          {submitting ? 'Adding…' : 'Add member'}
        </button>
      </form>
    </div>
  );
}
