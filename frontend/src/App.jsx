import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { FilterProvider } from './context/FilterContext'
import DashboardLayout from './layouts/DashboardLayout'
import ExecutiveOverview from './pages/ExecutiveOverview'
import TrafficSources from './pages/TrafficSources'
import UserBehaviour from './pages/UserBehaviour'
import ConversionFunnel from './pages/ConversionFunnel'
import ExitAnalysis from './pages/ExitAnalysis'
import Insights from './pages/Insights'
import DataExplorer from './pages/DataExplorer'

export default function App() {
  return (
    <BrowserRouter>
      <FilterProvider>
        <DashboardLayout>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<ExecutiveOverview />} />
            <Route path="/traffic-sources" element={<TrafficSources />} />
            <Route path="/user-behaviour" element={<UserBehaviour />} />
            <Route path="/conversion-funnel" element={<ConversionFunnel />} />
            <Route path="/exit-analysis" element={<ExitAnalysis />} />
            <Route path="/insights" element={<Insights />} />
            <Route path="/data-explorer" element={<DataExplorer />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </DashboardLayout>
      </FilterProvider>
    </BrowserRouter>
  )
}
