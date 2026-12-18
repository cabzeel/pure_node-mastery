import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, ChevronLeft, UserRound } from 'lucide-react';
import { api, json, ApiError } from './api.js';
import { useAuth } from './app/AuthContext.jsx';
import { Logo, Button } from './components/ui.jsx';

const errorText = (error) => error instanceof ApiError ? error.message : (error?.message || 'Something went wrong.');

export default function ProfileCompletionPage() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    bio: user?.bio || '',
    heightCm: user?.heightCm ? String(user.heightCm) : '',
    weightKg: user?.weightKg ? String(user.weightKg) : '',
    goal: user?.goal || '',
    fitnessLevel: user?.fitnessLevel || ''
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function update(field, value) {
    setForm(current => ({ ...current, [field]: value }));
  }

  function skip() {
    navigate('/feed', { replace: true });
  }

  async function submit(event) {
    event.preventDefault();
    setError('');

    if (!form.goal.trim()) return setError('Add your primary training goal to continue.');
    if (!form.fitnessLevel) return setError('Select your current fitness level.');

    setBusy(true);
    try {
      const payload = {
        name: user.name,
        email: user.email,
        bio: form.bio.trim(),
        heightCm: Number(form.heightCm || 0),
        weightKg: Number(form.weightKg || 0),
        goal: form.goal.trim(),
        fitnessLevel: form.fitnessLevel
      };
      const result = await api(`/users/${user.id}`, json('PATCH', payload));
      const nextUser = { ...user, ...payload };
      if (result.user?.token) sessionStorage.setItem('zfa_token', result.user.token);
      sessionStorage.setItem('zfa_user', JSON.stringify(nextUser));
      setUser(nextUser);
      navigate('/feed', { replace: true });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="profile-completion-page">
      <header className="profile-completion-header">
        <Logo />
        <button type="button" className="profile-skip-link" onClick={skip}>Skip for now <ArrowRight size={15}/></button>
      </header>

      <section className="profile-completion-layout">
        <div className="profile-completion-intro">
          <span className="profile-completion-kicker"><i/> ONE LAST THING BEFORE YOU START</span>
          <h1>Give your<br/><em>training a profile.</em></h1>
          <p>Your account is ready. Add a few details so your profile reflects the person behind the work. You can always update these later.</p>
          <div className="profile-completion-note"><UserRound size={17}/><span><b>You're already a member.</b><small>This only updates your existing profile. It won't create another account.</small></span></div>
        </div>

        <form className="profile-completion-card" onSubmit={submit}>
          <div className="profile-completion-card-head">
            <div><span>PROFILE SETUP / 01</span><h2>Tell us about your training.</h2></div>
            <div className="profile-completion-mark"><Check size={17}/></div>
          </div>
          <div className="profile-completion-progress"><span/></div>

          <label className="profile-completion-field">A little about you <span>OPTIONAL</span>
            <textarea rows="3" maxLength="240" value={form.bio} onChange={e=>update('bio',e.target.value)} placeholder="What should people know about your fitness journey?"/>
          </label>

          <div className="profile-completion-fields-two">
            <label className="profile-completion-field">Height <span>CM</span>
              <input type="number" min="0" step="1" inputMode="numeric" value={form.heightCm} onChange={e=>update('heightCm',e.target.value)} placeholder="e.g. 175"/>
            </label>
            <label className="profile-completion-field">Weight <span>KG</span>
              <input type="number" min="0" step="1" inputMode="numeric" value={form.weightKg} onChange={e=>update('weightKg',e.target.value)} placeholder="e.g. 72"/>
            </label>
          </div>

          <label className="profile-completion-field">What's your primary training goal?
            <input value={form.goal} onChange={e=>update('goal',e.target.value)} maxLength="80" placeholder="Build strength, improve endurance…" required/>
          </label>

          <label className="profile-completion-field">How would you describe your current level?
            <select value={form.fitnessLevel} onChange={e=>update('fitnessLevel',e.target.value)} required>
              <option value="" disabled>Select your level</option>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
          </label>

          {error && <div className="form-error" role="alert">{error}</div>}
          <div className="profile-completion-actions">
            <Button type="submit" disabled={busy}>{busy?'Saving profile…':'Save and continue'} <ArrowRight size={16}/></Button>
            <button type="button" className="profile-completion-cancel" onClick={skip} disabled={busy}><ChevronLeft size={15}/> I'll do this later</button>
          </div>
          <p className="profile-completion-footnote">Your height and weight are optional. You can leave them blank.</p>
        </form>
      </section>
      <footer className="profile-completion-footer"><span>© {new Date().getFullYear()} ZFA</span><span>TRAIN WITH INTENT. BUILD TOGETHER.</span></footer>
    </main>
  );
}
