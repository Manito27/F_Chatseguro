import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import './index.css';
import ChatMain from './Pages/Layouts/ChatMain.jsx';
import Conversas from './Pages/Conversas.jsx';
import Criptografia from './Pages/Criptografia.jsx';
import Assinaturas from './Pages/Assinaturas.jsx';
import PKI from './Pages/PKI.jsx';
import Account from './Pages/Account.jsx';
import { AuthProvider } from './utils/AuthContext.jsx';
import { PublicRoute, ProtectedRoute } from './utils/RouteGuards.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<PublicRoute />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/app" element={<ChatMain />}>
              <Route index element={<Navigate to="conversas" replace />} />
              <Route path="conversas" element={<Conversas />} />
              <Route path="criptografia" element={<Criptografia />} />
              <Route path="assinaturas" element={<Assinaturas />} />
              <Route path="pki" element={<PKI />} />
              <Route path="config" element={<Account />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  </StrictMode>
);
