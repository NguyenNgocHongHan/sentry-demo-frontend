import React, { useState, useEffect } from 'react';
import * as Sentry from '@sentry/react';
import { 
  Shield, 
  Zap, 
  AlertTriangle, 
  Newspaper, 
  ShoppingBag, 
  Activity, 
  RefreshCw, 
  CheckCircle, 
  XCircle, 
  Plus, 
  Minus, 
  Play, 
  Settings, 
  Terminal, 
  Flame 
} from 'lucide-react';

const PRODUCTS = [
  { id: 'kbd', name: 'Mechanical Keyboard (Bàn Phím Cơ)', price: 120, description: 'Phím cơ Red Switch, led RGB 16.8 triệu màu' },
  { id: 'mse', name: 'Ergonomic Mouse (Chuột Công Thái Học)', price: 80, description: 'Thiết kế chống đau mỏi cổ tay, DPI lên tới 16000' },
  { id: 'mon', name: 'UltraWide Monitor 34" (Màn Hình Cong 34")', price: 450, description: 'Màn hình cong 2K, tần số quét 144Hz cực mượt' },
  { id: 'mac', name: 'Developer Laptop (MacBook Pro VIP)', price: 1250, description: 'M3 Max, 64GB RAM. Đơn hàng này > $1000 sẽ kích hoạt Lỗi Backend!' }
];

