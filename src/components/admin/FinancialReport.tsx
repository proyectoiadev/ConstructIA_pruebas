import React, { useState, useEffect } from 'react';
import { 
  DollarSign, 
  TrendingUp, 
  TrendingDown,
  Calendar,
  Download,
  RefreshCw,
  FileText,
  CreditCard,
  Users,
  Package,
  AlertCircle,
  CheckCircle,
  Clock,
  BarChart3,
  PieChart,
  ArrowUp,
  ArrowDown,
  Printer,
  FileDown,
  Eye
} from 'lucide-react';
import { getAllReceipts, getAllClients, calculateDynamicKPIs } from '../../lib/supabase';
import { RecurringReceiptsService } from '../../lib/recurring-receipts-service';
import { ReportGeneratorService } from '../../lib/report-generator-service';
import { useModal } from '../../hooks/useModal';
import ConfirmModal from '../common/ConfirmModal';

interface FinancialMetrics {
  totalRevenue: number;
  monthlyRecurring: number;
  pendingPayments: number;
  paidThisMonth: number;
  averageTicket: number;
  growthRate: number;
  activeSubscriptions: number;
  churnedRevenue: number;
}

export default function FinancialReport() {
  const { modalConfig, showAlert, showConfirm, closeModal } = useModal();
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState<FinancialMetrics | null>(null);
  const [receipts, setReceipts] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [generationStats, setGenerationStats] = useState<any>(null);
  const [selectedPeriod, setSelectedPeriod] = useState<'month' | 'quarter' | 'year'>('month');
  const [showRecurringModal, setShowRecurringModal] = useState(false);
  const [generatingReceipts, setGeneratingReceipts] = useState(false);
  const [reportHTML, setReportHTML] = useState<string | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [generatingReport, setGeneratingReport] = useState(false);

  useEffect(() => {
    loadFinancialData();
  }, [selectedPeriod]);

  const loadFinancialData = async () => {
    try {
      setLoading(true);
      
      console.log('📊 [FinancialReport] Loading financial data...');
      
      const [receiptsData, clientsData, kpis, recGenStats] = await Promise.all([
        getAllReceipts(),
        getAllClients(),
        calculateDynamicKPIs(),
        RecurringReceiptsService.getGenerationStats(6)
      ]);

      console.log('📊 [FinancialReport] Data loaded:', {
        receipts: receiptsData?.length || 0,
        clients: clientsData?.length || 0,
        stats: recGenStats
      });

      setReceipts(receiptsData || []);
      setClients(clientsData || []);
      setGenerationStats(recGenStats);

      // Calculate metrics
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      
      const monthlyReceipts = (receiptsData || []).filter(r => 
        new Date(r.created_at) >= startOfMonth
      );

      const totalRevenue = (receiptsData || [])
        .filter(r => r.status === 'paid')
        .reduce((sum, r) => sum + (r.amount || 0), 0);

      const pendingPayments = (receiptsData || [])
        .filter(r => r.status === 'pending')
        .reduce((sum, r) => sum + (r.amount || 0), 0);

      const paidThisMonth = monthlyReceipts
        .filter(r => r.status === 'paid')
        .reduce((sum, r) => sum + (r.amount || 0), 0);

      const monthlyRecurring = clientsData
        .filter(c => c.subscription_status === 'active')
        .reduce((sum, c) => {
          const prices: any = {
            'basic': 29.99,
            'professional': 79.99,
            'enterprise': 199.99,
            'custom': 0
          };
          return sum + (prices[c.subscription_plan?.toLowerCase()] || 79.99);
        }, 0);

      const activeSubscriptions = clientsData.filter(c => c.subscription_status === 'active').length;

      const calculatedMetrics: FinancialMetrics = {
        totalRevenue,
        monthlyRecurring,
        pendingPayments,
        paidThisMonth,
        averageTicket: totalRevenue / (receiptsData.length || 1),
        growthRate: kpis.monthlyRevenueData.length > 1 
          ? ((kpis.monthlyRevenueData[5] - kpis.monthlyRevenueData[4]) / (kpis.monthlyRevenueData[4] || 1)) * 100
          : 0,
        activeSubscriptions,
        churnedRevenue: 0 // Calculate from churned clients
      };

      setMetrics(calculatedMetrics);

    } catch (error) {
      console.error('Error loading financial data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateMonthlyReceipts = async () => {
    const confirmed = await showConfirm(
      '¿Generar recibos mensuales para todas las suscripciones activas?\n\nEsto creará recibos para el mes actual.',
      'info',
      'Generar',
      '📅'
    );
    
    if (!confirmed) {
      return;
    }

    try {
      setGeneratingReceipts(true);
      const results = await RecurringReceiptsService.generateMonthlyReceipts();
      
      await showAlert(
        `✅ Generación de recibos completada:\n\n` +
        `✓ Exitosos: ${results.success}\n` +
        `✗ Fallidos: ${results.failed}\n` +
        `⏭ Omitidos: ${results.skipped}\n\n` +
        `Ver detalles en la consola.`,
        'success'
      );

      // Reload data
      await loadFinancialData();
    } catch (error) {
      console.error('Error generating receipts:', error);
      await showAlert(`Error al generar recibos: ${error instanceof Error ? error.message : 'Error desconocido'}`, 'error');
    } finally {
      setGeneratingReceipts(false);
      setShowRecurringModal(false);
    }
  };

  const handleGenerateFinancialReport = async () => {
    try {
      setGeneratingReport(true);
      console.log('📊 Generating financial report with AI...');
      
      const html = await ReportGeneratorService.generateFinancialReport();
      setReportHTML(html);
      setShowReportModal(true);
      
      console.log('✅ Report generated successfully');
    } catch (error) {
      console.error('Error generating report:', error);
      await showAlert(`Error al generar reporte: ${error instanceof Error ? error.message : 'Error desconocido'}`, 'error');
    } finally {
      setGeneratingReport(false);
    }
  };

  const handleGeneratePlatformReport = async () => {
    try {
      setGeneratingReport(true);
      console.log('📊 Generating platform report with AI...');
      
      const html = await ReportGeneratorService.generatePlatformReport();
      setReportHTML(html);
      setShowReportModal(true);
      
      console.log('✅ Report generated successfully');
    } catch (error) {
      console.error('Error generating report:', error);
      await showAlert(`Error al generar reporte: ${error instanceof Error ? error.message : 'Error desconocido'}`, 'error');
    } finally {
      setGeneratingReport(false);
    }
  };

  const handleGenerateClientReport = async (clientId: string) => {
    try {
      setGeneratingReport(true);
      console.log('📊 Generating client report with AI for:', clientId);
      
      const html = await ReportGeneratorService.generateClientReport(clientId);
      setReportHTML(html);
      setShowReportModal(true);
      
      console.log('✅ Report generated successfully');
    } catch (error) {
      console.error('Error generating report:', error);
      await showAlert(`Error al generar reporte: ${error instanceof Error ? error.message : 'Error desconocido'}`, 'error');
    } finally {
      setGeneratingReport(false);
    }
  };

  const downloadReportAsHTML = () => {
    if (!reportHTML) return;
    
    const blob = new Blob([reportHTML], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reporte-constructia-${new Date().toISOString().slice(0, 10)}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportToCSV = () => {
    const csv = [
      ['Número', 'Cliente', 'Fecha', 'Monto', 'Estado', 'Plan', 'Método de Pago'].join(','),
      ...receipts.map(r => [
        r.receipt_number,
        r.client_company_name || 'N/A',
        new Date(r.created_at).toLocaleDateString(),
        `${r.amount?.toFixed(2)} ${r.currency}`,
        r.status,
        r.subscription_plan || 'N/A',
        r.payment_method || 'N/A'
      ].join(','))
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reporte-financiero-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <RefreshCw className="w-8 h-8 text-emerald-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Reporte Financiero</h2>
          <p className="text-sm text-gray-600 mt-1">
            Análisis detallado de ingresos, facturación y suscripciones
          </p>
        </div>
        <div className="flex gap-3 flex-wrap">
          <button
            onClick={handleGenerateFinancialReport}
            disabled={generatingReport}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            <Printer className="w-4 h-4" />
            {generatingReport ? 'Generando...' : 'Reporte Financiero A4'}
          </button>
          <button
            onClick={handleGeneratePlatformReport}
            disabled={generatingReport}
            className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50"
          >
            <BarChart3 className="w-4 h-4" />
            {generatingReport ? 'Generando...' : 'Reporte Plataforma A4'}
          </button>
          <button
            onClick={() => setShowRecurringModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700"
          >
            <Calendar className="w-4 h-4" />
            Generar Recibos Mensuales
          </button>
          <button
            onClick={exportToCSV}
            className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
          >
            <Download className="w-4 h-4" />
            Exportar CSV
          </button>
          <button
            onClick={loadFinancialData}
            className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
          >
            <RefreshCw className="w-4 h-4" />
            Actualizar
          </button>
        </div>
      </div>

      {/* Key Metrics */}
      {metrics && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-emerald-100 rounded-lg">
                <DollarSign className="w-6 h-6 text-emerald-600" />
              </div>
              <span className="flex items-center text-sm text-emerald-600">
                <TrendingUp className="w-4 h-4 mr-1" />
                {metrics.growthRate.toFixed(1)}%
              </span>
            </div>
            <p className="text-sm text-gray-600 mb-1">Ingresos Totales</p>
            <p className="text-2xl font-bold text-gray-900">
              €{metrics.totalRevenue.toLocaleString('es-ES', { minimumFractionDigits: 2 })}
            </p>
          </div>

          <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-blue-100 rounded-lg">
                <TrendingUp className="w-6 h-6 text-blue-600" />
              </div>
            </div>
            <p className="text-sm text-gray-600 mb-1">MRR (Mensual Recurrente)</p>
            <p className="text-2xl font-bold text-gray-900">
              €{metrics.monthlyRecurring.toLocaleString('es-ES', { minimumFractionDigits: 2 })}
            </p>
            <p className="text-xs text-gray-500 mt-1">{metrics.activeSubscriptions} suscripciones activas</p>
          </div>

          <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-amber-100 rounded-lg">
                <Clock className="w-6 h-6 text-amber-600" />
              </div>
            </div>
            <p className="text-sm text-gray-600 mb-1">Pagos Pendientes</p>
            <p className="text-2xl font-bold text-gray-900">
              €{metrics.pendingPayments.toLocaleString('es-ES', { minimumFractionDigits: 2 })}
            </p>
          </div>

          <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-purple-100 rounded-lg">
                <BarChart3 className="w-6 h-6 text-purple-600" />
              </div>
            </div>
            <p className="text-sm text-gray-600 mb-1">Cobrado Este Mes</p>
            <p className="text-2xl font-bold text-gray-900">
              €{metrics.paidThisMonth.toLocaleString('es-ES', { minimumFractionDigits: 2 })}
            </p>
          </div>
        </div>
      )}

      {/* Reportes Imprimibles A4 con IA */}
      <div className="bg-gradient-to-br from-blue-50 to-purple-50 p-6 rounded-lg shadow-sm border border-blue-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <Printer className="w-5 h-5 text-blue-600" />
          Reportes Profesionales A4 con Análisis de IA
        </h3>
        <p className="text-sm text-gray-600 mb-6">
          Genera reportes imprimibles en formato A4 con análisis automático de IA, gráficos profesionales y diseño BI. 
          Perfectos para presentaciones ejecutivas e informes de gestión.
        </p>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Reporte Financiero */}
          <div className="bg-white p-6 rounded-lg border-2 border-blue-200 hover:border-blue-400 transition-all cursor-pointer"
               onClick={handleGenerateFinancialReport}>
            <div className="flex items-center gap-3 mb-3">
              <div className="p-3 bg-blue-100 rounded-lg">
                <DollarSign className="w-6 h-6 text-blue-600" />
              </div>
              <h4 className="font-semibold text-gray-900">Reporte Financiero</h4>
            </div>
            <p className="text-sm text-gray-600 mb-4">
              Análisis completo de ingresos, MRR, facturación y tendencias con insights de IA.
            </p>
            <button
              disabled={generatingReport}
              className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 text-sm font-medium"
            >
              {generatingReport ? 'Generando con IA...' : 'Generar Reporte'}
            </button>
          </div>

          {/* Reporte de Plataforma */}
          <div className="bg-white p-6 rounded-lg border-2 border-purple-200 hover:border-purple-400 transition-all cursor-pointer"
               onClick={handleGeneratePlatformReport}>
            <div className="flex items-center gap-3 mb-3">
              <div className="p-3 bg-purple-100 rounded-lg">
                <BarChart3 className="w-6 h-6 text-purple-600" />
              </div>
              <h4 className="font-semibold text-gray-900">Reporte de Plataforma</h4>
            </div>
            <p className="text-sm text-gray-600 mb-4">
              KPIs generales, análisis de clientes, fortalezas y áreas de mejora con IA.
            </p>
            <button
              disabled={generatingReport}
              className="w-full px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 text-sm font-medium"
            >
              {generatingReport ? 'Generando con IA...' : 'Generar Reporte'}
            </button>
          </div>

          {/* Reportes por Cliente */}
          <div className="bg-white p-6 rounded-lg border-2 border-emerald-200">
            <div className="flex items-center gap-3 mb-3">
              <div className="p-3 bg-emerald-100 rounded-lg">
                <Users className="w-6 h-6 text-emerald-600" />
              </div>
              <h4 className="font-semibold text-gray-900">Reportes por Cliente</h4>
            </div>
            <p className="text-sm text-gray-600 mb-4">
              Selecciona un cliente para generar su reporte individual con métricas y análisis de IA.
            </p>
            <select
              onChange={(e) => {
                if (e.target.value) {
                  handleGenerateClientReport(e.target.value);
                  e.target.value = ''; // Reset select
                }
              }}
              disabled={generatingReport || clients.length === 0}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 disabled:opacity-50 text-sm"
            >
              <option value="">Seleccionar cliente...</option>
              {clients.map(client => (
                <option key={client.id} value={client.id}>
                  {client.company_name} - {client.subscription_plan}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Generation Stats */}
      {generationStats && (
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-emerald-600" />
            Estadísticas de Generación de Recibos (Últimos 6 meses)
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div>
              <p className="text-sm text-gray-600">Total Recibos</p>
              <p className="text-xl font-bold text-gray-900">{generationStats.total}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Pendientes</p>
              <p className="text-xl font-bold text-amber-600">{generationStats.pending}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Pagados</p>
              <p className="text-xl font-bold text-emerald-600">{generationStats.paid}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Monto Total</p>
              <p className="text-xl font-bold text-gray-900">
                €{generationStats.total_amount.toLocaleString('es-ES', { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>

          {/* Monthly breakdown */}
          <div className="space-y-2">
            <p className="text-sm font-medium text-gray-700">Por Mes:</p>
            {Object.entries(generationStats.by_month || {})
              .sort((a, b) => b[0].localeCompare(a[0]))
              .slice(0, 6)
              .map(([month, stats]: [string, any]) => (
                <div key={month} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <span className="text-sm font-medium text-gray-700">
                    {new Date(month + '-01').toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}
                  </span>
                  <div className="flex items-center gap-4 text-sm">
                    <span className="text-gray-600">{stats.count} recibos</span>
                    <span className="text-emerald-600 font-medium">{stats.paid} pagados</span>
                    <span className="text-amber-600">{stats.pending} pendientes</span>
                    <span className="font-bold text-gray-900">
                      €{stats.amount.toLocaleString('es-ES', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Recent Receipts Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-6 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <FileText className="w-5 h-5 text-emerald-600" />
            Recibos Recientes
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Número
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Cliente
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Fecha
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Plan
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Monto
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Estado
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Método
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {receipts.slice(0, 20).map((receipt) => (
                <tr key={receipt.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    {receipt.receipt_number}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {receipt.client_company_name || 'N/A'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {new Date(receipt.created_at).toLocaleDateString('es-ES')}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {receipt.subscription_plan || 'N/A'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    €{receipt.amount?.toFixed(2)} {receipt.currency}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {receipt.status === 'paid' && (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
                        <CheckCircle className="w-3 h-3 mr-1" />
                        Pagado
                      </span>
                    )}
                    {receipt.status === 'pending' && (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                        <Clock className="w-3 h-3 mr-1" />
                        Pendiente
                      </span>
                    )}
                    {receipt.status === 'failed' && (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                        <AlertCircle className="w-3 h-3 mr-1" />
                        Fallido
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {receipt.payment_method || 'N/A'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recurring Receipts Modal */}
      {showRecurringModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-bold text-gray-900 mb-4">
              Generar Recibos Mensuales
            </h3>
            <p className="text-sm text-gray-600 mb-6">
              Esta acción generará recibos automáticos para todas las suscripciones activas del mes actual.
            </p>
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-6">
              <p className="text-sm text-amber-800">
                ⚠️ Los recibos ya existentes para este mes serán omitidos automáticamente.
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={handleGenerateMonthlyReceipts}
                disabled={generatingReceipts}
                className="flex-1 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50"
              >
                {generatingReceipts ? (
                  <span className="flex items-center justify-center gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Generando...
                  </span>
                ) : (
                  'Generar Recibos'
                )}
              </button>
              <button
                onClick={() => setShowRecurringModal(false)}
                disabled={generatingReceipts}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 disabled:opacity-50"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Preview Modal */}
      {showReportModal && reportHTML && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg w-full max-w-6xl h-[90vh] flex flex-col">
            <div className="p-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-lg font-bold text-gray-900">
                Vista Previa del Reporte A4
              </h3>
              <div className="flex gap-2">
                <button
                  onClick={downloadReportAsHTML}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  <FileDown className="w-4 h-4" />
                  Descargar HTML
                </button>
                <button
                  onClick={() => {
                    const printWindow = window.open('', '_blank');
                    if (printWindow) {
                      printWindow.document.write(reportHTML);
                      printWindow.document.close();
                      printWindow.focus();
                      setTimeout(() => printWindow.print(), 500);
                    }
                  }}
                  className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700"
                >
                  <Printer className="w-4 h-4" />
                  Imprimir/PDF
                </button>
                <button
                  onClick={() => setShowReportModal(false)}
                  className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
                >
                  Cerrar
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto p-4">
              <iframe
                srcDoc={reportHTML}
                className="w-full h-full border-0 bg-white"
                title="Report Preview"
              />
            </div>
          </div>
        </div>
      )}

      {/* Confirm Modal */}
      <ConfirmModal
        isOpen={modalConfig.isOpen}
        onClose={closeModal}
        onConfirm={modalConfig.onConfirm}
        onCancel={modalConfig.onCancel}
        title={modalConfig.title}
        message={modalConfig.message}
        type={modalConfig.type}
        emoji={modalConfig.emoji}
        details={modalConfig.details}
        confirmText={modalConfig.confirmText}
        cancelText={modalConfig.cancelText}
      />
    </div>
  );
}
