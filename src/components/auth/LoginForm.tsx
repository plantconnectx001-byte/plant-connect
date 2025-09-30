import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import { Leaf, Loader2, Eye, EyeOff, CheckCircle, Mail } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

export const LoginForm = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [showEmailSent, setShowEmailSent] = useState(false);
  const [forgotPasswordEmail, setForgotPasswordEmail] = useState('');
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const { login, resetPassword, isLoading } = useAuth();

  // Load remembered email on component mount
  useEffect(() => {
    const rememberedEmail = localStorage.getItem('rememberedEmail');
    const shouldRemember = localStorage.getItem('rememberMe') === 'true';
    
    if (rememberedEmail && shouldRemember) {
      setEmail(rememberedEmail);
      setRememberMe(true);
    }
  }, []);

  console.log('[LoginForm] render', { isLoading });

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log('[LoginForm] handleLogin submit', { email, rememberMe });
    
    try {
      await login(email, password);
      console.log('[LoginForm] login success');
      
      // Handle remember me functionality
      if (rememberMe) {
        localStorage.setItem('rememberedEmail', email);
        localStorage.setItem('rememberMe', 'true');
      } else {
        localStorage.removeItem('rememberedEmail');
        localStorage.removeItem('rememberMe');
      }
      
      toast({
        title: 'Login successful',
        description: 'Welcome to Plant Connect',
      });
    } catch (error: any) {
      console.error('[LoginForm] login error', error);
      toast({
        title: 'Login failed',
        description: error.message || 'Invalid email or password',
        variant: 'destructive',
      });
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotPasswordEmail) {
      toast({
        title: 'Email required',
        description: 'Please enter your email address',
        variant: 'destructive',
      });
      return;
    }

    setIsResettingPassword(true);
    try {
      console.log('[LoginForm] Attempting to reset password for:', forgotPasswordEmail);
      
      // Test 1: Check if user exists by trying to sign up (this will fail if user exists)
      console.log('[LoginForm] Testing if user exists...');
      const { error: signUpError } = await supabase.auth.signUp({
        email: forgotPasswordEmail,
        password: 'test-password-123',
        options: {
          data: { name: 'Test User' }
        }
      });
      
      console.log('[LoginForm] Sign up test result:', {
        error: signUpError?.message,
        status: signUpError?.status
      });
      
      // Test 2: Try password reset
      console.log('[LoginForm] Attempting password reset...');
      const { data, error } = await supabase.auth.resetPasswordForEmail(forgotPasswordEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      
      console.log('[LoginForm] Password reset response:', {
        data: data,
        error: error?.message,
        status: error?.status
      });
      
      if (error) {
        console.error('[LoginForm] Password reset error:', error);
        
        // Provide specific error messages
        if (error.message.includes('rate limit')) {
          throw new Error('Too many password reset attempts. Please wait a few minutes and try again.');
        } else if (error.message.includes('not found') || error.message.includes('does not exist')) {
          throw new Error('No account found with this email address. Please check your email or sign up for a new account.');
        } else {
          throw error;
        }
      }
      
      console.log('[LoginForm] Password reset request successful');
      setShowForgotPassword(false);
      setShowEmailSent(true);
      setForgotPasswordEmail('');
    } catch (error: any) {
      console.error('[LoginForm] resetPassword error', error);
      console.error('[LoginForm] Error details:', {
        message: error.message,
        status: error.status,
        statusText: error.statusText,
        error: error
      });
      toast({
        title: 'Failed to send reset email',
        description: error.message || 'Please check your email address and try again',
        variant: 'destructive',
      });
    } finally {
      setIsResettingPassword(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left side - Industrial background image */}
      <div className="hidden lg:flex lg:flex-1 relative">
        <div 
          className="absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{
            backgroundImage: "url('/industrial-plant-bg.jpg')"
          }}
        />
        <div className="absolute inset-0 bg-black/20" />
      </div>

      {/* Right side - Login form */}
      <div className="flex-1 flex items-center justify-center p-4 lg:p-8">
        <div className="w-full max-w-md space-y-8">
          {/* Header */}
          <div className="text-center">
            <div className="flex items-center justify-center gap-2 mb-6">
              <img src="/leaf.svg" alt="Plant Connect" className="h-8 w-8" />
              <span className="text-2xl font-bold text-foreground">Plant Connect</span>
            </div>
            <h1 className="text-3xl font-bold text-foreground mb-2">Nice to see you again</h1>
          </div>

          {/* Login Form */}
          <div>
            <form onSubmit={handleLogin} className="space-y-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="login-email" className="text-sm font-medium text-foreground">
                      Login
                    </Label>
                    <Input
                      id="login-email"
                      type="email"
                      placeholder="Email or phone number"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      className="h-12 text-base"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="login-password" className="text-sm font-medium text-foreground">
                      Password
                    </Label>
                    <div className="relative">
                      <Input
                        id="login-password"
                        type={showPassword ? "text" : "password"}
                        placeholder="Enter Password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        className="h-12 text-base pr-12"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? (
                          <EyeOff className="h-5 w-5 text-muted-foreground" />
                        ) : (
                          <Eye className="h-5 w-5 text-muted-foreground" />
                        )}
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Remember me and Forgot password */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="remember-me"
                      checked={rememberMe}
                      onCheckedChange={(checked) => setRememberMe(checked === true)}
                    />
                    <Label 
                      htmlFor="remember-me" 
                      className="text-sm text-foreground cursor-pointer"
                    >
                      Remember me
                    </Label>
                  </div>
                  <Button
                    type="button"
                    variant="link"
                    className="text-primary hover:text-primary-dark p-0 h-auto text-sm"
                    onClick={() => setShowForgotPassword(true)}
                  >
                    Forgot password?
                  </Button>
                </div>

                {/* Sign In Button */}
                <Button 
                  type="submit" 
                  className="w-full h-12 text-base font-medium bg-primary hover:bg-primary-dark text-white" 
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    'Sign In'
                  )}
                </Button>

              </form>
          </div>

          {/* Footer */}
          <div className="text-center">
            <p className="text-xs text-muted-foreground">© Plant connect 2025</p>
          </div>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {showForgotPassword && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md">
            <div className="space-y-4">
              <div className="text-center">
                <h2 className="text-2xl font-bold text-foreground mb-2">Reset Password</h2>
                <p className="text-sm text-muted-foreground">
                  Enter your email address and we'll send you instructions to reset your password.
                </p>
              </div>

              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="forgot-email" className="text-sm font-medium text-foreground">
                    Email Address
                  </Label>
                  <Input
                    id="forgot-email"
                    type="email"
                    placeholder="Enter your email address"
                    value={forgotPasswordEmail}
                    onChange={(e) => setForgotPasswordEmail(e.target.value)}
                    required
                    className="h-12 text-base"
                  />
                </div>

                <div className="flex gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1 h-12"
                    onClick={() => {
                      setShowForgotPassword(false);
                      setForgotPasswordEmail('');
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="flex-1 h-12 bg-primary hover:bg-primary-dark text-white"
                    disabled={isResettingPassword}
                  >
                    {isResettingPassword ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Sending...
                      </>
                    ) : (
                      'Send Reset Email'
                    )}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Email Sent Dialog */}
      {showEmailSent && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md">
            <div className="text-center space-y-4">
              <div className="flex justify-center">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
                  <Mail className="w-8 h-8 text-green-600" />
                </div>
              </div>
              
              <div>
                <h2 className="text-2xl font-bold text-foreground mb-2">Check Your Email</h2>
                <p className="text-sm text-muted-foreground">
                  We've sent password reset instructions to <strong>{forgotPasswordEmail}</strong>
                </p>
                <p className="text-xs text-muted-foreground mt-2">
                  Don't see the email? Check your spam folder or try again.
                </p>
              </div>

              <div className="flex gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1 h-12"
                  onClick={() => {
                    setShowEmailSent(false);
                    setForgotPasswordEmail('');
                  }}
                >
                  Close
                </Button>
                <Button
                  type="button"
                  className="flex-1 h-12 bg-primary hover:bg-primary-dark text-white"
                  onClick={() => {
                    setShowEmailSent(false);
                    setShowForgotPassword(true);
                  }}
                >
                  Try Again
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};