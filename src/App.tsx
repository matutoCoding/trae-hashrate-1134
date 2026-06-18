import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { DashboardPage } from '@/pages/Dashboard/DashboardPage';
import { DiscountConfigPage } from '@/pages/Discount/DiscountConfigPage';
import { DiscountSimulatorPage } from '@/pages/Discount/DiscountSimulatorPage';
import { BillsPage } from '@/pages/Bills/BillsPage';
import { QuotaManagePage } from '@/pages/Quota/QuotaManagePage';
import { QuotaReleasePage } from '@/pages/Quota/QuotaReleasePage';
import { ConsumptionPage } from '@/pages/Consumption/ConsumptionPage';

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/discount/config" element={<DiscountConfigPage />} />
          <Route path="/discount/simulator" element={<DiscountSimulatorPage />} />
          <Route path="/bills" element={<BillsPage />} />
          <Route path="/quota/manage" element={<QuotaManagePage />} />
          <Route path="/quota/release" element={<QuotaReleasePage />} />
          <Route path="/consumption" element={<ConsumptionPage />} />
        </Route>
      </Routes>
    </Router>
  );
}
