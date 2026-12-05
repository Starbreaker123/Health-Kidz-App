import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { authMessage } from '@/services/authMessages';

const EmailVerification = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [tokenHash, setTokenHash] = useState(() =>
    new URLSearchParams(window.location.hash.slice(1)).get('token_hash') || new URLSearchParams(window.location.search).get('token_hash'));
  const [confirming, setConfirming] = useState(false);
  const [confirmationError, setConfirmationError] = useState(false);
  const [requestError, setRequestError] = useState('');
  const requestPending = useRef(false);
  useEffect(() => {
    if (!tokenHash) return;
    const url = new URL(window.location.href);
    url.searchParams.delete('token_hash');
    url.searchParams.delete('type');
    url.hash = new URLSearchParams({ token_hash: tokenHash }).toString();
    window.history.replaceState(window.history.state, '', url);
  }, [tokenHash]);

  const confirmEmail = async () => {
    if (!supabase || !tokenHash || requestPending.current) return;
    requestPending.current = true;
    setConfirming(true);
    setRequestError('');
    try {
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'email' });
      if (error) {
        if (error.code === 'otp_expired' || error.status === 403) setConfirmationError(true);
        else setRequestError(authMessage(error));
      } else {
        window.history.replaceState(window.history.state, '', window.location.pathname);
        setTokenHash(null);
      }
    } catch {
      setRequestError('Check your connection and try confirming again.');
    } finally {
      requestPending.current = false;
      setConfirming(false);
    }
  };
  const verified = Boolean(user?.email_confirmed_at);
  const verificationError = confirmationError || [window.location.search, window.location.hash.slice(1)]
    .some(value => {
      const params = new URLSearchParams(value);
      return Boolean(params.get('error') || params.get('error_code'));
    });

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Verifying your email...</p>
        </div>
      </div>
    );
  }

  if (tokenHash && !confirmationError) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader><CardTitle className="text-center">Confirm Your Email</CardTitle></CardHeader>
          <CardContent className="text-center space-y-4">
            <p>Click below to confirm your email address and sign in to HealthKidz.</p>
            {requestError && <p role="alert">{requestError}</p>}
            <Button className="w-full" disabled={confirming || !supabase} onClick={confirmEmail}>
              {confirming ? 'Confirming…' : 'Confirm email'}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!verified || verificationError) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className={`text-center ${verificationError ? 'text-red-600' : 'text-gray-900'}`}>
              {verificationError ? 'Unable to Use This Link' : 'Finish Signing In'}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-center space-y-4">
            <div className={`${verificationError ? 'bg-red-50' : 'bg-blue-50'} p-4 rounded-lg`}>
              <Mail className={`w-12 h-12 ${verificationError ? 'text-red-500' : 'text-blue-500'} mx-auto mb-3`} />
              <p className="text-gray-700 text-sm">
                {verificationError
                  ? 'This link could not sign you in. It may have expired or already been used. If you already confirmed your email, sign in with your email and password.'
                  : 'Sign in with your email and password to continue. If you opened your confirmation email in another browser or on another device, your account can be confirmed without signing in here.'}
              </p>
            </div>
            <Button
              onClick={() => navigate('/auth')}
              className="w-full"
            >
              Go to Login
            </Button>
            <Link className="block text-green-700 underline" to="/auth?mode=resend">Request another confirmation email</Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-center text-green-600">Email Verified!</CardTitle>
        </CardHeader>
        <CardContent className="text-center space-y-4">
          <div className="bg-green-50 p-4 rounded-lg">
            <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-3" />
            <h3 className="font-semibold text-green-800 mb-2">
              Verification Successful!
            </h3>
            <p className="text-green-700 text-sm">
              Your email has been verified successfully.
            </p>
          </div>
          <Button
            onClick={() => navigate('/')}
            className="w-full bg-gradient-to-r from-green-500 to-blue-500 hover:from-green-600 hover:to-blue-600"
          >
            Continue to dashboard
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default EmailVerification;
