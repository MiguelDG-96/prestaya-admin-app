import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { forkJoin } from 'rxjs';
import { StatsService } from '../../core/services/stats.service';
import { ExportService } from '../../core/services/export.service';

type StatsFilter = 'today' | 'week' | 'month' | 'year';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule],
  template: `
    <div class="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 font-sans pb-12">
      <!-- Header & Filters -->
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-6 bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm">
        <div class="flex items-center gap-4">
          <div class="w-12 h-12 bg-[#7B61FF] rounded-2xl flex items-center justify-center text-white shadow-lg shadow-[#7B61FF]/15 shrink-0">
            <lucide-icon name="bar-chart-3" class="w-6 h-6"></lucide-icon>
          </div>
          <div>
            <h1 class="text-2xl font-black text-slate-900 tracking-tight">Reportes y Estadísticas</h1>
            <p class="text-xs text-slate-500 font-medium">Análisis financiero y exportación PDF / Excel por periodo.</p>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <!-- Año -->
          <select
            [ngModel]="selectedYear()"
            (ngModelChange)="onYearChange($event)"
            class="bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 font-bold text-slate-900 focus:border-[#7B61FF] focus:bg-white outline-none text-xs shadow-sm"
          >
            @for (y of availableYears(); track y) {
              <option [ngValue]="y">{{ y }}</option>
            }
          </select>

          <!-- Mes -->
          <select
            [ngModel]="selectedMonth()"
            (ngModelChange)="onMonthChange($event)"
            class="bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 font-bold text-slate-900 focus:border-[#7B61FF] focus:bg-white outline-none text-xs shadow-sm"
          >
            @for (m of months; track m.value) {
              <option [ngValue]="m.value">{{ m.label }}</option>
            }
          </select>

          <!-- Periodo -->
          <select
            [ngModel]="selectedFilter()"
            (ngModelChange)="onFilterChange($event)"
            class="bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 font-bold text-slate-900 focus:border-[#7B61FF] focus:bg-white outline-none text-xs shadow-sm"
          >
            <option value="today">Hoy</option>
            <option value="week">Esta Semana</option>
            <option value="month">Este Mes</option>
            <option value="year">Anual</option>
          </select>

          <button
            (click)="loadStats()"
            [disabled]="isLoading()"
            class="w-11 h-11 flex items-center justify-center rounded-2xl bg-slate-50 text-slate-500 hover:bg-[#7B61FF]/10 hover:text-[#7B61FF] transition-all border border-slate-100"
            title="Actualizar estadísticas"
          >
            <lucide-icon name="refresh-cw" [class.animate-spin]="isLoading()" class="w-4 h-4"></lucide-icon>
          </button>
        </div>
      </div>

      <!-- Error Banner -->
      @if (errorMessage()) {
        <div class="bg-rose-50 border border-rose-200 text-rose-700 px-5 py-4 rounded-2xl flex items-center justify-between gap-4 text-xs font-bold">
          <div class="flex items-center gap-3">
            <lucide-icon name="alert-circle" class="w-5 h-5 shrink-0"></lucide-icon>
            <span>{{ errorMessage() }}</span>
          </div>
          <button (click)="errorMessage.set(null)" class="text-rose-500 hover:text-rose-800">
            <lucide-icon name="x" class="w-4 h-4"></lucide-icon>
          </button>
        </div>
      }

      <!-- KPI Summary Cards -->
      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        <div class="bg-[#7B61FF] p-7 rounded-[2rem] text-white shadow-xl shadow-[#7B61FF]/20">
          <div class="flex items-center justify-between mb-4">
            <span class="text-[10px] font-black uppercase tracking-widest text-white/70">Cobrado {{ filterLabel() }}</span>
            <lucide-icon name="trending-up" class="w-5 h-5 text-white/80"></lucide-icon>
          </div>
          <h3 class="text-3xl font-black tracking-tight">S/ {{ (dailyStats()?.today || 0) | number:'1.0-0' }}</h3>
          <p class="text-[11px] text-white/80 font-bold mt-2">
            Variación: {{ (dailyStats()?.growth || 0) >= 0 ? '+' : '' }}{{ (dailyStats()?.growth || 0) | number:'1.1-1' }}% vs periodo anterior
          </p>
        </div>

        <div class="bg-white p-7 rounded-[2rem] border border-slate-100 shadow-sm">
          <div class="flex items-center justify-between mb-4">
            <span class="text-[10px] font-black uppercase tracking-widest text-slate-400">Recaudado ({{ filterLabel() }})</span>
            <lucide-icon name="wallet" class="w-5 h-5 text-emerald-500"></lucide-icon>
          </div>
          <h3 class="text-3xl font-black text-slate-900 tracking-tight">S/ {{ (overallStats()?.total_collected || 0) | number:'1.0-0' }}</h3>
          <p class="text-[11px] text-emerald-600 font-bold mt-2">Ingreso efectivo en caja</p>
        </div>

        <div class="bg-white p-7 rounded-[2rem] border border-slate-100 shadow-sm">
          <div class="flex items-center justify-between mb-4">
            <span class="text-[10px] font-black uppercase tracking-widest text-slate-400">Capital por Cobrar</span>
            <lucide-icon name="circle-dollar-sign" class="w-5 h-5 text-[#7B61FF]"></lucide-icon>
          </div>
          <h3 class="text-3xl font-black text-slate-900 tracking-tight">S/ {{ (overallStats()?.total_capital || 0) | number:'1.0-0' }}</h3>
          <p class="text-[11px] text-slate-500 font-bold mt-2">Saldo pendiente de capital</p>
        </div>

        <div class="bg-white p-7 rounded-[2rem] border border-slate-100 shadow-sm">
          <div class="flex items-center justify-between mb-4">
            <span class="text-[10px] font-black uppercase tracking-widest text-slate-400">Interés por Cobrar</span>
            <lucide-icon name="clock" class="w-5 h-5 text-amber-500"></lucide-icon>
          </div>
          <h3 class="text-3xl font-black text-slate-900 tracking-tight">S/ {{ (overallStats()?.total_interest || 0) | number:'1.0-0' }}</h3>
          <p class="text-[11px] text-slate-500 font-bold mt-2">Cartera total: S/ {{ (overallStats()?.total_portfolio || 0) | number:'1.0-0' }}</p>
        </div>
      </div>

      <!-- Export Reports Section (Guided by Mobile App) -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <!-- Préstamos -->
        <div class="bg-white p-7 rounded-[2rem] border border-slate-100 shadow-sm space-y-5">
          <div class="flex items-center gap-4">
            <div class="w-12 h-12 bg-[#7B61FF]/10 text-[#7B61FF] rounded-2xl flex items-center justify-center shrink-0">
              <lucide-icon name="circle-dollar-sign" class="w-6 h-6"></lucide-icon>
            </div>
            <div>
              <h2 class="text-lg font-black text-slate-900 tracking-tight">Reportes de Préstamos</h2>
              <p class="text-xs text-slate-500 font-medium">Situación actual y desglose de cobros ({{ selectedMonthLabel() }} {{ selectedYear() }}).</p>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <!-- Mensual Préstamos -->
            <div class="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-3">
              <div>
                <p class="text-xs font-black text-slate-900">Reporte Mensual</p>
                <p class="text-[11px] text-slate-500">{{ selectedMonthLabel() }} {{ selectedYear() }}</p>
              </div>
              <div class="flex gap-2">
                <button
                  (click)="download('pdf', 'monthly', 'loan')"
                  [disabled]="downloadingKey() === 'pdf-monthly-loan'"
                  class="flex-1 py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-[11px] flex items-center justify-center gap-1.5 transition-all disabled:opacity-60"
                >
                  <lucide-icon [name]="downloadingKey() === 'pdf-monthly-loan' ? 'loader-2' : 'file-text'" [class.animate-spin]="downloadingKey() === 'pdf-monthly-loan'" class="w-3.5 h-3.5"></lucide-icon>
                  PDF
                </button>
                <button
                  (click)="download('excel', 'monthly', 'loan')"
                  [disabled]="downloadingKey() === 'excel-monthly-loan'"
                  class="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[11px] flex items-center justify-center gap-1.5 transition-all disabled:opacity-60"
                >
                  <lucide-icon [name]="downloadingKey() === 'excel-monthly-loan' ? 'loader-2' : 'file-spreadsheet'" [class.animate-spin]="downloadingKey() === 'excel-monthly-loan'" class="w-3.5 h-3.5"></lucide-icon>
                  Excel
                </button>
              </div>
            </div>

            <!-- Anual Préstamos -->
            <div class="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-3">
              <div>
                <p class="text-xs font-black text-slate-900">Reporte Anual</p>
                <p class="text-[11px] text-slate-500">Todos los cobros de {{ selectedYear() }}</p>
              </div>
              <div class="flex gap-2">
                <button
                  (click)="download('pdf', 'annual', 'loan')"
                  [disabled]="downloadingKey() === 'pdf-annual-loan'"
                  class="flex-1 py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-[11px] flex items-center justify-center gap-1.5 transition-all disabled:opacity-60"
                >
                  <lucide-icon [name]="downloadingKey() === 'pdf-annual-loan' ? 'loader-2' : 'file-text'" [class.animate-spin]="downloadingKey() === 'pdf-annual-loan'" class="w-3.5 h-3.5"></lucide-icon>
                  PDF
                </button>
                <button
                  (click)="download('excel', 'annual', 'loan')"
                  [disabled]="downloadingKey() === 'excel-annual-loan'"
                  class="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[11px] flex items-center justify-center gap-1.5 transition-all disabled:opacity-60"
                >
                  <lucide-icon [name]="downloadingKey() === 'excel-annual-loan' ? 'loader-2' : 'file-spreadsheet'" [class.animate-spin]="downloadingKey() === 'excel-annual-loan'" class="w-3.5 h-3.5"></lucide-icon>
                  Excel
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Alquileres -->
        <div class="bg-white p-7 rounded-[2rem] border border-slate-100 shadow-sm space-y-5">
          <div class="flex items-center gap-4">
            <div class="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center shrink-0">
              <lucide-icon name="home" class="w-6 h-6"></lucide-icon>
            </div>
            <div>
              <h2 class="text-lg font-black text-slate-900 tracking-tight">Reportes de Alquileres</h2>
              <p class="text-xs text-slate-500 font-medium">Situación actual y cobros de habitaciones ({{ selectedMonthLabel() }} {{ selectedYear() }}).</p>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <!-- Mensual Alquileres -->
            <div class="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-3">
              <div>
                <p class="text-xs font-black text-slate-900">Reporte Mensual</p>
                <p class="text-[11px] text-slate-500">{{ selectedMonthLabel() }} {{ selectedYear() }}</p>
              </div>
              <div class="flex gap-2">
                <button
                  (click)="download('pdf', 'monthly', 'rental')"
                  [disabled]="downloadingKey() === 'pdf-monthly-rental'"
                  class="flex-1 py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-[11px] flex items-center justify-center gap-1.5 transition-all disabled:opacity-60"
                >
                  <lucide-icon [name]="downloadingKey() === 'pdf-monthly-rental' ? 'loader-2' : 'file-text'" [class.animate-spin]="downloadingKey() === 'pdf-monthly-rental'" class="w-3.5 h-3.5"></lucide-icon>
                  PDF
                </button>
                <button
                  (click)="download('excel', 'monthly', 'rental')"
                  [disabled]="downloadingKey() === 'excel-monthly-rental'"
                  class="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[11px] flex items-center justify-center gap-1.5 transition-all disabled:opacity-60"
                >
                  <lucide-icon [name]="downloadingKey() === 'excel-monthly-rental' ? 'loader-2' : 'file-spreadsheet'" [class.animate-spin]="downloadingKey() === 'excel-monthly-rental'" class="w-3.5 h-3.5"></lucide-icon>
                  Excel
                </button>
              </div>
            </div>

            <!-- Anual Alquileres -->
            <div class="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-3">
              <div>
                <p class="text-xs font-black text-slate-900">Reporte Anual</p>
                <p class="text-[11px] text-slate-500">Todos los cobros de {{ selectedYear() }}</p>
              </div>
              <div class="flex gap-2">
                <button
                  (click)="download('pdf', 'annual', 'rental')"
                  [disabled]="downloadingKey() === 'pdf-annual-rental'"
                  class="flex-1 py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-[11px] flex items-center justify-center gap-1.5 transition-all disabled:opacity-60"
                >
                  <lucide-icon [name]="downloadingKey() === 'pdf-annual-rental' ? 'loader-2' : 'file-text'" [class.animate-spin]="downloadingKey() === 'pdf-annual-rental'" class="w-3.5 h-3.5"></lucide-icon>
                  PDF
                </button>
                <button
                  (click)="download('excel', 'annual', 'rental')"
                  [disabled]="downloadingKey() === 'excel-annual-rental'"
                  class="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[11px] flex items-center justify-center gap-1.5 transition-all disabled:opacity-60"
                >
                  <lucide-icon [name]="downloadingKey() === 'excel-annual-rental' ? 'loader-2' : 'file-spreadsheet'" [class.animate-spin]="downloadingKey() === 'excel-annual-rental'" class="w-3.5 h-3.5"></lucide-icon>
                  Excel
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Histórico de Cobros Chart -->
      <div class="bg-white p-7 rounded-[2rem] border border-slate-100 shadow-sm space-y-6">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 class="text-lg font-black text-slate-900 tracking-tight">
              Histórico de Cobros {{ selectedFilter() === 'year' ? selectedYear() : (selectedMonthLabel() + ' ' + selectedYear()) }}
            </h2>
            <p class="text-xs text-slate-500 font-medium">
              {{ selectedFilter() === 'year' ? 'Resumen mensual (Préstamos + Alquileres)' : 'Detalle diario del mes seleccionado' }}
            </p>
          </div>
          <span class="text-xs font-black text-[#7B61FF] bg-[#7B61FF]/10 px-3 py-1.5 rounded-xl self-start sm:self-auto">
            Total: S/ {{ chartTotal() | number:'1.0-0' }}
          </span>
        </div>

        @if (isLoading()) {
          <div class="h-56 flex items-center justify-center text-slate-400">
            <lucide-icon name="loader-2" class="w-8 h-8 animate-spin text-[#7B61FF]"></lucide-icon>
          </div>
        } @else {
          <div class="overflow-x-auto pb-2">
            <div class="min-w-[560px] h-56 flex items-end gap-2 pt-6">
              @for (item of chartBars(); track item.label) {
                <div class="flex-1 flex flex-col items-center gap-2 group h-full justify-end">
                  <span class="text-[9px] font-black text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                    S/ {{ item.value | number:'1.0-0' }}
                  </span>
                  <div class="w-full max-w-[36px] bg-slate-100 rounded-t-xl overflow-hidden flex items-end h-40">
                    <div
                      class="w-full bg-[#7B61FF] group-hover:bg-[#6349E6] rounded-t-xl transition-all duration-500"
                      [style.height.%]="item.percent"
                    ></div>
                  </div>
                  <span class="text-[10px] font-bold text-slate-500">{{ item.label }}</span>
                </div>
              }
            </div>
          </div>
        }
      </div>
    </div>
  `
})
export class ReportsComponent implements OnInit {
  private statsService = inject(StatsService);
  private exportService = inject(ExportService);

