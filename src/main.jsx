import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import * as Sentry from "@sentry/react"
import './index.css'
import App from './App.jsx'

// Đọc DSN từ biến môi trường Vite (nếu có)
const SENTRY_DSN = import.meta.env.VITE_SENTRY_DSN || "";

if (SENTRY_DSN) {
  console.log(`[Sentry Frontend] Khởi tạo với DSN: ${SENTRY_DSN}`);
  Sentry.init({
    dsn: SENTRY_DSN,
    integrations: [
      Sentry.browserTracingIntegration(),
      Sentry.replayIntegration({
        maskAllText: false,
        blockAllMedia: false,
      }),
    ],
    // Performance Monitoring
    tracesSampleRate: 1.0, // Chụp 100% giao dịch để thực hành
    // Đảm bảo distributed tracing hoạt động tới backend localhost
    tracePropagationTargets: ["localhost", /^\/api/],
    // Session Replay
    replaysSessionSampleRate: 1.0, // Ghi lại 100% session cho môi trường dev
    replaysOnErrorSampleRate: 1.0,
  });
} else {
  console.warn("[Sentry Frontend] Không tìm thấy VITE_SENTRY_DSN. Bạn có thể nhập DSN trực tiếp trên giao diện để kích hoạt.");
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
