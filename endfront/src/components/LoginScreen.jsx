import { useRef, useState } from 'react';
import { MapPin, User, Sun, Moon, ArrowRight, LockKeyhole } from 'lucide-react';

const LoginScreen = ({ T, isDarkMode, setIsDarkMode, onLogin }) => {
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [authForm, setAuthForm] = useState({ name: '', reg_no: '', password: '' });
  const [authError, setAuthError] = useState('');
  const passwordRef = useRef(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    try { await onLogin(isLoginMode, authForm); }
    catch (err) { setAuthError(err.message || 'Error'); }
  };


  return (
    <div className="stride-root stride-auth-page">
      <button className="theme-toggle-btn stride-auth-theme" onClick={() => setIsDarkMode(!isDarkMode)} aria-label="Toggle theme">
        {isDarkMode ? <Sun size={17}/> : <Moon size={17}/>} 
      </button>

      <main className={`stride-auth-stage ${isLoginMode ? 'mode-login' : 'mode-register'}`}>
        <section className="stride-auth-card stride-auth-intro-card">
          <div className="stride-auth-watermark">STRIDE / FIELD ACCESS / 01</div>
          <div className="stride-brand-lockup">
            <div className="stride-brand-mark"><MapPin size={21}/></div>
            <span className="stride-display">STRIDE</span>
          </div>
          <div className="stride-auth-kicker stride-mono"><span /> CAMPUS WAYFINDING SYSTEM</div>
          <h1 className="stride-auth-title stride-display">Navigate <span>without guessing.</span></h1>
          <p className="stride-auth-copy">A spatial navigation layer for the campus — rooms, floors, routes and live wayfinding in one place.</p>
          <div className="stride-auth-stats">
            {['BUILDINGS', 'FLOORS', 'ROUTES'].map((x) => <span key={x} className="stride-mono">{x}</span>)}
          </div>
        </section>

        <section className="stride-auth-card stride-auth-form-card">
          <div className="stride-auth-form-inner">
            <div className="stride-auth-card-index stride-mono">02 / ACCESS</div>
            <div className="stride-mono stride-auth-overline">{isLoginMode ? 'RETURNING OPERATOR' : 'NEW OPERATOR'}</div>
            <h2 className="stride-display">{isLoginMode ? 'Sign in' : 'Create access'}</h2>
            <p>{isLoginMode ? 'Enter your campus credentials to continue.' : 'Set up your campus navigation profile.'}</p>

            {authError && <div className="stride-auth-error">{authError}</div>}

            <form onSubmit={handleSubmit} className="stride-auth-form">
              {!isLoginMode && (
                <label className="stride-auth-field">
                  <span className="stride-mono">NAME</span>
                  <div><User size={14}/><input type="text" placeholder="Full name" required value={authForm.name} onChange={e => setAuthForm({...authForm, name:e.target.value})}/></div>
                </label>
              )}
              <label className="stride-auth-field">
                <span className="stride-mono">REGISTRATION ID</span>
                <div><b>ID</b><input type="text" placeholder="VIT registration number" required value={authForm.reg_no} onChange={e => setAuthForm({...authForm, reg_no:e.target.value.toUpperCase()})} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); passwordRef.current?.focus(); } }}/></div>
              </label>
              <label className="stride-auth-field">
                <span className="stride-mono">PASSWORD</span>
                <div><LockKeyhole size={14}/><input ref={passwordRef} type="password" placeholder="Password" required value={authForm.password} onChange={e => setAuthForm({...authForm, password:e.target.value})}/></div>
              </label>
              <button type="submit" className="stride-btn stride-auth-submit">{isLoginMode ? 'Enter STRIDE' : 'Initialize profile'}<ArrowRight size={15}/></button>
            </form>

            <div className="stride-auth-switch">{isLoginMode ? 'New here?' : 'Already registered?'} <button type="button" onClick={() => {setIsLoginMode(!isLoginMode);setAuthError('');}}>{isLoginMode ? 'Create access' : 'Sign in instead'}</button></div>
          </div>
        </section>
      </main>
    </div>
  );
};
export default LoginScreen;