  selectedYear = signal<number>(new Date().getFullYear());
  selectedMonth = signal<number>(new Date().getMonth() + 1);
  selectedFilter = signal<StatsFilter>('year');

  overallStats = signal<any>(null);
  dailyStats = signal<any>(null);
  chartData = signal<any[]>([]);

  isLoading = signal<boolean>(false);
  downloadingKey = signal<string | null>(null);
  errorMessage = signal<string | null>(null);

  months = [
    { value: 1, label: 'Enero' },
    { value: 2, label: 'Febrero' },
    { value: 3, label: 'Marzo' },
    { value: 4, label: 'Abril' },
    { value: 5, label: 'Mayo' },
    { value: 6, label: 'Junio' },
    { value: 7, label: 'Julio' },
    { value: 8, label: 'Agosto' },
    { value: 9, label: 'Septiembre' },
    { value: 10, label: 'Octubre' },
    { value: 11, label: 'Noviembre' },
    { value: 12, label: 'Diciembre' }
  ];

  availableYears = computed(() => {
    const currentYear = new Date().getFullYear();
    const startYear = Math.min(2025, currentYear);
    const years: number[] = [];
    for (let y = startYear; y <= currentYear + 1; y++) {
      years.push(y);
    }
    return years;
  });

  selectedMonthLabel = computed(() => {
    return this.months.find(m => m.value === this.selectedMonth())?.label ?? '';
  });

