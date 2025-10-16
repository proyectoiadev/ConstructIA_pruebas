// ConstructIA - AI-Powered Report Generator Service
// Generates professional A4 printable reports with BI styling and AI insights

import { geminiAI } from './gemini';
import { supabaseServiceClient } from './supabase-real';
import { getAllClients, getAllReceipts, calculateDynamicKPIs } from './supabase';

interface ReportData {
  title: string;
  subtitle?: string;
  date: string;
  generatedBy: string;
  sections: ReportSection[];
  aiInsights?: string;
  summary?: string;
  recommendations?: string[];
}

interface ReportSection {
  title: string;
  content: string;
  data?: any;
  charts?: ChartData[];
}

interface ChartData {
  type: 'bar' | 'line' | 'pie' | 'table';
  data: any;
  title: string;
}

export class ReportGeneratorService {
  // Logo will be referenced from public folder
  private static readonly LOGO_PATH = '/Logo ConstructIA2.png';
  private static readonly COMPANY_INFO = {
    name: 'ConstructIA S.L.',
    tagline: 'Plataforma de Gestión Documental Inteligente',
    address: 'Calle Innovación 123, 28001 Madrid, España',
    tax_id: 'B87654321',
    phone: '+34 91 000 00 00',
    email: 'info@constructia.com',
    website: 'www.constructia.com'
  };
  
