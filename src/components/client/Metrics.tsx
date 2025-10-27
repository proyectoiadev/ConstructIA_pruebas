import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  TrendingUp,
  FileText,
  Clock,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  Calendar,
  Target,
  Activity
} from 'lucide-react';
import { useAuth } from '../../lib/auth-context';
import { useSuspensionStatus } from '../../hooks/useSuspensionStatus';
import { supabaseServiceClient } from '../../lib/supabase-real';
import { getAllTenantDocumentsNoRLS } from '../../lib/supabase-real';

interface MetricsData {
  totalDocuments: number;
  documentsThisMonth: number;
  avgConfidence: number;
  processingTime: number;
  successRate: number;
  documentsByType: { [key: string]: number };
  documentsByStatus: { [key: string]: number };
  monthlyProgress: number[];
}

export default function Metrics() {
  const { user } = useAuth();
  const { isSuspended, suspensionReason } = useSuspensionStatus();
  const [loading, setLoading] = useState(true);
  const [documentos, setDocumentos] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<MetricsData>({
    totalDocuments: 0,
    documentsThisMonth: 0,
    avgConfidence: 0,
    processingTime: 0,
    successRate: 0,
    documentsByType: {},
    documentsByStatus: {},
    monthlyProgress: []
  });
  
  const [selectedPeriod, setSelectedPeriod] = useState('month');

  useEffect(() => {
    loadDocumentsAndCalculateMetrics();
  }, [user?.tenant_id, selectedPeriod]);

  const loadDocumentsAndCalculateMetrics = async () => {
    try {
      setLoading(true);
      
      if (!user?.tenant_id) {
        console.log('⚠️ [Metrics] No tenant_id available');
        return;
      }

      console.log('📊 [Metrics] Loading documents for tenant:', user.tenant_id);
      
      // Load documents directly from database
      const docs = await getAllTenantDocumentsNoRLS(user.tenant_id);
      setDocumentos(docs);
      
      console.log(`✅ [Metrics] Loaded ${docs.length} documents`);
      
      // Calculate metrics based on selected period
      calculateMetrics(docs);
    } catch (error) {
      console.error('❌ [Metrics] Error loading documents:', error);
    } finally {
      setLoading(false);
    }
  };

  const refreshData = () => {
    loadDocumentsAndCalculateMetrics();
  };

  const calculateMetrics = (docs: any[]) => {
    try {
      if (docs.length === 0) {
        console.log('ℹ️ [Metrics] No documents to calculate metrics');
        return;
      }

      console.log(`📊 [Metrics] Calculating metrics for ${docs.length} documents, period: ${selectedPeriod}`);

      // Filter documents by selected period
      const now = new Date();
      let filteredDocs = docs;
      
      if (selectedPeriod === 'month') {
        // Current month
        filteredDocs = docs.filter(doc => {
          const docDate = new Date(doc.created_at);
          return docDate.getMonth() === now.getMonth() && 
                 docDate.getFullYear() === now.getFullYear();
        });
      } else if (selectedPeriod === 'quarter') {
        // Last 3 months
        const threeMonthsAgo = new Date();
        threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
        filteredDocs = docs.filter(doc => new Date(doc.created_at) >= threeMonthsAgo);
      } else if (selectedPeriod === 'semester') {
        // Last 6 months
        const sixMonthsAgo = new Date();
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
        filteredDocs = docs.filter(doc => new Date(doc.created_at) >= sixMonthsAgo);
      } else if (selectedPeriod === 'year') {
        // Last 12 months
        const oneYearAgo = new Date();
        oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
        filteredDocs = docs.filter(doc => new Date(doc.created_at) >= oneYearAgo);
      }
      // 'all' uses all documents
      
      console.log(`📊 [Metrics] Filtered to ${filteredDocs.length} documents for period: ${selectedPeriod}`);

      // Calculate for current month (always)
      const currentMonth = now.getMonth();
      const currentYear = now.getFullYear();
      
      const documentsThisMonth = docs.filter(doc => {
        const docDate = new Date(doc.created_at);
        return docDate.getMonth() === currentMonth && docDate.getFullYear() === currentYear;
      }).length;
      
      // Calculate average confidence from real data
      const avgConfidence = filteredDocs.length > 0 
        ? filteredDocs.reduce((sum, d) => {
            const confidence = d.metadatos?.ai_extraction?.confianza?.categoria_probable || 0.85;
            return sum + (confidence * 100);
          }, 0) / filteredDocs.length
        : 0;
      
      const completedDocs = filteredDocs.filter(d => d.estado === 'aprobado').length;
      const successRate = filteredDocs.length > 0 ? (completedDocs / filteredDocs.length) * 100 : 0;
      
      // Agrupar por tipo
      const documentsByType: { [key: string]: number } = {};
      filteredDocs.forEach(doc => {
        const type = doc.categoria || 'Sin clasificar';
        documentsByType[type] = (documentsByType[type] || 0) + 1;
      });
      
      // Agrupar por estado
      const documentsByStatus: { [key: string]: number } = {};
      filteredDocs.forEach(doc => {
        const status = doc.estado === 'aprobado' ? 'completed' : 
                      doc.estado === 'pendiente' ? 'processing' : 
                      doc.estado === 'rechazado' ? 'error' : 'pending';
        documentsByStatus[status] = (documentsByStatus[status] || 0) + 1;
      });
      
      // Calcular progreso mensual (últimos 6 meses)
      const monthlyProgress = [];
      for (let i = 5; i >= 0; i--) {
        const targetDate = new Date();
        targetDate.setMonth(targetDate.getMonth() - i);
        
        const docsInMonth = docs.filter(doc => {
          const docDate = new Date(doc.created_at);
          return docDate.getMonth() === targetDate.getMonth() && 
                 docDate.getFullYear() === targetDate.getFullYear();
        }).length;
        
        monthlyProgress.push(docsInMonth);
      }
      
      const newMetrics = {
        totalDocuments: filteredDocs.length,
        documentsThisMonth,
        avgConfidence: Math.round(avgConfidence * 10) / 10,
        processingTime: 2.3, // Valor estimado
        successRate: Math.round(successRate * 10) / 10,
        documentsByType,
        documentsByStatus,
        monthlyProgress
      };
      
      console.log('📊 [Metrics] Calculated metrics:', newMetrics);
      setMetrics(newMetrics);
      
    } catch (error) {
      console.error('❌ [Metrics] Error calculating metrics:', error);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex items-center space-x-3">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <span className="text-gray-600">Cargando métricas...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <AlertCircle className="w-8 h-8 text-red-500 mx-auto mb-4" />
          <p className="text-red-600 mb-4">{error}</p>
          <button
            onClick={refreshData}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      {/* Suspension Info */}
      {isSuspended && (
        <div className="bg-blue-50 border-l-4 border-blue-500 rounded-lg p-4">
          <div className="flex items-start">
            <AlertCircle className="w-6 h-6 text-blue-600 mr-3 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <h3 className="font-semibold text-blue-900 mb-1">
                Cuenta Suspendida - Métricas Históricas Disponibles
              </h3>
              <p className="text-blue-800 text-sm">
                Puedes ver tus métricas históricas, pero la actualización de datos en tiempo real no está disponible mientras tu cuenta esté suspendida.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Métricas y Análisis</h1>
          <p className="text-gray-600">Analiza el rendimiento de tu gestión documental</p>
          <div className="mt-2 bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-medium inline-block">
            🔒 DATOS AISLADOS - Métricas del tenant
          </div>
        </div>
        <div className="flex items-center space-x-4">
          <select
            value={selectedPeriod}
            onChange={(e) => setSelectedPeriod(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="week">Esta semana</option>
            <option value="month">Este mes</option>
            <option value="quarter">Este trimestre</option>
            <option value="year">Este año</option>
          </select>
          <button 
            onClick={refreshData}
            className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Actualizar
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Documentos</p>
              <p className="text-2xl font-bold text-gray-900">{metrics.totalDocuments}</p>
            </div>
            <FileText className="w-8 h-8 text-blue-600" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Este Mes</p>
              <p className="text-2xl font-bold text-gray-900">{metrics.documentsThisMonth}</p>
            </div>
            <Calendar className="w-8 h-8 text-green-600" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Precisión IA</p>
              <p className="text-2xl font-bold text-gray-900">{metrics.avgConfidence}%</p>
            </div>
            <Target className="w-8 h-8 text-purple-600" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Tasa de Éxito</p>
              <p className="text-2xl font-bold text-gray-900">{metrics.successRate}%</p>
            </div>
            <CheckCircle className="w-8 h-8 text-green-600" />
          </div>
        </div>
      </div>

      {/* Simple Charts with CSS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Progreso Mensual</h3>
          <div className="space-y-3">
            {metrics.monthlyProgress.map((value, index) => {
              const maxValue = Math.max(...metrics.monthlyProgress, 1);
              const percentage = (value / maxValue) * 100;
              const months = ['Hace 5 meses', 'Hace 4 meses', 'Hace 3 meses', 'Hace 2 meses', 'Mes pasado', 'Este mes'];
              
              return (
                <div key={index} className="flex items-center justify-between">
                  <span className="text-sm text-gray-600 w-24">{months[index]}</span>
                  <div className="flex-1 mx-4">
                    <div className="w-full bg-gray-200 rounded-full h-3">
                      <div 
                        className="bg-blue-600 h-3 rounded-full transition-all duration-300"
                        style={{ width: `${percentage}%` }}
                      ></div>
                    </div>
                  </div>
                  <span className="text-sm font-medium text-gray-900 w-8">{value}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Documentos por Tipo</h3>
          <div className="space-y-3">
            {Object.entries(metrics.documentsByType).map(([type, count], index) => {
              const total = Object.values(metrics.documentsByType).reduce((sum, val) => sum + val, 0);
              const percentage = total > 0 ? (count / total) * 100 : 0;
              const colors = ['bg-blue-500', 'bg-green-500', 'bg-yellow-500', 'bg-red-500', 'bg-purple-500', 'bg-pink-500'];
              
              return (
                <div key={type} className="flex items-center justify-between">
                  <div className="flex items-center">
                    <div className={`w-3 h-3 rounded-full mr-3 ${colors[index % colors.length]}`}></div>
                    <span className="text-sm text-gray-600">{type || 'Sin clasificar'}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-20 bg-gray-200 rounded-full h-2">
                      <div 
                        className={`h-2 rounded-full ${colors[index % colors.length]}`}
                        style={{ width: `${percentage}%` }}
                      ></div>
                    </div>
                    <span className="text-sm font-medium text-gray-900 w-8">{count}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Estado de Documentos</h3>
          <div className="space-y-3">
            {Object.entries(metrics.documentsByStatus).map(([status, count], index) => {
              const total = Object.values(metrics.documentsByStatus).reduce((sum, val) => sum + val, 0);
              const percentage = total > 0 ? (count / total) * 100 : 0;
              const statusColors = {
                'completed': 'bg-green-500',
                'uploaded_to_obralia': 'bg-blue-500',
                'processing': 'bg-yellow-500',
                'classified': 'bg-purple-500',
                'pending': 'bg-gray-500',
                'error': 'bg-red-500'
              };
              const statusLabels = {
                'completed': 'Completado',
                'uploaded_to_obralia': 'Subido a Obralia',
                'processing': 'Procesando',
                'classified': 'Clasificado',
                'pending': 'Pendiente',
                'error': 'Error'
              };
              
              return (
                <div key={status} className="flex items-center justify-between">
                  <div className="flex items-center">
                    <div className={`w-3 h-3 rounded-full mr-3 ${statusColors[status as keyof typeof statusColors] || 'bg-gray-500'}`}></div>
                    <span className="text-sm text-gray-600">{statusLabels[status as keyof typeof statusLabels] || status}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-20 bg-gray-200 rounded-full h-2">
                      <div 
                        className={`h-2 rounded-full ${statusColors[status as keyof typeof statusColors] || 'bg-gray-500'}`}
                        style={{ width: `${percentage}%` }}
                      ></div>
                    </div>
                    <span className="text-sm font-medium text-gray-900 w-8">{count}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Métricas de Rendimiento</h3>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-gray-600">Tiempo promedio de procesamiento</span>
              <span className="font-semibold text-blue-600">{metrics.processingTime}s</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">Precisión de clasificación</span>
              <span className="font-semibold text-green-600">{metrics.avgConfidence}%</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">Tasa de éxito</span>
              <span className="font-semibold text-purple-600">{metrics.successRate}%</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">Documentos este mes</span>
              <span className="font-semibold text-orange-600">{metrics.documentsThisMonth}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Insights */}
      <div className="bg-white rounded-lg shadow-sm border p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
          <Activity className="w-5 h-5 mr-2" />
          Insights y Recomendaciones
        </h3>
        <div className="space-y-3">
          {metrics.avgConfidence >= 90 && (
            <div className="flex items-center p-3 bg-green-50 rounded-lg">
              <CheckCircle className="w-5 h-5 text-green-500 mr-3" />
              <div>
                <p className="font-medium text-green-800">Excelente precisión de IA</p>
                <p className="text-sm text-green-700">
                  Tu precisión promedio de {metrics.avgConfidence}% está por encima del promedio
                </p>
              </div>
            </div>
          )}
          
          {metrics.documentsThisMonth > 0 && (
            <div className="flex items-center p-3 bg-blue-50 rounded-lg">
              <TrendingUp className="w-5 h-5 text-blue-500 mr-3" />
              <div>
                <p className="font-medium text-blue-800">Actividad constante</p>
                <p className="text-sm text-blue-700">
                  Has procesado {metrics.documentsThisMonth} documentos este mes
                </p>
              </div>
            </div>
          )}
          
          {metrics.successRate < 80 && (
            <div className="flex items-center p-3 bg-yellow-50 rounded-lg">
              <AlertCircle className="w-5 h-5 text-yellow-500 mr-3" />
              <div>
                <p className="font-medium text-yellow-800">Oportunidad de mejora</p>
                <p className="text-sm text-yellow-700">
                  Tu tasa de éxito es del {metrics.successRate}%. Considera revisar la calidad de los documentos
                </p>
              </div>
            </div>
          )}
          
          {metrics.totalDocuments === 0 && (
            <div className="flex items-center p-3 bg-gray-50 rounded-lg">
              <FileText className="w-5 h-5 text-gray-500 mr-3" />
              <div>
                <p className="font-medium text-gray-800">Sin documentos</p>
                <p className="text-sm text-gray-700">
                  Comienza subiendo documentos para ver métricas detalladas
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}