  filterLabel = computed(() => {
    switch (this.selectedFilter()) {
      case 'today': return 'Hoy';
      case 'week': return 'Esta Semana';
      case 'month': return 'Este Mes';
      case 'year': return `Año ${this.selectedYear()}`;
    }
  });

  chartBars = computed(() => {
    const items = this.chartData();
    const isYear = this.selectedFilter() === 'year';
    const values = items.map(item => Number(isYear ? (item.paid ?? 0) : (item.amount ?? 0)));
    const max = Math.max(...values, 1);

    return items.map((item, idx) => {
      const value = values[idx];
      const percent = value > 0 ? Math.max(6, Math.round((value / max) * 100)) : 0;
      return {
        label: isYear ? (item.month ?? '') : String(item.day ?? idx + 1),
        value,
        percent
      };
    });
  });

  chartTotal = computed(() => {
    return this.chartBars().reduce((acc, item) => acc + item.value, 0);
  });

  ngOnInit(): void {
    this.loadStats();
  }

  onYearChange(year: number): void {
    this.selectedYear.set(Number(year));
    this.loadStats();
  }

  onMonthChange(month: number): void {
    this.selectedMonth.set(Number(month));
    if (this.selectedFilter() !== 'year') {
      this.loadStats();
    }
  }

  onFilterChange(filter: StatsFilter): void {
    this.selectedFilter.set(filter);
    this.loadStats();
  }

