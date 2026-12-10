import { AppProvider, useApp } from './state/AppContext';
import { Layout } from './components/Layout';
import { Toast } from './components/ui';
import HomeHub from './pages/HomeHub';
import Dashboard from './pages/Dashboard';
import RecordClosing from './pages/RecordClosing';
import Sales from './pages/Sales';
import UnitCost from './pages/UnitCost';
import Expenses from './pages/Expenses';
import Inventory from './pages/Inventory';
import Branches from './pages/Branches';
import Auditor from './pages/Auditor';
import Executive from './pages/Executive';
import Settings from './pages/Settings';

function Router() {
  const { page } = useApp();
  switch (page) {
    case 'home':
      return <HomeHub />;
    case 'dashboard':
      return <Dashboard />;
    case 'record-closing':
      return <RecordClosing />;
    case 'sales':
      return <Sales />;
    case 'unit-cost':
      return <UnitCost />;
    case 'expenses':
      return <Expenses />;
    case 'inventory':
      return <Inventory />;
    case 'branches':
      return <Branches />;
    case 'audit-icecream':
      return <Auditor key="icecream" division="icecream" />;
    case 'audit-juice':
      return <Auditor key="juice" division="juice" />;
    case 'executive':
      return <Executive />;
    case 'settings':
      return <Settings />;
    default:
      return <HomeHub />;
  }
}

export default function App() {
  return (
    <AppProvider>
      <Layout>
        <Router />
      </Layout>
      <Toast />
    </AppProvider>
  );
}
