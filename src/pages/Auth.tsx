import { useRef, useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';
import { isLocalWorkspace, supabase } from '@/integrations/supabase/client';
import { authMessage } from '@/services/authMessages';

const titles = {
  login: 'Sign in', signup: 'Create an account', forgot: 'Reset your password',
  confirm: 'Check your email', recoveryRequested: 'Check your email', resend: 'Request a confirmation email',
};
type Screen = keyof typeof titles;

export default function Auth() {
  const { user, loading, openLocalWorkspace, signIn, signUp } = useAuth();
  const location = useLocation();
  const entry = new URLSearchParams(location.search).get('mode');
  const [screen, setScreen] = useState<Screen>(entry === 'forgot' || entry === 'resend' ? entry : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const pending = useRef(false);
  const from = location.state?.from;
  const destination = from ? from.pathname + from.search + from.hash : '/';
  const receipt = screen === 'confirm' || screen === 'recoveryRequested';

  function show(next: Screen) {
    setScreen(next);
    setError('');
    setNotice('');
    setPassword('');
    setVisible(false);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    const address = email.trim().toLowerCase();
    setEmail(address);
    try {
      if (screen === 'login') {
        const { error } = await signIn(address, password);
        if (error?.code === 'email_not_confirmed') {
          show('confirm');
          setNotice(authMessage(error));
        } else if (error) throw error;
      } else if (screen === 'signup') {
        if (!name.trim()) {
          setError('Enter your name.');
          return;
        }
        const { data, error } = await signUp(address, password, name);
        // Supabase may mask an existing account with a successful signup response.
        if (error && !['user_already_exists', 'email_exists'].includes(error.code)) throw error;
        if (data.session) return;
        show('confirm');
      } else if (screen === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(address);
        if (error && error.code !== 'user_not_found') throw error;
        show('recoveryRequested');
      } else if (screen === 'confirm' || screen === 'resend') {
        const { error } = await supabase.auth.resend({
          type: 'signup', email: address,
          options: { emailRedirectTo: new URL('/verify', import.meta.env.VITE_APP_URL || window.location.origin).href },
        });
        if (error && error.code !== 'user_not_found') throw error;
        show('confirm');
        setNotice('Confirmation email requested.');
      }
    } catch (failure) {
      setError(authMessage(failure ?? {}));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  if (loading) return <main className="p-8 text-center" role="status">Checking your session…</main>;
  if (user && (screen === 'login' || screen === 'signup')) return <Navigate to={destination} replace />;

  const action = (label: string, next: Screen) => (
    <Button variant="link" type="button" disabled={busy} onClick={() => show(next)}>{label}</Button>
  );
  return (
    <main className="min-h-screen bg-gradient-to-br from-green-50 to-blue-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-center gap-2">
          <Heart aria-hidden className="text-green-600" />
          <h1 className="text-3xl font-bold">HealthKidz</h1>
        </div>
        <Card>
          <CardHeader><CardTitle>{isLocalWorkspace ? 'Local workspace' : titles[screen]}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {isLocalWorkspace ? <>
              <p>Profiles and meals are saved in this browser on this computer. Anyone using this browser profile can open them.</p>
              <Button className="w-full" onClick={openLocalWorkspace}>Open local workspace</Button>
            </> : !supabase ? <p>Account services are unavailable. Please contact the app administrator.</p> : <>
              {receipt && <p>{screen === 'confirm'
                ? <>If <strong>{email}</strong> needs confirmation, open the newest confirmation email and select <strong>Confirm email</strong>. Already have an account? Sign in or reset your password below.</>
                : <>If an account exists for <strong>{email}</strong>, check your inbox and spam folder for a password reset email.</>}</p>}
              {error && <p role="alert" className="text-red-700">{error}</p>}
              {notice && <p role="status" className="text-green-800">{notice}</p>}
              <form onSubmit={submit} className="space-y-4">
                {!receipt && <>
                  {screen === 'signup' && <label className="block">Full name
                    <Input autoComplete="name" value={name} onChange={e => setName(e.target.value)} disabled={busy} required />
                  </label>}
                  <label className="block">Email
                    <Input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} disabled={busy} required />
                  </label>
                  {(screen === 'signup' || screen === 'login') && <div>
                    <label className="block">Password
                      <Input type={visible ? 'text' : 'password'} autoComplete={screen === 'login' ? 'current-password' : 'new-password'}
                        value={password} minLength={screen === 'signup' ? 6 : undefined} onChange={e => setPassword(e.target.value)} disabled={busy} required />
                    </label>
                    <button type="button" className="text-sm text-green-700 mt-1" onClick={() => setVisible(!visible)}>{visible ? 'Hide password' : 'Show password'}</button>
                  </div>}
                </>}
                {screen !== 'recoveryRequested' && <Button type="submit" disabled={busy} className="w-full">
                  {busy ? 'Please wait…' : screen === 'forgot' ? 'Send reset email' : screen === 'confirm' ? 'Resend confirmation' : titles[screen]}
                </Button>}
              </form>
              <div className="flex flex-wrap justify-center">
                {screen !== 'login' && action('Back to sign in', 'login')}
                {screen === 'login' && action('Create an account', 'signup')}
                {['confirm', 'login', 'signup'].includes(screen) && action('Forgot password?', 'forgot')}
                {screen === 'confirm' && action('Use another email', 'signup')}
                {screen === 'recoveryRequested' && action('Request another reset email', 'forgot')}
              </div>
            </>}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