  loadStats(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    const filter = this.selectedFilter();
    const year = this.selectedYear();
    const month = this.selectedMonth();

    const chart$ = filter === 'year'
      ? this.statsService.getMonthlyStats(year)
      : this.statsService.getDailyStatsForMonth(year, month);

    forkJoin({
      overall: this.statsService.getOverallStats(filter),
      daily: this.statsService.getDailyStats(filter),
      chart: chart$
    }).subscribe({
      next: ({ overall, daily, chart }) => {
        this.overallStats.set(overall);
        this.dailyStats.set(daily);
        this.chartData.set(chart || []);
        this.isLoading.set(false);
      },
      error: () => {
        this.errorMessage.set('No se pudieron cargar las estadísticas. Verifica tu conexión o permisos.');
        this.isLoading.set(false);
      }
    });
  }

  download(format: 'pdf' | 'excel', type: 'monthly' | 'annual', category: 'loan' | 'rental'): void {
    const key = `${format}-${type}-${category}`;
    this.downloadingKey.set(key);
    this.errorMessage.set(null);

    const year = this.selectedYear();
    const month = type === 'monthly' ? this.selectedMonth() : undefined;
    const ext = format === 'pdf' ? 'pdf' : 'xlsx';
    const fallbackFilename = `reporte_${category}_${type}_${year}${month ? `_mes_${month}` : ''}.${ext}`;

    this.exportService.downloadReport(format, { type, category, month, year }).subscribe({
      next: response => {
        this.exportService.triggerBrowserDownload(response, fallbackFilename);
        this.downloadingKey.set(null);
      },
      error: () => {
        this.errorMessage.set('Error al generar el reporte. Intenta nuevamente.');
        this.downloadingKey.set(null);
      }
    });
  }
}
