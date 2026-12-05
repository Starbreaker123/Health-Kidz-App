import { useNavigate } from 'react-router-dom';
import { CheckCircle, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';

const EmailVerification = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const verified = Boolean(user?.email_confirmed_at);
  const verificationError = [window.location.search, window.location.hash.slice(1)]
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

  if (!verified) {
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
