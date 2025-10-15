import React from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Users, 
  CreditCard, 
  Settings, 
  Database,
  Activity,
  BarChart3,
  Brain,
  LogOut,
  Shield,
  Zap,
  FileText,
  Mail,
  TrendingUp,
  Shield as ShieldIcon
} from 'lucide-react';
import Logo from '../common/Logo';

const navigation = [
  { name: 'Dashboard', href: '/admin', icon: LayoutDashboard },
  { name: 'Clientes', href: '/admin/clients', icon: Users },
  { name: 'Financiero', href: '/admin/financial', icon: CreditCard },
  { name: 'Reporte Financiero', href: '/admin/financial-report', icon: TrendingUp },
  { name: 'IA & Integraciones', href: '/admin/ai', icon: Brain },
  { name: 'Integraciones', href: '/admin/integrations', icon: Zap },
  { name: 'Base de Datos', href: '/admin/database', icon: Database },
  { name: 'API Management', href: '/admin/api', icon: BarChart3 },
  { name: 'Auditoría', href: '/admin/audit', icon: Activity },
  { name: 'Mensajería', href: '/admin/messaging', icon: Mail },
  { name: 'Gestión Manual', href: '/admin/manual', icon: FileText },
  { name: 'Cumplimiento LOPD', href: '/admin/compliance', icon: ShieldIcon },
  { name: 'Configuración', href: '/admin/settings', icon: Settings },
];

export default function AdminLayout() {
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      // Import signOut from auth context
      const { useAuth } = await import('../../lib/auth-context');
      const { signOut } = useAuth();
      await signOut();
      navigate('/landing', { replace: true });
    } catch (error) {
      console.error('Error during logout:', error);
      // Always navigate to landing even if logout fails
      navigate('/landing', { replace: true });
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sidebar */}
      <div className="fixed inset-y-0 left-0 z-50 w-64 bg-white shadow-lg">
        <div className="flex h-16 items-center justify-center border-b border-gray-200 px-3">
          <Logo size="md" />
          <div className="ml-3 flex items-center bg-red-100 px-2 py-1 rounded text-xs text-red-800 font-semibold">
            <Shield className="h-3 w-3 mr-1" />
            ADMIN
          </div>
        </div>
        
        <nav className="mt-8 px-4">
          <ul className="space-y-2">
            {navigation.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.name}>
                  <NavLink
                    to={item.href}
                    end={item.href === '/admin'}
                    className={({ isActive }) =>
                      [
                        'group relative flex items-center px-4 py-3 text-sm font-medium rounded-lg transition-all duration-200',
                        isActive ? 'bg-green-100 text-green-700' : 'text-gray-700 hover:bg-gray-100'
                      ].join(' ')
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <span className="absolute left-0 top-0 bottom-0 w-1 bg-green-600 rounded-r-full nav-indicator" />
                        )}
                        <Icon className="mr-3 h-5 w-5" />
                        {item.name}
                      </>
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="absolute bottom-4 left-4 right-4">
          <button
            onClick={handleLogout}
            className="flex w-full items-center px-4 py-3 text-sm font-medium text-red-600 rounded-lg hover:bg-red-50 transition-colors"
          >
            <LogOut className="mr-3 h-5 w-5" />
            Cerrar Sesión
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="pl-64">
        <div className="flex h-16 items-center justify-between bg-white px-6 shadow-sm">
          <h1 className="text-xl font-semibold text-gray-800">
            Panel de Administración
          </h1>
          <div className="flex items-center space-x-4">
            <Shield className="h-5 w-5 text-green-600" />
            <span className="text-sm font-medium text-gray-700">
              admin@constructia.com
            </span>
            <span className="text-xs px-2 py-1 rounded bg-green-100 text-green-700 font-semibold">
              ADMIN
            </span>
          </div>
        </div>
        
        <main className="p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}