function App() {
  // Sentry DSN configuration
  const [dsn, setDsn] = useState(() => {
    return localStorage.getItem('sentry_demo_dsn') || import.meta.env.VITE_SENTRY_DSN || '';
  });
  const [isSentryActive, setIsSentryActive] = useState(false);
  const [backendStatus, setBackendStatus] = useState('unknown'); // 'connected', 'disconnected', 'checking'
  
  // App navigation & states
  const [activeTab, setActiveTab] = useState('news'); // 'news', 'shop', 'sandbox'
  const [newsList, setNewsList] = useState([]);
  const [selectedNews, setSelectedNews] = useState(null);
  const [isLoadingNews, setIsLoadingNews] = useState(false);
  
  // Shopping cart
  const [cart, setCart] = useState([]);
  const [checkoutMessage, setCheckoutMessage] = useState(null);
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  // Blackbox / local logs for learning Sentry
  const [localBreadcrumbs, setLocalBreadcrumbs] = useState([]);
  const [lastPerformanceSpan, setLastPerformanceSpan] = useState(null);

  // Helper to add breadcrumb to both Sentry and local state
  const logEvent = (category, message, level = 'info', data = {}) => {
    const time = new Date().toLocaleTimeString();
    const newBreadcrumb = { category, message, level, data, timestamp: time };
    
    // 1. Gửi lên Sentry
    Sentry.addBreadcrumb({
      category,
      message,
      level,
      data,
    });

    // 2. Lưu local để hiển thị trực quan cho người học
    setLocalBreadcrumbs(prev => [newBreadcrumb, ...prev].slice(0, 15));
  };

  // Initialize Sentry at runtime if DSN exists
  const applyDsn = (customDsn) => {
    if (!customDsn) {
      setIsSentryActive(false);
      logEvent('system', 'DSN bị xóa, Sentry tạm dừng', 'warning');
      return;
    }

    try {
      Sentry.init({
        dsn: customDsn,
        integrations: [
          Sentry.browserTracingIntegration(),
          Sentry.replayIntegration({
            maskAllText: false,
            blockAllMedia: false,
          }),
        ],
        tracesSampleRate: 1.0,
        tracePropagationTargets: ["localhost", /^\/api/],
        replaysSessionSampleRate: 1.0,
        replaysOnErrorSampleRate: 1.0,
      });
      localStorage.setItem('sentry_demo_dsn', customDsn);
      setIsSentryActive(true);
      logEvent('system', 'Khởi tạo Sentry thành công với DSN mới', 'info', { dsn: customDsn });
    } catch (err) {
      console.error(err);
      logEvent('system', `Khởi tạo Sentry thất bại: ${err.message}`, 'error');
    }
  };

  // Check backend server status
  const checkBackend = async () => {
    setBackendStatus('checking');
    try {
      const res = await fetch('http://localhost:5001/api/status');
      const data = await res.json();
      if (data.status === 'ok') {
        setBackendStatus('connected');
        logEvent('backend', 'Kết nối thành công với Express server', 'info');
      } else {
        setBackendStatus('disconnected');
      }
    } catch (err) {
      setBackendStatus('disconnected');
      logEvent('backend', 'Không thể kết nối tới Express server. Hãy chạy npm run dev ở thư mục backend', 'warning');
    }
  };

  // Fetch news list from API
  const fetchNews = async () => {
    setIsLoadingNews(true);
    setSelectedNews(null);
    logEvent('news', 'Yêu cầu tải danh sách tin tức từ API backend', 'info');

    const startTime = performance.now();
    
    // Đo lường bằng Custom Span
    await Sentry.startSpan({
      name: 'fetch-news-frontend-process',
      op: 'http.client'
    }, async (span) => {
      try {
        const res = await fetch('http://localhost:5001/api/news');
        if (!res.ok) throw new Error('Không thể tải tin tức từ backend');
        const data = await res.json();
        
        setNewsList(data);
        const duration = (performance.now() - startTime).toFixed(1);
        
        span.setAttribute('news.count', data.length);
        span.setAttribute('http.duration_ms', duration);
        
        setLastPerformanceSpan({
          name: 'fetch-news-frontend-process',
          op: 'http.client',
          duration: `${duration} ms`,
          details: `Lấy thành công ${data.length} tin tức.`
        });
        
        logEvent('news', `Tải thành công ${data.length} tin tức từ backend`, 'info', { durationMs: duration });
      } catch (err) {
        logEvent('news', `Lỗi tải tin tức: ${err.message}`, 'error');
        Sentry.captureException(err);
      } finally {
        setIsLoadingNews(false);
      }
    });
  };

  // View individual news details
  const viewNewsDetail = async (news) => {
    logEvent('news', `Xem chi tiết tin tức: "${news.title}"`, 'info', { newsId: news.id });
    
    const startTime = performance.now();
    
    // Custom Span đo lường thời gian hiển thị giao diện chi tiết tin tức
    Sentry.startSpan({
      name: `render-detail-${news.id}`,
      op: 'ui.render'
    }, (span) => {
      setSelectedNews(news);
      
      const duration = (performance.now() - startTime).toFixed(2);
      span.setAttribute('news.title', news.title);
      span.setAttribute('render.latency_ms', duration);
      
      setLastPerformanceSpan({
        name: `render-detail-${news.id}`,
        op: 'ui.render',
        duration: `${duration} ms`,
        details: `Hiển thị tin tức "${news.title}".`
      });
    });
  };

  // Shopping cart actions
  const addToCart = (product) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        return prev.map(item => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...prev, { ...product, quantity: 1 }];
    });
    logEvent('cart', `Thêm vào giỏ hàng: ${product.name}`, 'info', { productId: product.id, price: product.price });
  };

  const updateCartQuantity = (id, delta) => {
    setCart(prev => {
      return prev.map(item => {
        if (item.id === id) {
          const newQty = item.quantity + delta;
          if (newQty <= 0) {
            logEvent('cart', `Xóa khỏi giỏ hàng: ${item.name}`, 'info');
            return null;
          }
          logEvent('cart', `Cập nhật số lượng ${item.name}: ${newQty}`, 'info');
          return { ...item, quantity: newQty };
        }
        return item;
      }).filter(Boolean);
    });
  };

  // Order processing call to backend
  const handleCheckout = async () => {
    if (cart.length === 0) return;
    
    setIsCheckingOut(true);
    setCheckoutMessage(null);
    const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    
    logEvent('checkout', 'Bắt đầu thanh toán giỏ hàng', 'info', { 
      itemsCount: cart.length, 
      totalPrice: total 
    });

    const startTime = performance.now();

    await Sentry.startSpan({
      name: 'checkout-cart-transaction',
      op: 'checkout'
    }, async (span) => {
      try {
        // Lấy sản phẩm đầu tiên hoặc tạo gộp
        const primaryItem = cart[0];
        
        const response = await fetch('http://localhost:5001/api/order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customerName: "Nguyễn Văn A (Demo)",
            item: primaryItem.name,
            price: total,
            quantity: 1
          })
        });

        const data = await response.json();
        const duration = (performance.now() - startTime).toFixed(1);

        span.setAttribute('checkout.total', total);
        span.setAttribute('checkout.duration_ms', duration);

        if (!response.ok || !data.success) {
          throw new Error(data.error || 'Đặt hàng thất bại từ hệ thống backend');
        }

        setCheckoutMessage({
          type: 'success',
          text: `Đặt hàng thành công! Mã đơn hàng: ${data.orderId}`,
          eventId: null
        });
        
        span.setStatus({ code: 1 }); // Ok
        setLastPerformanceSpan({
          name: 'checkout-cart-transaction',
          op: 'checkout',
          duration: `${duration} ms`,
          details: `Thanh toán thành công đơn hàng ${data.orderId}.`
        });
        
        logEvent('checkout', `Đặt hàng thành công, ID: ${data.orderId}`, 'info');
        setCart([]); // Xóa giỏ hàng
      } catch (err) {
        span.setStatus({ code: 2, message: err.message }); // Error
        
        // Capture exception lên Sentry kèm các thông tin giỏ hàng
        Sentry.captureException(err, {
          tags: { checkout_failed: 'true' },
          extra: { cart, total }
        });

        setCheckoutMessage({
          type: 'error',
          text: `Lỗi thanh toán: ${err.message}`,
          eventId: Sentry.lastEventId() // Lấy event ID lỗi của Sentry để đối chiếu
        });

        logEvent('checkout', `Gặp lỗi khi thanh toán: ${err.message}`, 'error');
      } finally {
        setIsCheckingOut(false);
      }
    });
  };

  // Error SandBox triggers
  const triggerJsCrash = () => {
    logEvent('sandbox', 'Trigger unhandled JS Crash', 'warning');
    // Gây ra lỗi render bằng cách gọi thuộc tính của một object undefined
    const obj = undefined;
    console.log(obj.nonExistentMethod());
  };

  const triggerHandledError = () => {
    try {
      logEvent('sandbox', 'Bắt đầu khối try-catch', 'info');
      const err = new Error("Lỗi try-catch đã được xử lý (Handled Exception)!");
      throw err;
    } catch (error) {
      logEvent('sandbox', 'Catch exception và gửi tới Sentry', 'error');
      Sentry.captureException(error, {
        level: 'warning',
        extra: { reason: "Người dùng click nút thử nghiệm lỗi handled" }
      });
      alert(`Đã gửi lỗi lên Sentry! Event ID: ${Sentry.lastEventId()}`);
    }
  };

  const triggerBackend500 = async () => {
    logEvent('sandbox', 'Gửi request trigger lỗi lên backend', 'info');
    try {
      const res = await fetch('http://localhost:5001/api/trigger-error');
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Backend trả về mã lỗi 500');
      }
    } catch (err) {
      logEvent('sandbox', `Backend báo lỗi: ${err.message}`, 'error');
      // Capture lỗi này lên Sentry client
      Sentry.captureException(err);
      alert(`Đã bắt lỗi Backend trên Client! Kiểm tra Sentry Issues.`);
    }
  };

  // Run on mount
  useEffect(() => {
    if (dsn) {
      applyDsn(dsn);
    }
    checkBackend();
  }, []);

  return (
    <div className="app-container">
      {/* Background glowing orbs */}
      <div className="glow-orb orb-purple"></div>
      <div className="glow-orb orb-indigo"></div>

      {/* Main Header */}
      <header className="flex-between glass-card" style={{ marginBottom: '2rem' }}>
        <div>
          <h1>Sentry Integration Hub</h1>
          <p>Tìm hiểu Breadcrumbs & Custom Spans để đo hiệu năng ứng dụng Fullstack</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <button onClick={checkBackend} className="btn btn-secondary" title="Kiểm tra kết nối backend">
            <RefreshCw size={16} className={backendStatus === 'checking' ? 'animate-spin' : ''} />
          </button>
          
          {backendStatus === 'connected' ? (
            <span className="badge badge-success">Backend: Connected</span>
          ) : (
            <span className="badge badge-error">Backend: Offline</span>
          )}

          {isSentryActive ? (
            <span className="badge badge-success">Sentry: Active</span>
          ) : (
            <span className="badge badge-warning">Sentry: Setup DSN</span>
          )}
        </div>
      </header>

      {/* DSN Settings Panel */}
      <section className="glass-card" style={{ marginBottom: '2rem', padding: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
          <Settings size={18} className="text-indigo" />
          <h3 style={{ margin: 0 }}>Cấu hình Sentry DSN</h3>
        </div>
        <div style={{ display: 'flex', gap: '1rem' }}>
          <input 
            type="text" 
            placeholder="Dán Client DSN của bạn vào đây (ví dụ: https://abcd@sentry.io/1234)" 
            value={dsn}
            onChange={(e) => setDsn(e.target.value)}
          />
          <button onClick={() => applyDsn(dsn)} className="btn btn-primary" style={{ whiteSpace: 'nowrap' }}>
            Áp dụng DSN
          </button>
        </div>
        <p style={{ fontSize: '0.8rem', marginTop: '0.5rem', color: '#64748b' }}>
          💡 Mẹo: Bạn có thể đăng ký tài khoản Sentry Free, tạo một dự án React, và dán DSN tại đây. Khi click các nút, dữ liệu sẽ bắn trực tiếp lên Dashboard Sentry của bạn!
        </p>
      </section>

      {/* Main Grid */}
      <div className="grid-2">
        {/* Left Side: Interative Simulator */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Tab Navigation */}
          <div style={{ display: 'flex', borderBottom: '1px solid var(--glass-border)', paddingBottom: '0.75rem', gap: '1rem' }}>
            <button 
              onClick={() => { setActiveTab('news'); if (newsList.length === 0) fetchNews(); }} 
              className={`btn ${activeTab === 'news' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ flex: 1 }}
            >
              <Newspaper size={16} /> Tin Tức
            </button>
            <button 
              onClick={() => setActiveTab('shop')} 
              className={`btn ${activeTab === 'shop' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ flex: 1 }}
            >
              <ShoppingBag size={16} /> Mua Sắm
            </button>
            <button 
              onClick={() => setActiveTab('sandbox')} 
              className={`btn ${activeTab === 'sandbox' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ flex: 1 }}
            >
              <Flame size={16} /> Trình Báo Lỗi
            </button>
          </div>

          {/* Tab Content 1: News */}
          {activeTab === 'news' && (
            <div>
              <div className="flex-between" style={{ marginBottom: '1rem' }}>
                <h3>Mô Phỏng Đọc Tin Tức</h3>
                <button onClick={fetchNews} className="btn btn-secondary btn-sm" disabled={isLoadingNews}>
                  <RefreshCw size={14} className={isLoadingNews ? 'animate-spin' : ''} /> Tải lại
                </button>
              </div>

              {isLoadingNews ? (
                <div className="flex-center" style={{ minHeight: '150px' }}>
                  <div className="animate-spin" style={{ width: '30px', height: '30px', border: '3px solid var(--accent-primary)', borderTopColor: 'transparent', borderRadius: '50%' }}></div>
                </div>
              ) : newsList.length === 0 ? (
                <div className="flex-center" style={{ minHeight: '150px', flexDirection: 'column', gap: '1rem' }}>
                  <p>Không có tin tức nào. Vui lòng kết nối Backend.</p>
                  <button onClick={fetchNews} className="btn btn-primary">Tải tin tức từ Backend</button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {newsList.map((news) => (
                    <div 
                      key={news.id} 
                      onClick={() => viewNewsDetail(news)}
                      className="glass-card" 
                      style={{ 
                        padding: '1rem', 
                        cursor: 'pointer', 
                        borderLeft: selectedNews?.id === news.id ? '4px solid var(--accent-primary)' : '1px solid var(--glass-border)',
                        background: selectedNews?.id === news.id ? 'rgba(99, 102, 241, 0.08)' : 'var(--glass-bg)'
                      }}
                    >
                      <h4 style={{ fontWeight: 600, color: '#f8fafc' }}>{news.title}</h4>
                      <p style={{ fontSize: '0.85rem', color: '#94a3b8', marginTop: '0.25rem' }}>Tác giả: {news.author} | Ngày: {news.date}</p>
                    </div>
                  ))}

                  {selectedNews && (
                    <div className="glass-card" style={{ background: 'rgba(0, 0, 0, 0.2)', border: '1px dashed var(--accent-primary)', marginTop: '0.5rem' }}>
                      <h4 style={{ color: 'var(--accent-secondary)', marginBottom: '0.5rem' }}>{selectedNews.title}</h4>
                      <p style={{ color: '#e2e8f0', fontSize: '0.9rem' }}>{selectedNews.content}</p>
                      <div style={{ marginTop: '0.75rem', fontSize: '0.75rem', color: '#64748b' }}>
                        ⚡ Đã bắt đầu một custom span: <code>render-detail-{selectedNews.id}</code> để đo thời gian render client.
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Tab Content 2: Store / Checkout */}
          {activeTab === 'shop' && (
            <div>
              <h3 style={{ marginBottom: '1rem' }}>Cửa Hàng Công Nghệ Demo</h3>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.5rem' }}>
                {PRODUCTS.map((prod) => (
                  <div key={prod.id} className="glass-card" style={{ padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
                    <div style={{ flex: 1 }}>
                      <h4 style={{ color: '#f8fafc' }}>{prod.name}</h4>
                      <p style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.15rem' }}>{prod.description}</p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <span style={{ fontWeight: 'bold', color: 'var(--accent-secondary)' }}>${prod.price}</span>
                      <button onClick={() => addToCart(prod)} className="btn btn-secondary" style={{ padding: '0.4rem 0.8rem' }}>
                        <Plus size={14} /> Thêm
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Shopping Cart List */}
              <div className="glass-card" style={{ background: 'rgba(15, 23, 42, 0.4)' }}>
                <h4 style={{ borderBottom: '1px solid var(--glass-border)', paddingBottom: '0.5rem', marginBottom: '0.75rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <ShoppingBag size={16} /> Giỏ hàng của bạn ({cart.reduce((s, i) => s + i.quantity, 0)} sản phẩm)
                </h4>

                {cart.length === 0 ? (
                  <p style={{ textAlign: 'center', padding: '1.5rem 0', color: '#64748b' }}>Chưa có sản phẩm nào trong giỏ hàng.</p>
                ) : (
                  <div>
                    {cart.map((item) => (
                      <div key={item.id} className="flex-between" style={{ padding: '0.5rem 0', borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                        <span style={{ fontSize: '0.9rem' }}>{item.name} x{item.quantity}</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span style={{ color: '#94a3b8', fontSize: '0.9rem', marginRight: '0.5rem' }}>${item.price * item.quantity}</span>
                          <button onClick={() => updateCartQuantity(item.id, 1)} className="btn btn-secondary" style={{ padding: '0.25rem' }}>
                            <Plus size={12} />
                          </button>
                          <button onClick={() => updateCartQuantity(item.id, -1)} className="btn btn-secondary" style={{ padding: '0.25rem' }}>
                            <Minus size={12} />
                          </button>
                        </div>
                      </div>
                    ))}
                    
                    <div className="flex-between" style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--glass-border)', fontWeight: 'bold' }}>
                      <span>Tổng cộng:</span>
                      <span style={{ color: 'var(--color-success)', fontSize: '1.15rem' }}>
                        ${cart.reduce((sum, item) => sum + item.price * item.quantity, 0)}
                      </span>
                    </div>

                    <button 
                      onClick={handleCheckout} 
                      className="btn btn-primary" 
                      style={{ width: '100%', marginTop: '1rem' }} 
                      disabled={isCheckingOut}
                    >
                      {isCheckingOut ? (
                        <>
                          <RefreshCw className="animate-spin" size={16} /> Đang xử lý...
                        </>
                      ) : "Tiến Hành Thanh Toán"}
                    </button>
                  </div>
                )}
              </div>

              {/* Checkout Status Message */}
              {checkoutMessage && (
                <div 
                  className="glass-card" 
                  style={{ 
                    marginTop: '1rem', 
                    borderLeft: checkoutMessage.type === 'success' ? '4px solid var(--color-success)' : '4px solid var(--color-error)',
                    background: checkoutMessage.type === 'success' ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)'
                  }}
                >
                  <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
                    {checkoutMessage.type === 'success' ? (
                      <CheckCircle className="text-success" style={{ color: 'var(--color-success)', flexShrink: 0 }} />
                    ) : (
                      <XCircle className="text-danger" style={{ color: 'var(--color-error)', flexShrink: 0 }} />
                    )}
                    <div>
                      <h4 style={{ fontWeight: 600, color: '#f8fafc' }}>
                        {checkoutMessage.type === 'success' ? 'Đặt hàng hoàn tất!' : 'Lỗi thanh toán!'}
                      </h4>
                      <p style={{ fontSize: '0.85rem', color: '#cbd5e1', marginTop: '0.25rem' }}>{checkoutMessage.text}</p>
                      
                      {checkoutMessage.eventId && (
                        <div style={{ marginTop: '0.5rem', background: 'rgba(0,0,0,0.3)', padding: '0.5rem', borderRadius: '0.25rem', fontFamily: 'monospace', fontSize: '0.75rem' }}>
                          Sentry Event ID: {checkoutMessage.eventId}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tab Content 3: Sandbox */}
          {activeTab === 'sandbox' && (
            <div>
              <h3 style={{ marginBottom: '1rem' }}>Khu Vực Thử Nghiệm Báo Lỗi</h3>
              <p style={{ marginBottom: '1.5rem', fontSize: '0.85rem' }}>
                Kích hoạt các loại lỗi khác nhau để kiểm nghiệm cách Sentry SDK capture lỗi, trace ngược hành trình qua Breadcrumbs và lưu vết Stack Trace.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div className="glass-card" style={{ padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
                  <div>
                    <h4 style={{ color: '#f8fafc' }}>Unhandled Javascript Crash</h4>
                    <p style={{ fontSize: '0.75rem', color: '#64748b' }}>Gây lỗi sập ứng dụng React do gọi một hàm từ biến undefined</p>
                  </div>
                  <button onClick={triggerJsCrash} className="btn btn-danger" style={{ padding: '0.5rem 1rem' }}>
                    <Play size={14} /> Gây sập App
                  </button>
                </div>

                <div className="glass-card" style={{ padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
                  <div>
                    <h4 style={{ color: '#f8fafc' }}>Handled Error Try-Catch</h4>
                    <p style={{ fontSize: '0.75rem', color: '#64748b' }}>Bắt lỗi bằng try-catch và dùng Sentry.captureException để gửi lên dashboard</p>
                  </div>
                  <button onClick={triggerHandledError} className="btn btn-danger" style={{ padding: '0.5rem 1rem' }}>
                    <Play size={14} /> Gửi Handled Error
                  </button>
                </div>

                <div className="glass-card" style={{ padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
                  <div>
                    <h4 style={{ color: '#f8fafc' }}>Backend Express API Error</h4>
                    <p style={{ fontSize: '0.75rem', color: '#64748b' }}>Gọi một API lỗi 500 trên backend để test Sentry setup ở server</p>
                  </div>
                  <button onClick={triggerBackend500} className="btn btn-danger" style={{ padding: '0.5rem 1rem' }}>
                    <Play size={14} /> Kích hoạt Lỗi Server
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Side: Blackbox logs & Performance stats */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Sentry Blackbox Logger */}
          <div className="glass-card" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <h3 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', borderBottom: '1px solid var(--glass-border)', paddingBottom: '0.5rem' }}>
              <Terminal size={18} className="text-indigo" />
              Blackbox Logger (Lịch sử Breadcrumbs)
            </h3>
            <p style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '1rem' }}>
              Dưới đây là các Breadcrumb (hành trình người dùng) sẽ được gửi kèm khi xảy ra lỗi:
            </p>

            <div style={{ flex: 1, overflowY: 'auto', maxHeight: '280px', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {localBreadcrumbs.length === 0 ? (
                <div className="flex-center" style={{ minHeight: '150px', color: '#475569', fontStyle: 'italic', fontSize: '0.9rem' }}>
                  Hãy click các nút tương tác bên trái để ghi nhận Breadcrumbs...
                </div>
              ) : (
                localBreadcrumbs.map((bc, idx) => (
                  <div key={idx} className="breadcrumb-item" style={{ borderLeftColor: bc.level === 'error' ? 'var(--color-error)' : bc.level === 'warning' ? 'var(--color-warning)' : 'var(--accent-primary)' }}>
                    <div className="flex-between" style={{ marginBottom: '0.25rem' }}>
                      <span className="breadcrumb-category">[{bc.category}]</span>
                      <span style={{ fontSize: '0.7rem', color: '#475569' }}>{bc.timestamp}</span>
                    </div>
                    <div style={{ color: '#e2e8f0' }}>{bc.message}</div>
                    {Object.keys(bc.data).length > 0 && (
                      <pre style={{ fontSize: '0.7rem', color: '#64748b', background: 'rgba(0,0,0,0.2)', padding: '0.25rem', borderRadius: '0.25rem', marginTop: '0.25rem', overflowX: 'auto' }}>
                        {JSON.stringify(bc.data, null, 2)}
                      </pre>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Performance Tracing Panel */}
          <div className="glass-card">
            <h3 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', borderBottom: '1px solid var(--glass-border)', paddingBottom: '0.5rem' }}>
              <Activity size={18} className="text-emerald" />
              Performance Span Visualizer
            </h3>
            
            {lastPerformanceSpan ? (
              <div>
                <div className="flex-between">
                  <span style={{ fontSize: '0.95rem', fontWeight: 600, color: '#f8fafc' }}>
                    {lastPerformanceSpan.name}
                  </span>
                  <span className="badge badge-success" style={{ fontWeight: 'bold' }}>
                    {lastPerformanceSpan.duration}
                  </span>
                </div>
                <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: '#64748b' }}>
                  Operation (op): <code>{lastPerformanceSpan.op}</code>
                </div>
                <p style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: '#cbd5e1' }}>
                  {lastPerformanceSpan.details}
                </p>
                <div className="performance-bar">
                  <div className="performance-progress" style={{ width: '100%' }}></div>
                </div>
                <p style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.75rem', fontStyle: 'italic' }}>
                  ⚡ Custom Span này đo đạc hiệu năng của client và được gửi liên kết đồng bộ sang Backend để tạo biểu đồ Distributed Tracing trong tab Performance của Sentry.
                </p>
              </div>
            ) : (
              <div className="flex-center" style={{ minHeight: '100px', color: '#475569', fontStyle: 'italic', fontSize: '0.9rem', textAlign: 'center' }}>
                Đo lường hiệu năng (Spans) chưa bắt đầu.<br />Bấm "Xem tin tức" hoặc "Đặt hàng" để thực hiện đo lường.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Bọc toàn bộ ứng dụng trong Sentry Error Boundary để bắt lỗi render mà không sập hẳn ứng dụng.
export default Sentry.withErrorBoundary(App, {
  fallback: ({ error, componentStack, resetError }) => (
    <div className="flex-center" style={{ minHeight: '100vh', background: 'var(--bg-gradient)', padding: '2rem' }}>
      <div className="glass-card" style={{ maxWidth: '600px', border: '1px solid var(--color-error)', textAlign: 'center' }}>
        <AlertTriangle size={48} style={{ color: 'var(--color-error)', margin: '0 auto 1rem auto' }} />
        <h2 style={{ justifyContent: 'center', color: 'var(--color-error)', marginBottom: '1rem' }}>
          Ứng Dụng Đã Bị Sập (React Crash)!
        </h2>
        <p style={{ color: '#e2e8f0', marginBottom: '1.5rem', textAlign: 'left', background: 'rgba(0,0,0,0.3)', padding: '1rem', borderRadius: '0.5rem', fontFamily: 'monospace', fontSize: '0.85rem', overflowX: 'auto' }}>
          <strong>Error:</strong> {error?.toString()}<br /><br />
          <strong>Stack trace:</strong> {componentStack}
        </p>
        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
          <button 
            onClick={() => {
              // Reset error state
              resetError();
              window.location.reload();
            }} 
            className="btn btn-primary"
          >
            Tải lại Trang
          </button>
          <div style={{ display: 'flex', alignItems: 'center', fontSize: '0.85rem', color: '#64748b' }}>
            Event ID: {Sentry.lastEventId() || 'Đang gửi...'}
          </div>
        </div>
      </div>
    </div>
  ),
});
