import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

const originalFetch = window.fetch;

window.fetch = (input, init = {}) => {
  const token = localStorage.getItem("token");
  const headers = new Headers(init.headers);
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return originalFetch(input, { ...init, headers });
};

createRoot(document.getElementById('root')!).render(
  <App />

)
