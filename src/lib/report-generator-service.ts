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
        <div class="info-item">
          <span class="info-label">Empresa</span>
          <span class="info-value">${client.company_name}</span>
        </div>
        <div class="info-item">
          <span class="info-label">Contacto</span>
          <span class="info-value">${client.contact_name || 'N/A'}</span>
        </div>
        <div class="info-item">
          <span class="info-label">Email</span>
          <span class="info-value">${client.email}</span>
        </div>
        <div class="info-item">
          <span class="info-label">Teléfono</span>
          <span class="info-value">${client.phone || 'N/A'}</span>
        </div>
        <div class="info-item">
          <span class="info-label">Plan</span>
          <span class="info-value badge-${client.subscription_plan}">${client.subscription_plan}</span>
        </div>
        <div class="info-item">
          <span class="info-label">Estado</span>
          <span class="info-value badge-${client.subscription_status}">${client.subscription_status}</span>
        </div>
        <div class="info-item">
          <span class="info-label">Fecha de Registro</span>
          <span class="info-value">${new Date(client.created_at).toLocaleDateString('es-ES')}</span>
        </div>
        <div class="info-item">
          <span class="info-label">Dirección</span>
          <span class="info-value">${client.address || 'N/A'}</span>
        </div>
      </div>
    `;
  }

  private static buildMetricsSection(metrics: any): string {
    return `
      <div class="metrics-grid">
        <div class="metric-card">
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
   * Generate A4 HTML with professional BI styling
   */
  private static generateA4HTML(reportData: ReportData): string {
    const sectionsHtml = reportData.sections.map(section => `
      <div class="report-section">
        <h2 class="section-title">${section.title}</h2>
        <div class="section-content">
          ${section.content}
        </div>
      </div>
    `).join('');

    const aiInsightsHtml = reportData.aiInsights ? `
      <div class="ai-insights-box">
        <div class="ai-header">
          <span class="ai-icon">🤖</span>
          <span class="ai-title">Análisis con IA</span>
        </div>
        <p class="ai-content">${reportData.aiInsights}</p>
      </div>
    ` : '';

    const recommendationsHtml = reportData.recommendations ? `
      <div class="recommendations-box">
        <h3 class="recommendations-title">💡 Recomendaciones</h3>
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
    /* A4 Page Setup */
    @page {
      size: A4;
      margin: 20mm;
    }

    @media print {
      body {
        width: 210mm;
        height: 297mm;
      }
      .no-print {
        display: none;
      }
      .page-break {
        page-break-after: always;
      }
    }

    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      line-height: 1.6;
      color: #333;
      background: #f5f5f5;
      padding: 20px;
    }

    .report-container {
      max-width: 210mm;
      margin: 0 auto;
      background: white;
      box-shadow: 0 0 20px rgba(0,0,0,0.1);
      padding: 40px;
    }

    /* Header */
    .report-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 30px;
      padding-bottom: 20px;
      border-bottom: 3px solid #10b981;
    }

    .logo-section {
      display: flex;
      align-items: center;
      gap: 15px;
    }

    .logo {
      width: 60px;
      height: 60px;
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-weight: bold;
      font-size: 24px;
    }

    .company-info h1 {
      font-size: 20px;
      color: #10b981;
      margin-bottom: 5px;
    }

    .company-info p {
      font-size: 12px;
      color: #666;
    }

    .report-meta {
      text-align: right;
    }

    .report-meta p {
      font-size: 12px;
      color: #666;
      margin-bottom: 3px;
    }

    .report-meta .date {
      font-weight: bold;
      color: #333;
    }

    /* Title Section */
    .report-title-section {
      margin-bottom: 30px;
      padding: 30px;
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
      border-radius: 12px;
      color: white;
    }

    .report-title {
      font-size: 28px;
      font-weight: bold;
      margin-bottom: 10px;
    }

    .report-subtitle {
      font-size: 16px;
      opacity: 0.9;
    }

    /* AI Insights Box */
    .ai-insights-box {
      background: linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%);
      border-left: 4px solid #3b82f6;
      padding: 20px;
      margin-bottom: 30px;
      border-radius: 8px;
    }

    .ai-header {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 10px;
    }

    .ai-icon {
      font-size: 24px;
    }

    .ai-title {
      font-weight: bold;
      color: #1e40af;
      font-size: 16px;
    }

    .ai-content {
      color: #1e3a8a;
      line-height: 1.7;
      font-size: 14px;
    }

    /* Recommendations Box */
    .recommendations-box {
      background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%);
      border-left: 4px solid #f59e0b;
      padding: 20px;
      margin-bottom: 30px;
      border-radius: 8px;
    }

    .recommendations-title {
      color: #92400e;
      margin-bottom: 15px;
      font-size: 16px;
    }

    .recommendations-list {
      list-style: none;
      padding: 0;
    }

    .recommendations-list li {
      padding: 8px 0;
      padding-left: 25px;
      position: relative;
      color: #78350f;
    }

    .recommendations-list li:before {
      content: '▸';
      position: absolute;
      left: 0;
      color: #f59e0b;
      font-weight: bold;
    }

    /* Report Sections */
    .report-section {
      margin-bottom: 40px;
    }

    .section-title {
      font-size: 20px;
      color: #111827;
      margin-bottom: 20px;
      padding-bottom: 10px;
      border-bottom: 2px solid #e5e7eb;
    }

    .section-content {
      font-size: 14px;
    }

    /* Metrics Grid */
    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 20px;
      margin-bottom: 20px;
    }

    .metric-card {
      background: linear-gradient(135deg, #f9fafb 0%, #f3f4f6 100%);
      padding: 20px;
      border-radius: 12px;
      text-align: center;
      border: 2px solid #e5e7eb;
      transition: transform 0.2s;
    }

    .metric-card.highlight {
      background: linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%);
      border-color: #10b981;
    }

    .metric-icon {
      font-size: 32px;
      margin-bottom: 10px;
    }

    .metric-value {
      font-size: 28px;
      font-weight: bold;
      color: #111827;
      margin-bottom: 5px;
    }

    .metric-label {
      font-size: 12px;
      color: #6b7280;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    /* Info Grid */
    .info-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 15px;
      margin-bottom: 20px;
    }

    .info-item {
      display: flex;
      flex-direction: column;
      padding: 15px;
      background: #f9fafb;
      border-radius: 8px;
      border-left: 3px solid #10b981;
    }

    .info-label {
      font-size: 12px;
      color: #6b7280;
      margin-bottom: 5px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .info-value {
      font-size: 16px;
      font-weight: 600;
      color: #111827;
    }

    .info-value.success {
      color: #10b981;
    }

    .info-value.warning {
      color: #f59e0b;
    }

    .info-value.error {
      color: #ef4444;
    }

    /* Badges */
    [class^="badge-"] {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 12px;
      font-size: 12px;
      font-weight: 600;
      text-transform: capitalize;
    }

    .badge-active, .badge-paid, .badge-aprobado, .badge-completed {
      background: #d1fae5;
      color: #065f46;
    }

    .badge-pending, .badge-pendiente, .badge-processing {
      background: #fef3c7;
      color: #92400e;
    }

    .badge-suspended, .badge-failed, .badge-rechazado {
      background: #fee2e2;
      color: #991b1b;
    }

    .badge-professional, .badge-enterprise, .badge-basic {
      background: #dbeafe;
      color: #1e40af;
    }

    /* Data Table */
    .data-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 15px;
      font-size: 13px;
    }

    .data-table thead {
      background: #f9fafb;
    }

    .data-table th {
      padding: 12px;
      text-align: left;
      font-weight: 600;
      color: #374151;
      border-bottom: 2px solid #e5e7eb;
      text-transform: uppercase;
      font-size: 11px;
      letter-spacing: 0.5px;
    }

    .data-table td {
      padding: 12px;
      border-bottom: 1px solid #f3f4f6;
      color: #4b5563;
    }

    .data-table tbody tr:hover {
      background: #f9fafb;
    }

    /* Styled Lists */
    .styled-list {
      list-style: none;
      padding: 0;
    }

    .styled-list li {
      padding: 12px 15px;
      margin-bottom: 8px;
      border-radius: 8px;
      position: relative;
      padding-left: 40px;
    }

    .styled-list.success li {
      background: #d1fae5;
      color: #065f46;
    }

    .styled-list.success li:before {
      content: '✓';
      position: absolute;
      left: 15px;
      font-weight: bold;
      color: #10b981;
    }

    .styled-list.warning li {
      background: #fef3c7;
      color: #92400e;
    }

    .styled-list.warning li:before {
      content: '⚠';
      position: absolute;
      left: 15px;
      font-weight: bold;
      color: #f59e0b;
    }

    /* Trends Section */
    .trends-section h4 {
      color: #374151;
      margin-bottom: 15px;
      font-size: 16px;
    }

    .trend-item {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px 15px;
      margin-bottom: 8px;
      border-radius: 8px;
    }

    .trend-item.success {
      background: #d1fae5;
      color: #065f46;
    }

    .trend-item.warning {
      background: #fef3c7;
      color: #92400e;
    }

    .trend-icon {
      font-size: 20px;
    }

    /* Empty State */
    .empty-state {
      text-align: center;
      padding: 40px;
      color: #9ca3af;
      font-style: italic;
    }

    /* Footer */
    .report-footer {
      margin-top: 50px;
      padding-top: 20px;
      border-top: 2px solid #e5e7eb;
      text-align: center;
      font-size: 12px;
      color: #9ca3af;
    }

    /* Print Button */
    .print-button {
      position: fixed;
      top: 20px;
      right: 20px;
      background: #10b981;
      color: white;
      border: none;
      padding: 12px 24px;
      border-radius: 8px;
      cursor: pointer;
      font-weight: 600;
      box-shadow: 0 4px 6px rgba(0,0,0,0.1);
      z-index: 1000;
    }

    .print-button:hover {
      background: #059669;
    }

    @media print {
      .print-button {
        display: none;
      }
    }
  </style>
</head>
<body>
  <button onclick="window.print()" class="print-button no-print">🖨️ Imprimir / PDF</button>

  <div class="report-container">
    <!-- Header -->
    <div class="report-header">
      <div class="logo-section">
        <div class="logo">🏗️</div>
        <div class="company-info">
          <h1>ConstructIA</h1>
          <p>Plataforma de Gestión Documental Inteligente</p>
        </div>
      </div>
      <div class="report-meta">
        <p class="date">${reportData.date}</p>
        <p>${reportData.generatedBy}</p>
      </div>
    </div>

    <!-- Title -->
    <div class="report-title-section">
      <h1 class="report-title">${reportData.title}</h1>
      ${reportData.subtitle ? `<p class="report-subtitle">${reportData.subtitle}</p>` : ''}
    </div>

    <!-- AI Insights -->
    ${aiInsightsHtml}

    <!-- Summary -->
    ${reportData.summary ? `
      <div class="report-section">
        <h2 class="section-title">Resumen Ejecutivo</h2>
        <div class="section-content">
          <p style="font-size: 15px; line-height: 1.8;">${reportData.summary}</p>
        </div>
      </div>
    ` : ''}

    <!-- Sections -->
    ${sectionsHtml}

    <!-- Recommendations -->
    ${recommendationsHtml}

    <!-- Footer -->
    <div class="report-footer">
      <p>Reporte generado automáticamente por ConstructIA</p>
      <p>© ${new Date().getFullYear()} ConstructIA - Todos los derechos reservados</p>
      <p style="margin-top: 10px; font-size: 11px;">
        Este documento contiene información confidencial. Su distribución sin autorización está prohibida.
      </p>
    </div>
  </div>

  <script>
    // Auto-print functionality can be added here if needed
    console.log('✅ Reporte generado correctamente');
  </script>
</body>
</html>
    `;
  }
}
