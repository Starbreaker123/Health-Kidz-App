import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { createRecoveryAuth, supabase } from '@/integrations/supabase/client';
import { authMessage } from '@/services/authMessages';
import { useAuth } from '@/contexts/AuthContext';

export default function ResetPassword() {
  const { user } = useAuth();
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token_hash'));
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);
  const [complete, setComplete] = useState(false);
  const [expired, setExpired] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const verifiedAuth = useRef<ReturnType<typeof createRecoveryAuth> | null>(null);

  async function reset(event: FormEvent) {
    event.preventDefault();
    if (pending.current || !token || !supabase) return;
    if (password !== repeat) {
      setError('Enter the same new password in both fields.');
      return;
    }
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      if (!verifiedAuth.current) {
        const auth = createRecoveryAuth();
        const { data, error } = await auth.verifyOtp({ type: 'recovery', token_hash: token });
        if (error) {
          if (error.code === 'otp_expired' || error.status === 403) setExpired(true);
          throw error;
        }
        if (!data.session) throw new Error('Missing recovery session');
        verifiedAuth.current = auth;
        window.history.replaceState(window.history.state, '', window.location.pathname);
      }
      const { error } = await verifiedAuth.current.updateUser({ password });
      if (error) throw error;
      const auth = verifiedAuth.current;
      verifiedAuth.current = null;
      setPassword('');
      setRepeat('');
      setComplete(true);
      await auth.signOut({ scope: 'local' });
    } catch (failure) {
      setError(authMessage(failure ?? {}));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const usable = Boolean(token && supabase && !expired);
  return <main className="min-h-screen bg-gradient-to-br from-green-50 to-blue-50 flex items-center justify-center p-4">
    <Card className="w-full max-w-md">
      <CardHeader><CardTitle>{complete ? 'Password updated' : 'Reset your password'}</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {complete ? <p>You can now sign in with your new password.</p> : usable ? <form onSubmit={reset} className="space-y-4">
          <label className="block">New password<Input type="password" autoComplete="new-password" minLength={6} required disabled={busy} value={password} onChange={e => setPassword(e.target.value)} /></label>
          <label className="block">Repeat new password<Input type="password" autoComplete="new-password" required disabled={busy} value={repeat} onChange={e => setRepeat(e.target.value)} /></label>
          {error && <p role="alert" className="text-red-700">{error}</p>}
          <Button className="w-full" disabled={busy}>{busy ? 'Updating password…' : 'Update password'}</Button>
        </form> : <p role="alert">This reset link is missing, expired, or already used. Request a new email to continue.</p>}
        {!complete && !busy && <Link className="block text-green-700 underline" to="/auth?mode=forgot">Request another reset email</Link>}
        {!busy && <Link className="block text-green-700 underline" to={user ? '/' : '/auth'}>
          {user ? 'Return to your workspace' : 'Return to sign in'}
        </Link>}
      </CardContent>
    </Card>
  </main>;
}
