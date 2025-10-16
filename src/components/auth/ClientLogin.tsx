import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { useAuth } from '../../lib/auth-context';
import Logo from '../common/Logo';

export default function ClientLogin() {
  const navigate = useNavigate();
  const { signIn, user } = useAuth(); // Get user from hook at component level
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      // Check if this is demo credentials and auto-create if needed
      if (email === 'demo@construcciones.com' && password === 'password123') {
        console.log('🔧 [ClientLogin] Demo credentials detected, ensuring demo user exists...');
        
        try {
          // Try to create demo user if it doesn't exist
          await signIn(email, password);
          
          // CRITICAL: Check if user needs to complete checkout
          // Use the user from the hook, not calling useAuth again
          if (user?.subscription_status === 'trial') {
            console.log('🔒 [ClientLogin] Demo user in trial - redirecting to checkout');
            navigate('/client-checkout', { replace: true });
          } else {
            navigate('/client/dashboard', { replace: true });
          }
          return;
        } catch (demoError: any) {
          if (demoError?.message?.includes('Invalid login credentials')) {
            console.log('🔧 [ClientLogin] Demo user not found, creating demo user...');
            
            // Import the registration service
            const { ClientAuthService } = await import('../../lib/client-auth-service');
            
            // Create demo user with registration data
            const demoRegistrationData = {
              email: 'demo@construcciones.com',
              password: 'password123',
              contact_name: 'Juan García',
              company_name: 'Construcciones García S.L.',
              cif_nif: 'B12345678',
              address: 'Calle Construcción 123',
              phone: '+34 600 123 456',
              postal_code: '28001',
              city: 'Madrid',
              cae_credentials: [{
                platform: 'nalanda' as const,
                username: 'garcia_construcciones',
                password: 'obralia2024'
              }],
              accept_marketing: false
            };
            
            try {
              await ClientAuthService.registerNewClient(demoRegistrationData);
              console.log('✅ [ClientLogin] Demo user created successfully');
              
              // Now try to sign in again
              await signIn(email, password);
              
              // CRITICAL: Demo user starts in trial - must complete checkout
              console.log('🔒 [ClientLogin] Demo user created in trial - redirecting to checkout');
              navigate('/client-checkout', { 
                replace: true,
                state: {
                  fromRegistration: true,
                  clientData: {
                    name: 'Juan García',
                    email: 'demo@construcciones.com',
                    company_name: 'Construcciones García S.L.',
                    cif_nif: 'B12345678',
                    address: 'Calle Construcción 123',
                    postal_code: '28001',
                    city: 'Madrid'
                  }
                }
              });
              return;
            } catch (createError: any) {
              console.error('❌ [ClientLogin] Failed to create demo user:', createError);
              setError('Error creando usuario demo. Por favor, intenta registrarte manualmente.');
              return;
            }
          } else {
            throw demoError;
          }
        }
      }
      
      await signIn(email, password);
      
      // CRITICAL: Check subscription status after login
      // ProtectedRoute will handle redirection to checkout if needed
      navigate('/client/dashboard', { replace: true });
    } catch (err: any) {
      console.error('Client login error:', err);
      setError(err?.message || 'Error de autenticación');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoCredentials = () => {
    setEmail('demo@construcciones.com');
    setPassword('password123');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-green-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8">
        <div className="text-center mb-8">
          <div className="mb-6">
            <Logo size="lg" />
          </div>
          <div className="flex items-center justify-center mb-4">
            <div className="bg-blue-100 p-3 rounded-full mr-3">
              <User className="w-8 h-8 text-blue-600" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Acceso Cliente</h1>
              <p className="text-blue-600 font-medium">Portal de Gestión Documental</p>
            </div>
          </div>
          <p className="text-gray-600">
            Accede a tu panel de gestión de documentos
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex items-center">
              <AlertCircle className="w-5 h-5 text-red-600 mr-2" />
              <p className="text-red-600 text-sm">{error}</p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
              placeholder="tu@empresa.com"
              required
              disabled={submitting}
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
              Contraseña
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors pr-12"
                placeholder="••••••••"
                required
                disabled={submitting}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                disabled={submitting}
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg hover:bg-blue-700 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium"
          >
            {submitting ? 'Iniciando sesión...' : 'Iniciar Sesión'}
          </button>
        </form>

        <div className="mt-8 pt-6 border-t border-gray-200">
          <button
            type="button"
            onClick={fillDemoCredentials}
            disabled={submitting}
            className="w-full bg-gray-100 text-gray-700 py-2 px-4 rounded-lg hover:bg-gray-200 transition-colors text-sm font-medium"
          >
            Usar credenciales de cliente demo
          </button>
          <div className="mt-3 text-xs text-gray-500 text-center">
            <p><strong>Cliente Demo:</strong> demo@construcciones.com / password123</p>
            <p className="mt-1 text-blue-600">🔒 Acceso aislado por tenant - Solo verás tus datos</p>
          </div>
        </div>

        <div className="mt-6 text-center">
          <button
            onClick={() => navigate('/landing')}
            className="text-gray-500 hover:text-gray-700 text-sm"
          >
            ← Volver al inicio
          </button>
        </div>
      </div>
    </div>
  );
}