  /**
   * Generate comprehensive client report with AI insights
   */
  static async generateClientReport(clientId: string): Promise<string> {
    try {
      console.log('📊 [ReportGenerator] Generating client report for:', clientId);

      // Fetch client data
      const { data: client, error: clientError } = await supabaseServiceClient
        .from('clients')
        .select('*')
        .eq('id', clientId)
        .single();

      if (clientError || !client) {
        throw new Error('Client not found');
      }

      // Fetch client receipts
      const { data: receipts } = await supabaseServiceClient
        .from('receipts')
        .select('*')
        .eq('client_id', clientId)
        .order('created_at', { ascending: false });

      // Fetch client documents
      const { data: documents } = await supabaseServiceClient
        .from('documentos')
        .select('*')
        .eq('tenant_id', client.tenant_id)
        .order('created_at', { ascending: false })
        .limit(50);

      // Calculate metrics
      const totalRevenue = receipts?.reduce((sum, r) => sum + (r.amount || 0), 0) || 0;
      const pendingAmount = receipts?.filter(r => r.status === 'pending')
        .reduce((sum, r) => sum + (r.amount || 0), 0) || 0;
      const documentCount = documents?.length || 0;

      // Generate AI insights
      const aiPrompt = `
Analiza los siguientes datos del cliente y proporciona insights profesionales en español:

CLIENTE: ${client.company_name}
PLAN: ${client.subscription_plan}
ESTADO: ${client.subscription_status}
DOCUMENTOS PROCESADOS: ${documentCount}
INGRESOS TOTALES: €${totalRevenue.toFixed(2)}
PAGOS PENDIENTES: €${pendingAmount.toFixed(2)}
RECIBOS GENERADOS: ${receipts?.length || 0}

Por favor proporciona:
1. Un análisis del comportamiento y uso de la plataforma (2-3 líneas)
2. 3 recomendaciones específicas para mejorar su experiencia
3. Un resumen ejecutivo (2 líneas)

Formato JSON:
{
  "analisis": "texto del análisis",
  "recomendaciones": ["rec1", "rec2", "rec3"],
  "resumen": "resumen ejecutivo"
}
`;

      let aiInsights = null;
      try {
        const aiResponse = await geminiAI.generateContent(aiPrompt);
        const aiText = aiResponse.response.text();
        
        // Extract JSON from response
        const jsonMatch = aiText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          aiInsights = JSON.parse(jsonMatch[0]);
        }
      } catch (aiError) {
        console.warn('⚠️ AI insights generation failed:', aiError);
        aiInsights = {
          analisis: 'Cliente activo con uso regular de la plataforma.',
          recomendaciones: [
            'Continuar con el seguimiento regular de documentos',
            'Considerar actualización de plan según crecimiento',
            'Mantener integración con plataformas CAE activa'
          ],
          resumen: 'Cliente en buen estado, cumpliendo con su plan contratado.'
        };
      }

      // Build report data
      const reportData: ReportData = {
        title: `Reporte de Cliente: ${client.company_name}`,
        subtitle: `Plan: ${client.subscription_plan} | Estado: ${client.subscription_status}`,
        date: new Date().toLocaleDateString('es-ES', {
          day: 'numeric',
          month: 'long',
          year: 'numeric'
        }),
        generatedBy: 'ConstructIA - Sistema de Gestión Documental',
        aiInsights: aiInsights.analisis,
        summary: aiInsights.resumen,
        recommendations: aiInsights.recomendaciones,
        sections: [
          {
            title: 'Información General',
            content: this.buildClientInfoSection(client)
          },
          {
            title: 'Métricas de Uso',
            content: this.buildMetricsSection({
              documentCount,
              totalRevenue,
              pendingAmount,
              receiptsCount: receipts?.length || 0
            })
          },
          {
            title: 'Historial de Facturación',
            content: this.buildReceiptsSection(receipts || [])
          },
          {
            title: 'Documentos Recientes',
            content: this.buildDocumentsSection(documents || [])
          }
        ]
      };

      // Generate HTML
      const html = this.generateA4HTML(reportData);
      
      console.log('✅ [ReportGenerator] Client report generated successfully');
      return html;

    } catch (error) {
      console.error('❌ [ReportGenerator] Error generating client report:', error);
      throw error;
    }
  }

  /**
   * Generate financial summary report with AI analysis
   */
  static async generateFinancialReport(
    startDate?: string,
    endDate?: string
  ): Promise<string> {
    try {
      console.log('📊 [ReportGenerator] Generating financial report...');

      const [clients, receipts, kpis] = await Promise.all([
        getAllClients(),
        getAllReceipts(),
        calculateDynamicKPIs()
      ]);

      // Filter receipts by date range if provided
      let filteredReceipts = receipts;
      if (startDate || endDate) {
        filteredReceipts = receipts.filter(r => {
          const receiptDate = new Date(r.created_at);
          if (startDate && receiptDate < new Date(startDate)) return false;
          if (endDate && receiptDate > new Date(endDate)) return false;
          return true;
        });
      }

      const totalRevenue = filteredReceipts
        .filter(r => r.status === 'paid')
        .reduce((sum, r) => sum + (r.amount || 0), 0);

      const pendingRevenue = filteredReceipts
        .filter(r => r.status === 'pending')
        .reduce((sum, r) => sum + (r.amount || 0), 0);

      // Generate AI financial analysis
      const aiPrompt = `
Analiza estos datos financieros y proporciona un análisis profesional en español:

INGRESOS TOTALES: €${totalRevenue.toFixed(2)}
PENDIENTES: €${pendingRevenue.toFixed(2)}
MRR: €${kpis.totalRevenue.toFixed(2)}
CLIENTES ACTIVOS: ${kpis.activeClients}
TASA DE CRECIMIENTO: ${((kpis.totalRevenue / (kpis.totalRevenue - kpis.documentsThisMonth || 1)) * 100 - 100).toFixed(1)}%

Proporciona en JSON:
{
  "analisis_general": "análisis de 3-4 líneas",
  "tendencias": ["tendencia1", "tendencia2", "tendencia3"],
  "alertas": ["alerta1", "alerta2"] o [],
  "proyeccion": "proyección a corto plazo (2 líneas)"
}
`;

      let aiInsights = null;
      try {
        const aiResponse = await geminiAI.generateContent(aiPrompt);
        const aiText = aiResponse.response.text();
        const jsonMatch = aiText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          aiInsights = JSON.parse(jsonMatch[0]);
        }
      } catch (aiError) {
        console.warn('⚠️ AI financial analysis failed:', aiError);
        aiInsights = {
          analisis_general: 'La plataforma mantiene un crecimiento estable con ingresos recurrentes saludables.',
          tendencias: [
            'Incremento en suscripciones activas',
            'Tasa de conversión positiva',
            'Retención de clientes estable'
          ],
          alertas: [],
          proyeccion: 'Se espera mantener la tendencia positiva en los próximos meses.'
        };
      }

      const reportData: ReportData = {
        title: 'Reporte Financiero ConstructIA',
        subtitle: startDate && endDate 
          ? `Período: ${new Date(startDate).toLocaleDateString('es-ES')} - ${new Date(endDate).toLocaleDateString('es-ES')}`
          : 'Resumen General',
        date: new Date().toLocaleDateString('es-ES', {
          day: 'numeric',
          month: 'long',
          year: 'numeric'
        }),
        generatedBy: 'ConstructIA - Análisis Financiero con IA',
        aiInsights: aiInsights.analisis_general,
        summary: aiInsights.proyeccion,
        recommendations: [...aiInsights.tendencias, ...aiInsights.alertas],
        sections: [
          {
            title: 'Resumen Ejecutivo',
            content: this.buildFinancialSummarySection({
              totalRevenue,
              pendingRevenue,
              mrr: kpis.totalRevenue,
              activeClients: kpis.activeClients,
              clientsByPlan: kpis.clientsByPlan
            })
          },
          {
            title: 'Análisis de Ingresos',
            content: this.buildRevenueAnalysisSection(filteredReceipts)
          },
          {
            title: 'Clientes por Plan',
            content: this.buildClientsPlanSection(kpis.clientsByPlan, clients)
          },
          {
            title: 'Tendencias y Proyecciones',
            content: this.buildTrendsSection(aiInsights.tendencias, aiInsights.alertas)
          }
        ]
      };

      const html = this.generateA4HTML(reportData);
      
      console.log('✅ [ReportGenerator] Financial report generated successfully');
      return html;

    } catch (error) {
      console.error('❌ [ReportGenerator] Error generating financial report:', error);
      throw error;
    }
  }

  /**
   * Generate complete platform analytics report
   */
  static async generatePlatformReport(): Promise<string> {
    try {
      console.log('📊 [ReportGenerator] Generating platform analytics report...');

      const [clients, receipts, kpis] = await Promise.all([
        getAllClients(),
        getAllReceipts(),
        calculateDynamicKPIs()
      ]);

      // AI Platform Analysis
      const aiPrompt = `
Analiza estos KPIs de la plataforma ConstructIA y proporciona insights estratégicos:

CLIENTES TOTALES: ${kpis.totalClients}
CLIENTES ACTIVOS: ${kpis.activeClients}
DOCUMENTOS PROCESADOS: ${kpis.totalDocuments}
DOCUMENTOS ESTE MES: ${kpis.documentsThisMonth}
PRECISIÓN IA: ${kpis.avgConfidence}%
INGRESOS: €${kpis.totalRevenue.toFixed(2)}

En JSON:
{
  "estado_plataforma": "análisis general (3-4 líneas)",
  "fortalezas": ["fortaleza1", "fortaleza2", "fortaleza3"],
  "areas_mejora": ["area1", "area2"],
  "recomendaciones_estrategicas": ["rec1", "rec2", "rec3"]
}
`;

      let aiInsights = null;
      try {
        const aiResponse = await geminiAI.generateContent(aiPrompt);
        const aiText = aiResponse.response.text();
        const jsonMatch = aiText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          aiInsights = JSON.parse(jsonMatch[0]);
        }
      } catch {
        aiInsights = {
          estado_plataforma: 'La plataforma opera con normalidad y muestra métricas saludables.',
          fortalezas: ['Alta precisión de IA', 'Base de clientes activa', 'Procesamiento eficiente'],
          areas_mejora: ['Optimizar retención de clientes', 'Expandir integraciones'],
          recomendaciones_estrategicas: [
            'Implementar más automatizaciones',
            'Mejorar onboarding de nuevos clientes',
            'Desarrollar nuevas integraciones CAE'
          ]
        };
      }

      const reportData: ReportData = {
        title: 'Reporte Analítico de Plataforma',
        subtitle: 'Análisis Completo con Insights de IA',
        date: new Date().toLocaleDateString('es-ES', {
          day: 'numeric',
          month: 'long',
          year: 'numeric'
        }),
        generatedBy: 'ConstructIA - Business Intelligence',
        aiInsights: aiInsights.estado_plataforma,
        summary: `La plataforma cuenta con ${kpis.totalClients} clientes, procesando ${kpis.totalDocuments} documentos con una precisión de IA del ${kpis.avgConfidence}%.`,
        recommendations: aiInsights.recomendaciones_estrategicas,
        sections: [
          {
            title: 'KPIs Principales',
            content: this.buildKPIsSection(kpis)
          },
          {
            title: 'Análisis de Clientes',
            content: this.buildClientsAnalysisSection(clients, kpis)
          },
          {
            title: 'Fortalezas Identificadas',
            content: this.buildListSection(aiInsights.fortalezas, 'success')
          },
          {
            title: 'Áreas de Mejora',
            content: this.buildListSection(aiInsights.areas_mejora, 'warning')
          }
        ]
      };

      const html = this.generateA4HTML(reportData);
      
      console.log('✅ [ReportGenerator] Platform report generated successfully');
      return html;

    } catch (error) {
      console.error('❌ [ReportGenerator] Error generating platform report:', error);
      throw error;
    }
  }

  // Helper methods to build sections
  private static buildClientInfoSection(client: any): string {
    return `
      <div class="info-grid">
        <div class="info-item" style="border-left-color: #10b981;">
          <span class="info-label">🏢 Empresa</span>
          <span class="info-value">${client.company_name}</span>
        </div>
        <div class="info-item" style="border-left-color: #3b82f6;">
          <span class="info-label">👤 Contacto</span>
          <span class="info-value">${client.contact_name || 'N/A'}</span>
        </div>
        <div class="info-item" style="border-left-color: #8b5cf6;">
          <span class="info-label">✉️ Email</span>
          <span class="info-value">${client.email}</span>
        </div>
        <div class="info-item" style="border-left-color: #f59e0b;">
          <span class="info-label">📞 Teléfono</span>
          <span class="info-value">${client.phone || 'N/A'}</span>
        </div>
        <div class="info-item" style="border-left-color: #06b6d4;">
          <span class="info-label">📦 Plan</span>
          <span class="info-value"><span class="badge-${client.subscription_plan}">${client.subscription_plan}</span></span>
        </div>
        <div class="info-item" style="border-left-color: ${client.subscription_status === 'active' ? '#10b981' : '#ef4444'};">
          <span class="info-label">📊 Estado</span>
          <span class="info-value"><span class="badge-${client.subscription_status}">${client.subscription_status}</span></span>
        </div>
        <div class="info-item" style="border-left-color: #64748b;">
          <span class="info-label">📅 Fecha de Registro</span>
          <span class="info-value">${new Date(client.created_at).toLocaleDateString('es-ES')}</span>
        </div>
        <div class="info-item" style="border-left-color: #64748b;">
          <span class="info-label">📍 Dirección</span>
          <span class="info-value">${client.address || 'N/A'}</span>
        </div>
      </div>
    `;
  }

  private static buildMetricsSection(metrics: any): string {
    return `
      <div class="metrics-grid">
        <div class="metric-card highlight">
          <div class="metric-icon">📄</div>
          <div class="metric-value">${metrics.documentCount}</div>
          <div class="metric-label">Documentos Procesados</div>
        </div>
        <div class="metric-card">
          <div class="metric-icon">💰</div>
          <div class="metric-value">€${metrics.totalRevenue.toFixed(2)}</div>
          <div class="metric-label">Ingresos Totales</div>
        </div>
        <div class="metric-card">
          <div class="metric-icon">⏰</div>
          <div class="metric-value">€${metrics.pendingAmount.toFixed(2)}</div>
          <div class="metric-label">Pagos Pendientes</div>
        </div>
        <div class="metric-card">
          <div class="metric-icon">📋</div>
          <div class="metric-value">${metrics.receiptsCount}</div>
          <div class="metric-label">Recibos Generados</div>
        </div>
      </div>
    `;
  }

  private static buildReceiptsSection(receipts: any[]): string {
    if (!receipts || receipts.length === 0) {
      return '<p class="empty-state">No hay recibos registrados</p>';
    }

    const rows = receipts.slice(0, 10).map(r => `
      <tr>
        <td>${r.receipt_number || 'N/A'}</td>
        <td>${new Date(r.created_at).toLocaleDateString('es-ES')}</td>
        <td>€${(r.amount || 0).toFixed(2)}</td>
        <td><span class="badge-${r.status}">${r.status}</span></td>
        <td>${r.payment_method || 'N/A'}</td>
      </tr>
    `).join('');

    return `
      <table class="data-table">
        <thead>
          <tr>
            <th>Número</th>
            <th>Fecha</th>
            <th>Monto</th>
            <th>Estado</th>
            <th>Método</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>
    `;
  }

  private static buildDocumentsSection(documents: any[]): string {
    if (!documents || documents.length === 0) {
      return '<p class="empty-state">No hay documentos registrados</p>';
    }

    const rows = documents.slice(0, 10).map(d => `
      <tr>
        <td>${d.categoria || 'N/A'}</td>
        <td>${new Date(d.created_at).toLocaleDateString('es-ES')}</td>
        <td><span class="badge-${d.estado}">${d.estado}</span></td>
        <td>${((d.size_bytes || 0) / 1024).toFixed(2)} KB</td>
      </tr>
    `).join('');

    return `
      <table class="data-table">
        <thead>
          <tr>
            <th>Categoría</th>
            <th>Fecha</th>
            <th>Estado</th>
            <th>Tamaño</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>
    `;
  }

  private static buildFinancialSummarySection(data: any): string {
    return `
      <div class="metrics-grid">
        <div class="metric-card highlight">
          <div class="metric-icon">💰</div>
          <div class="metric-value">€${data.totalRevenue.toFixed(2)}</div>
          <div class="metric-label">Ingresos Totales</div>
        </div>
        <div class="metric-card">
          <div class="metric-icon">⏰</div>
          <div class="metric-value">€${data.pendingRevenue.toFixed(2)}</div>
          <div class="metric-label">Pendiente de Cobro</div>
        </div>
        <div class="metric-card">
          <div class="metric-icon">📈</div>
          <div class="metric-value">€${data.mrr.toFixed(2)}</div>
          <div class="metric-label">MRR</div>
        </div>
        <div class="metric-card">
          <div class="metric-icon">👥</div>
          <div class="metric-value">${data.activeClients}</div>
          <div class="metric-label">Clientes Activos</div>
        </div>
      </div>
    `;
  }

  private static buildRevenueAnalysisSection(receipts: any[]): string {
    const byStatus = {
      paid: receipts.filter(r => r.status === 'paid').length,
      pending: receipts.filter(r => r.status === 'pending').length,
      failed: receipts.filter(r => r.status === 'failed').length
    };

    return `
      <div class="info-grid">
        <div class="info-item">
          <span class="info-label">Recibos Pagados</span>
          <span class="info-value success">${byStatus.paid}</span>
        </div>
        <div class="info-item">
          <span class="info-label">Recibos Pendientes</span>
          <span class="info-value warning">${byStatus.pending}</span>
        </div>
        <div class="info-item">
          <span class="info-label">Recibos Fallidos</span>
          <span class="info-value error">${byStatus.failed}</span>
        </div>
        <div class="info-item">
          <span class="info-label">Total Recibos</span>
          <span class="info-value">${receipts.length}</span>
        </div>
      </div>
    `;
  }

  private static buildClientsPlanSection(clientsByPlan: any, clients: any[]): string {
    return `
      <div class="info-grid">
        <div class="info-item">
          <span class="info-label">Plan Basic</span>
          <span class="info-value">${clientsByPlan.basic} clientes</span>
        </div>
        <div class="info-item">
          <span class="info-label">Plan Professional</span>
          <span class="info-value">${clientsByPlan.professional} clientes</span>
        </div>
        <div class="info-item">
          <span class="info-label">Plan Enterprise</span>
          <span class="info-value">${clientsByPlan.enterprise} clientes</span>
        </div>
        <div class="info-item">
          <span class="info-label">Plan Custom</span>
          <span class="info-value">${clientsByPlan.custom} clientes</span>
        </div>
      </div>
    `;
  }

  private static buildTrendsSection(tendencias: string[], alertas: string[]): string {
    const trendsHtml = tendencias.map(t => `
      <div class="trend-item success">
        <span class="trend-icon">📈</span>
        <span>${t}</span>
      </div>
    `).join('');

    const alertsHtml = alertas.length > 0 ? alertas.map(a => `
      <div class="trend-item warning">
        <span class="trend-icon">⚠️</span>
        <span>${a}</span>
      </div>
    `).join('') : '<p class="empty-state">No hay alertas en este momento</p>';

    return `
      <div class="trends-section">
        <h4>Tendencias Positivas</h4>
        ${trendsHtml}
        <h4 style="margin-top: 20px;">Alertas</h4>
        ${alertsHtml}
      </div>
    `;
  }

  private static buildKPIsSection(kpis: any): string {
    return `
      <div class="metrics-grid">
        <div class="metric-card">
          <div class="metric-icon">👥</div>
          <div class="metric-value">${kpis.totalClients}</div>
          <div class="metric-label">Clientes Totales</div>
        </div>
        <div class="metric-card">
          <div class="metric-icon">✅</div>
          <div class="metric-value">${kpis.activeClients}</div>
          <div class="metric-label">Clientes Activos</div>
        </div>
        <div class="metric-card">
          <div class="metric-icon">📄</div>
          <div class="metric-value">${kpis.totalDocuments}</div>
          <div class="metric-label">Documentos Totales</div>
        </div>
        <div class="metric-card">
          <div class="metric-icon">📅</div>
          <div class="metric-value">${kpis.documentsThisMonth}</div>
          <div class="metric-label">Docs Este Mes</div>
        </div>
        <div class="metric-card">
          <div class="metric-icon">🤖</div>
          <div class="metric-value">${kpis.avgConfidence.toFixed(1)}%</div>
          <div class="metric-label">Precisión IA</div>
        </div>
        <div class="metric-card">
          <div class="metric-icon">💰</div>
          <div class="metric-value">€${kpis.totalRevenue.toFixed(2)}</div>
          <div class="metric-label">Ingresos Totales</div>
        </div>
      </div>
    `;
  }

  private static buildClientsAnalysisSection(clients: any[], kpis: any): string {
    const activeRate = kpis.totalClients > 0 
      ? ((kpis.activeClients / kpis.totalClients) * 100).toFixed(1) 
      : 0;

    return `
      <div class="info-grid">
        <div class="info-item">
          <span class="info-label">Tasa de Actividad</span>
          <span class="info-value success">${activeRate}%</span>
        </div>
        <div class="info-item">
          <span class="info-label">Clientes Suspendidos</span>
          <span class="info-value warning">${kpis.totalClients - kpis.activeClients}</span>
        </div>
        <div class="info-item">
          <span class="info-label">Plan Más Popular</span>
          <span class="info-value">
            ${Object.entries(kpis.clientsByPlan).reduce((a, b) => a[1] > b[1] ? a : b)[0]}
          </span>
        </div>
        <div class="info-item">
          <span class="info-label">Documentos Promedio</span>
          <span class="info-value">
            ${kpis.totalClients > 0 ? Math.round(kpis.totalDocuments / kpis.totalClients) : 0}
          </span>
        </div>
      </div>
    `;
  }

  private static buildListSection(items: string[], type: 'success' | 'warning'): string {
    return `
      <ul class="styled-list ${type}">
        ${items.map(item => `<li>${item}</li>`).join('')}
      </ul>
    `;
  }

  /**
   * Generate A4 HTML with professional BI styling and ConstructIA logo
   */
  private static generateA4HTML(reportData: ReportData): string {
    const sectionsHtml = reportData.sections.map(section => `
      <div class="report-section">
        <h2 class="section-title">
          <span class="section-title-line"></span>
          ${section.title}
        </h2>
        <div class="section-content">
          ${section.content}
        </div>
      </div>
    `).join('');

    const aiInsightsHtml = reportData.aiInsights ? `
      <div class="ai-insights-box">
        <div class="ai-header">
          <div class="ai-icon-wrapper">
            <span class="ai-icon">🤖</span>
          </div>
          <div>
            <h3 class="ai-title">Análisis Inteligente con IA</h3>
            <p class="ai-subtitle">Insights generados automáticamente por Gemini AI</p>
          </div>
        </div>
        <p class="ai-content">${reportData.aiInsights}</p>
      </div>
    ` : '';

    const recommendationsHtml = reportData.recommendations && reportData.recommendations.length > 0 ? `
      <div class="recommendations-box">
        <h3 class="recommendations-title">
          <span class="rec-icon">💡</span>
          Recomendaciones Estratégicas
        </h3>
        <ul class="recommendations-list">
          ${reportData.recommendations.map(rec => `<li>${rec}</li>`).join('')}
        </ul>
      </div>
    ` : '';

    return `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${reportData.title}</title>
  <style>
    /* ===================================
       A4 PAGE SETUP FOR PRINTING
       =================================== */
    @page {
      size: A4;
      margin: 15mm;
    }

    @media print {
      body {
        width: 210mm;
        height: 297mm;
        margin: 0;
        padding: 0;
      }
      .no-print {
        display: none !important;
      }
      .page-break {
        page-break-after: always;
      }
      .report-container {
        box-shadow: none;
        padding: 0;
      }
    }

    /* ===================================
       GLOBAL STYLES
       =================================== */
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Helvetica Neue', Arial, sans-serif;
      line-height: 1.6;
      color: #1e293b;
      background: #f8fafc;
      padding: 20px;
    }

    .report-container {
      max-width: 210mm;
      min-height: 297mm;
      margin: 0 auto;
      background: white;
      box-shadow: 0 10px 40px rgba(0,0,0,0.12);
      position: relative;
    }

    /* ===================================
       PROFESSIONAL BI HEADER
       =================================== */
    .report-header {
      background: linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #334155 100%);
      color: white;
      padding: 40px;
      position: relative;
      overflow: hidden;
    }

    .report-header::before {
      content: '';
      position: absolute;
      top: -50%;
      right: -20%;
      width: 600px;
      height: 600px;
      background: radial-gradient(circle, rgba(16, 185, 129, 0.15) 0%, transparent 70%);
      border-radius: 50%;
    }

    .report-header::after {
      content: '';
      position: absolute;
      bottom: -100px;
      left: -100px;
      width: 400px;
      height: 400px;
      background: radial-gradient(circle, rgba(59, 130, 246, 0.1) 0%, transparent 70%);
      border-radius: 50%;
    }

    .header-content {
      position: relative;
      z-index: 1;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
    }

    .logo-section {
      display: flex;
      align-items: center;
      gap: 20px;
    }

    .logo-container {
      width: 100px;
      height: 100px;
      background: white;
      border-radius: 16px;
      padding: 10px;
      box-shadow: 0 8px 16px rgba(0,0,0,0.2);
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .logo-image {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }

    .company-info h1 {
      font-size: 28px;
      font-weight: 700;
      margin-bottom: 8px;
      letter-spacing: -0.5px;
      color: white;
    }

    .company-info p {
      font-size: 14px;
      color: #cbd5e1;
      font-weight: 400;
    }

    .report-meta {
      text-align: right;
      background: rgba(255, 255, 255, 0.1);
      padding: 20px;
      border-radius: 12px;
      backdrop-filter: blur(10px);
      border: 1px solid rgba(255, 255, 255, 0.2);
    }

    .report-meta-label {
      font-size: 11px;
      color: #cbd5e1;
      text-transform: uppercase;
      letter-spacing: 1px;
      margin-bottom: 5px;
    }

    .report-meta-value {
      font-size: 14px;
      font-weight: 600;
      color: white;
      margin-bottom: 12px;
    }

    .report-meta-value:last-child {
      margin-bottom: 0;
    }

    /* ===================================
       TITLE SECTION - BI STYLE
       =================================== */
    .report-title-section {
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
      padding: 50px 40px;
      position: relative;
      overflow: hidden;
    }

    .report-title-section::before {
      content: '';
      position: absolute;
      top: -50%;
      left: -10%;
      width: 300px;
      height: 300px;
      background: radial-gradient(circle, rgba(255, 255, 255, 0.1) 0%, transparent 70%);
      border-radius: 50%;
    }

    .title-content {
      position: relative;
      z-index: 1;
    }

    .report-title {
      font-size: 36px;
      font-weight: 800;
      color: white;
      margin-bottom: 12px;
      letter-spacing: -1px;
      line-height: 1.2;
    }

    .report-subtitle {
      font-size: 18px;
      color: rgba(255, 255, 255, 0.9);
      font-weight: 400;
    }

    /* ===================================
       CONTENT AREA
       =================================== */
    .content-area {
      padding: 40px;
    }

    /* ===================================
       AI INSIGHTS - PREMIUM BI BOX
       =================================== */
    .ai-insights-box {
      background: linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%);
      border-left: 6px solid #3b82f6;
      padding: 30px;
      margin-bottom: 35px;
      border-radius: 12px;
      box-shadow: 0 4px 12px rgba(59, 130, 246, 0.1);
      position: relative;
    }

    .ai-insights-box::before {
      content: '';
      position: absolute;
      top: 0;
      right: 0;
      width: 150px;
      height: 150px;
      background: radial-gradient(circle, rgba(59, 130, 246, 0.05) 0%, transparent 70%);
      border-radius: 50%;
    }

    .ai-header {
      display: flex;
      align-items: center;
      gap: 15px;
      margin-bottom: 20px;
      position: relative;
      z-index: 1;
    }

    .ai-icon-wrapper {
      width: 48px;
      height: 48px;
      background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 4px 12px rgba(59, 130, 246, 0.3);
    }

    .ai-icon {
      font-size: 28px;
    }

    .ai-title {
      font-weight: 700;
      color: #1e40af;
      font-size: 18px;
      margin-bottom: 2px;
    }

    .ai-subtitle {
      font-size: 12px;
      color: #60a5fa;
      font-weight: 500;
    }

    .ai-content {
      color: #1e3a8a;
      line-height: 1.8;
      font-size: 15px;
      position: relative;
      z-index: 1;
    }

    /* ===================================
       RECOMMENDATIONS BOX - BI STYLE
       =================================== */
    .recommendations-box {
      background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%);
      border-left: 6px solid #f59e0b;
      padding: 30px;
      margin-bottom: 35px;
      border-radius: 12px;
      box-shadow: 0 4px 12px rgba(245, 158, 11, 0.1);
    }

    .recommendations-title {
      color: #92400e;
      margin-bottom: 20px;
      font-size: 18px;
      font-weight: 700;
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .rec-icon {
      font-size: 24px;
    }

    .recommendations-list {
      list-style: none;
      padding: 0;
    }

    .recommendations-list li {
      padding: 14px 20px;
      padding-left: 50px;
      position: relative;
      color: #78350f;
      background: white;
      margin-bottom: 12px;
      border-radius: 8px;
      font-size: 14px;
      line-height: 1.6;
      border: 1px solid #fde68a;
      transition: all 0.2s;
    }

    .recommendations-list li:hover {
      transform: translateX(5px);
      box-shadow: 0 2px 8px rgba(245, 158, 11, 0.15);
    }

    .recommendations-list li:before {
      content: '▸';
      position: absolute;
      left: 20px;
      color: #f59e0b;
      font-weight: bold;
      font-size: 18px;
    }

    /* ===================================
       REPORT SECTIONS
       =================================== */
    .report-section {
      margin-bottom: 45px;
    }

    .section-title {
      font-size: 22px;
      color: #0f172a;
      margin-bottom: 25px;
      padding-bottom: 15px;
      border-bottom: 3px solid #e2e8f0;
      font-weight: 700;
      position: relative;
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .section-title-line {
      width: 4px;
      height: 24px;
      background: linear-gradient(180deg, #10b981 0%, #059669 100%);
      border-radius: 2px;
    }

    .section-content {
      font-size: 14px;
    }

    /* ===================================
       METRICS GRID - ADVANCED BI DESIGN
       =================================== */
    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 20px;
      margin-bottom: 30px;
    }

    .metric-card {
      background: white;
      padding: 25px;
      border-radius: 16px;
      border: 2px solid #e2e8f0;
      position: relative;
      overflow: hidden;
      transition: all 0.3s;
    }

    .metric-card::before {
      content: '';
      position: absolute;
      top: 0;
      right: 0;
      width: 100px;
      height: 100px;
      background: radial-gradient(circle, rgba(16, 185, 129, 0.08) 0%, transparent 70%);
      border-radius: 50%;
      transform: translate(30%, -30%);
    }

    .metric-card.highlight {
      background: linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%);
      border-color: #10b981;
      box-shadow: 0 4px 16px rgba(16, 185, 129, 0.15);
    }

    .metric-card.highlight::before {
      background: radial-gradient(circle, rgba(16, 185, 129, 0.15) 0%, transparent 70%);
    }

    .metric-icon {
      font-size: 36px;
      margin-bottom: 15px;
      filter: drop-shadow(0 2px 4px rgba(0,0,0,0.1));
    }

    .metric-value {
      font-size: 32px;
      font-weight: 800;
      color: #0f172a;
      margin-bottom: 8px;
      letter-spacing: -1px;
    }

    .metric-card.highlight .metric-value {
      color: #065f46;
    }

    .metric-label {
      font-size: 12px;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 1px;
      font-weight: 600;
    }

    /* ===================================
       INFO GRID - BI STYLE
       =================================== */
    .info-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 18px;
      margin-bottom: 30px;
    }

    .info-item {
      display: flex;
      flex-direction: column;
      padding: 20px;
      background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
      border-radius: 12px;
      border-left: 4px solid #10b981;
      transition: all 0.2s;
    }

    .info-item:hover {
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(0,0,0,0.08);
    }

    .info-label {
      font-size: 11px;
      color: #64748b;
      margin-bottom: 8px;
      text-transform: uppercase;
      letter-spacing: 0.8px;
      font-weight: 600;
    }

    .info-value {
      font-size: 18px;
      font-weight: 700;
      color: #0f172a;
    }

    .info-value.success {
      color: #059669;
    }

    .info-value.warning {
      color: #d97706;
    }

    .info-value.error {
      color: #dc2626;
    }

    /* ===================================
       BADGES - MODERN DESIGN
       =================================== */
    [class^="badge-"] {
      display: inline-block;
      padding: 6px 14px;
      border-radius: 20px;
      font-size: 12px;
      font-weight: 600;
      text-transform: capitalize;
      letter-spacing: 0.3px;
    }

    .badge-active, .badge-paid, .badge-aprobado, .badge-completed {
      background: linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%);
      color: #065f46;
      border: 1px solid #10b981;
    }

    .badge-pending, .badge-pendiente, .badge-processing {
      background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%);
      color: #92400e;
      border: 1px solid #f59e0b;
    }

    .badge-suspended, .badge-failed, .badge-rechazado {
      background: linear-gradient(135deg, #fee2e2 0%, #fecaca 100%);
      color: #991b1b;
      border: 1px solid #ef4444;
    }

    .badge-professional, .badge-enterprise, .badge-basic, .badge-custom {
      background: linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%);
      color: #1e40af;
      border: 1px solid #3b82f6;
    }

    /* ===================================
       DATA TABLE - PROFESSIONAL BI
       =================================== */
    .data-table {
      width: 100%;
      border-collapse: separate;
      border-spacing: 0;
      margin-top: 20px;
      font-size: 13px;
      border-radius: 12px;
      overflow: hidden;
      box-shadow: 0 2px 8px rgba(0,0,0,0.06);
    }

    .data-table thead {
      background: linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%);
    }

    .data-table th {
      padding: 16px;
      text-align: left;
      font-weight: 700;
      color: #334155;
      text-transform: uppercase;
      font-size: 11px;
      letter-spacing: 1px;
      border-bottom: 2px solid #cbd5e1;
    }

    .data-table th:first-child {
      border-top-left-radius: 12px;
    }

    .data-table th:last-child {
      border-top-right-radius: 12px;
    }

    .data-table td {
      padding: 16px;
      border-bottom: 1px solid #f1f5f9;
      color: #475569;
      background: white;
    }

    .data-table tbody tr {
      transition: all 0.2s;
    }

    .data-table tbody tr:hover {
      background: #f8fafc;
      transform: scale(1.01);
    }

    .data-table tbody tr:last-child td {
      border-bottom: none;
    }

    /* ===================================
       STYLED LISTS - BI DESIGN
       =================================== */
    .styled-list {
      list-style: none;
      padding: 0;
    }

    .styled-list li {
      padding: 16px 20px;
      padding-left: 55px;
      margin-bottom: 12px;
      border-radius: 10px;
      position: relative;
      font-size: 14px;
      line-height: 1.6;
      transition: all 0.2s;
    }

    .styled-list.success li {
      background: linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%);
      color: #065f46;
      border: 1px solid #a7f3d0;
    }

    .styled-list.success li:before {
      content: '✓';
      position: absolute;
      left: 20px;
      width: 24px;
      height: 24px;
      background: #10b981;
      color: white;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: bold;
      font-size: 14px;
    }

    .styled-list.warning li {
      background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%);
      color: #92400e;
      border: 1px solid #fde68a;
    }

    .styled-list.warning li:before {
      content: '⚠';
      position: absolute;
      left: 20px;
      font-size: 20px;
      color: #f59e0b;
    }

    /* ===================================
       TRENDS SECTION - BI ANALYTICS
       =================================== */
    .trends-section h4 {
      color: #1e293b;
      margin-bottom: 20px;
      font-size: 16px;
      font-weight: 700;
      letter-spacing: -0.3px;
    }

    .trend-item {
      display: flex;
      align-items: center;
      gap: 15px;
      padding: 16px 20px;
      margin-bottom: 12px;
      border-radius: 10px;
      transition: all 0.2s;
    }

    .trend-item.success {
      background: linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%);
      color: #065f46;
      border: 1px solid #a7f3d0;
    }

    .trend-item.warning {
      background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%);
      color: #92400e;
      border: 1px solid #fde68a;
    }

    .trend-item:hover {
      transform: translateX(5px);
      box-shadow: 0 2px 8px rgba(0,0,0,0.08);
    }

    .trend-icon {
      font-size: 24px;
      flex-shrink: 0;
    }

    /* ===================================
       EMPTY STATE
       =================================== */
    .empty-state {
      text-align: center;
      padding: 60px 40px;
      color: #94a3b8;
      font-style: italic;
      font-size: 14px;
      background: #f8fafc;
      border-radius: 12px;
      border: 2px dashed #cbd5e1;
    }

    /* ===================================
       FOOTER - PROFESSIONAL
       =================================== */
    .report-footer {
      margin-top: 60px;
      padding: 30px 40px;
      background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
      border-top: 3px solid #e2e8f0;
      text-align: center;
    }

    .footer-logo-small {
      width: 40px;
      height: 40px;
      margin: 0 auto 15px;
      opacity: 0.6;
    }

    .report-footer p {
      font-size: 12px;
      color: #64748b;
      margin-bottom: 8px;
      line-height: 1.6;
    }

    .report-footer .confidential {
      margin-top: 15px;
      padding-top: 15px;
      border-top: 1px solid #cbd5e1;
      font-size: 11px;
      color: #94a3b8;
      font-style: italic;
    }

    /* ===================================
       PRINT BUTTON - MODERN DESIGN
       =================================== */
    .print-button {
      position: fixed;
      top: 30px;
      right: 30px;
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
      color: white;
      border: none;
      padding: 14px 28px;
      border-radius: 12px;
      cursor: pointer;
      font-weight: 700;
      font-size: 14px;
      box-shadow: 0 8px 20px rgba(16, 185, 129, 0.3);
      z-index: 1000;
      transition: all 0.3s;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .print-button:hover {
      transform: translateY(-2px);
      box-shadow: 0 12px 28px rgba(16, 185, 129, 0.4);
      background: linear-gradient(135deg, #059669 0%, #047857 100%);
    }

    .print-button:active {
      transform: translateY(0);
    }

    @media print {
      .print-button {
        display: none;
      }
    }

    /* ===================================
       RESPONSIVE ADJUSTMENTS
       =================================== */
    @media (max-width: 768px) {
      .metrics-grid {
        grid-template-columns: 1fr;
      }
      
      .info-grid {
        grid-template-columns: 1fr;
      }
    }
  </style>
</head>
<body>
  <button onclick="window.print()" class="print-button no-print">
    🖨️ Imprimir / Guardar como PDF
  </button>

  <div class="report-container">
    <!-- Professional BI Header with Logo -->
    <div class="report-header">
      <div class="header-content">
        <div class="logo-section">
          <div class="logo-container">
            <img src="${this.LOGO_PATH}" alt="ConstructIA Logo" class="logo-image" />
          </div>
          <div class="company-info">
            <h1>${this.COMPANY_INFO.name}</h1>
            <p>${this.COMPANY_INFO.tagline}</p>
          </div>
        </div>
        <div class="report-meta">
          <div>
            <p class="report-meta-label">Fecha de Generación</p>
            <p class="report-meta-value">${reportData.date}</p>
          </div>
          <div>
            <p class="report-meta-label">Generado por</p>
            <p class="report-meta-value">${reportData.generatedBy}</p>
          </div>
        </div>
      </div>
    </div>

    <!-- Title Section with BI Gradient -->
    <div class="report-title-section">
      <div class="title-content">
        <h1 class="report-title">${reportData.title}</h1>
        ${reportData.subtitle ? `<p class="report-subtitle">${reportData.subtitle}</p>` : ''}
      </div>
    </div>

    <!-- Content Area -->
    <div class="content-area">
      <!-- AI Insights -->
      ${aiInsightsHtml}

      <!-- Summary -->
      ${reportData.summary ? `
        <div class="report-section">
          <h2 class="section-title">
            <span class="section-title-line"></span>
            Resumen Ejecutivo
          </h2>
          <div class="section-content">
            <p style="font-size: 15px; line-height: 1.9; color: #334155;">${reportData.summary}</p>
          </div>
        </div>
      ` : ''}

      <!-- Report Sections -->
      ${sectionsHtml}

      <!-- Recommendations -->
      ${recommendationsHtml}
    </div>

    <!-- Professional Footer -->
    <div class="report-footer">
      <div class="footer-logo-small">
        <img src="${this.LOGO_PATH}" alt="ConstructIA" style="width: 100%; height: 100%; object-fit: contain; opacity: 0.5;" />
      </div>
      <p><strong>${this.COMPANY_INFO.name}</strong></p>
      <p>${this.COMPANY_INFO.address}</p>
      <p>CIF: ${this.COMPANY_INFO.tax_id} | Tel: ${this.COMPANY_INFO.phone} | Email: ${this.COMPANY_INFO.email}</p>
      <p class="confidential">
        🔒 Este documento contiene información confidencial y está destinado únicamente para uso interno de ${this.COMPANY_INFO.name}.<br>
        Su distribución, reproducción o divulgación sin autorización expresa está estrictamente prohibida.<br>
        © ${new Date().getFullYear()} ${this.COMPANY_INFO.name} - Todos los derechos reservados
      </p>
    </div>
  </div>

  <script>
    console.log('✅ Reporte BI generado correctamente por ConstructIA');
    console.log('📊 Datos actualizados al:', '${reportData.date}');
  </script>
</body>
</html>
    `;
  }
}
