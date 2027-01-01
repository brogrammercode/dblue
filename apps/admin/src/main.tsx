import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router';
import '@dblue/ui/theme.css';
import { Admin } from './app/Admin';

const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const root = document.getElementById('root');
if (root) createRoot(root).render(<QueryClientProvider client={client}><BrowserRouter><Admin /></BrowserRouter></QueryClientProvider>);
