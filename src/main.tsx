import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AdminApp } from './shared/admin/shell';
import { OPS } from './pages';
createRoot(document.getElementById('root')!).render(<BrowserRouter basename={import.meta.env.BASE_URL}><AdminApp def={OPS} /></BrowserRouter>);
