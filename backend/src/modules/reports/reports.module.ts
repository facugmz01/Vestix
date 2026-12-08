import { Module } from '@nestjs/common';
import { SalesReportService } from './sales-report.service';
import { StockReportService } from './stock-report.service';
import { DashboardService } from './dashboard.service';
import { ReportsController } from './reports.controller';
import { CashReportService } from './cash-report.service';
import { PurchasesReportService } from './purchases-report.service';
import { ReportExportService } from './report-export.service';
import { LibroIvaService } from './libro-iva.service';
import { SettingsModule } from '../settings/settings.module';
import { SalesModule } from '../../domains/sales/sales.module';

@Module({
  imports: [SettingsModule, SalesModule],
  controllers: [ReportsController],
  providers: [
    SalesReportService,
    StockReportService,
    DashboardService,
    CashReportService,
    PurchasesReportService,
    ReportExportService,
    LibroIvaService,
  ],
  exports: [
    SalesReportService,
    StockReportService,
    DashboardService,
    CashReportService,
    PurchasesReportService,
    ReportExportService,
    LibroIvaService,
  ],
})
export class ReportsModule {}
