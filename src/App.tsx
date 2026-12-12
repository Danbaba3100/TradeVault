import { useEffect, useMemo, useState } from 'react';
import { api, auth } from '@appdeploy/client';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  ChevronDown,
  CircleHelp,
  Clock3,
  Command,
  Compass,
  CreditCard,
  Eye,
  EyeOff,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';

type Market = {
  symbol: string;
  name: string;
  type: string;
  price: number;
  change: number;
};
type Holding = { symbol: string; quantity: number; averagePrice: number };
type Portfolio = { cash: number; holdings: Holding[] };
type Trade = {
  id: string;
  symbol: string;
  side: 'buy' | 'sell';
  quantity: number;
  price: number;
  total: number;
  createdAt: string;
};

const markets: Market[] = [
  {
    symbol: 'AAPL',
    name: 'Apple Inc.',
    type: 'Stock',
    price: 213.25,
    change: 1.42,
  },
  {
    symbol: 'NVDA',
    name: 'NVIDIA Corporation',
    type: 'Stock',
    price: 142.8,
    change: 2.86,
  },
  {
    symbol: 'MSFT',
    name: 'Microsoft',
    type: 'Stock',
    price: 428.76,
    change: -0.34,
  },
  {
    symbol: 'TSLA',
    name: 'Tesla, Inc.',
    type: 'Stock',
    price: 342.15,
    change: -1.18,
  },
  {
    symbol: 'BTC',
    name: 'Bitcoin',
    type: 'Crypto',
    price: 97250,
    change: 3.24,
  },
  {
    symbol: 'ETH',
    name: 'Ethereum',
    type: 'Crypto',
    price: 3642.5,
    change: 1.87,
  },
  {
    symbol: 'SOL',
    name: 'Solana',
    type: 'Crypto',
    price: 218.42,
    change: -2.15,
  },
  {
    symbol: 'EUR/USD',
    name: 'Euro / US Dollar',
    type: 'Forex',
    price: 1.0842,
    change: 0.21,
  },
  {
    symbol: 'GBP/USD',
    name: 'British Pound / US Dollar',
    type: 'Forex',
    price: 1.2718,
    change: -0.12,
  },
  {
    symbol: 'USD/JPY',
    name: 'US Dollar / Japanese Yen',
    type: 'Forex',
    price: 149.82,
    change: 0.38,
  },
];

const money = (value: number, compact = false) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: value < 10 ? 4 : 2,
    notation: compact && Math.abs(value) >= 100000 ? 'compact' : 'standard',
  }).format(value);

function App() {
  const [user, setUser] = useState<{
    userId: string;
    name?: string;
    email?: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [portfolio, setPortfolio] = useState<Portfolio>({
    cash: 100000,
    holdings: [],
  });
  const [trades, setTrades] = useState<Trade[]>([]);
  const [activeNav, setActiveNav] = useState('Overview');
  const [marketFilter, setMarketFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState('AAPL');
  const [side, setSide] = useState<'buy' | 'sell'>('buy');
  const [quantity, setQuantity] = useState('1');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [showBalance, setShowBalance] = useState(true);
  const [mobileMenu, setMobileMenu] = useState(false);

  const selectedMarket = markets.find(m => m.symbol === selected) ?? markets[0];
  const holdingsValue = useMemo(
    () =>
      portfolio.holdings.reduce((sum, h) => {
        const market = markets.find(m => m.symbol === h.symbol);
        return sum + (market?.price ?? h.averagePrice) * h.quantity;
      }, 0),
    [portfolio.holdings]
  );
  const totalValue = portfolio.cash + holdingsValue;
  const filteredMarkets = markets.filter(
    m =>
      (marketFilter === 'All' || m.type === marketFilter) &&
      (m.symbol.toLowerCase().includes(search.toLowerCase()) ||
        m.name.toLowerCase().includes(search.toLowerCase()))
  );

  async function refreshData() {
    const [p, t] = await Promise.all([
      api.get('/api/portfolio'),
      api.get('/api/trades'),
    ]);
    setPortfolio(p.data.portfolio);
    setTrades(t.data.trades);
  }

  useEffect(() => {
    let active = true;
    auth
      .getUser()
      .then(async restored => {
        if (!active) return;
        setUser(restored);
        if (restored) {
          try {
            await refreshData();
          } catch {
            setNotice('Could not load your practice account. Please refresh.');
          }
        }
        if (active) setLoading(false);
      })
      .catch(() => {
        if (active) {
          setNotice('Sign-in could not be restored. Please try again.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function signIn() {
    try {
      await auth.signInWithRedirect();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Sign-in failed. Try again.');
    }
  }

  async function placeTrade() {
    const amount = Number(quantity);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000) {
      setNotice('Enter a valid quantity greater than zero.');
      return;
    }
    setBusy(true);
    setNotice('');
    try {
      const result = await api.post('/api/trades', {
        symbol: selectedMarket.symbol,
        side,
        quantity: amount,
        requestId: crypto.randomUUID(),
      });
      setPortfolio(result.data.portfolio);
      setTrades(current => [result.data.trade, ...current].slice(0, 50));
      setNotice(
        `${side === 'buy' ? 'Buy' : 'Sell'} practice order completed for ${amount} ${selectedMarket.symbol}.`
      );
    } catch (e) {
      setNotice(
        e instanceof Error ? e.message : 'Order could not be completed.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await auth.signOut();
    setUser(null);
    setPortfolio({ cash: 100000, holdings: [] });
    setTrades([]);
  }

  if (loading)
    return (
      <div className="loading-screen">
        <div className="vault-mark">
          <Activity size={24} />
        </div>
        <span>Opening your vault…</span>
      </div>
    );

  if (!user)
    return (
      <main className="auth-screen">
        <div className="auth-glow" />
        <div className="auth-brand">
          <div className="brand-mark">
            <Activity size={21} />
          </div>
          <span>
            TRADE<span className="brand-accent">VAULT</span>
          </span>
        </div>
        <section className="auth-card">
          <div className="eyebrow">
            <span className="live-dot" /> THE PRACTICE FLOOR
          </div>
          <h1>
            Build your edge.
            <br />
            <em>Without the risk.</em>
          </h1>
          <p className="auth-copy">
            Explore stocks, crypto and forex in one focused workspace. Learn how
            markets move with a virtual portfolio.
          </p>
          <div className="auth-preview">
            <div>
              <span>STARTING VIRTUAL BALANCE</span>
              <strong>$100,000.00</strong>
            </div>
            <div className="preview-chip">
              <ShieldCheck size={14} /> SIMULATED
            </div>
          </div>
          <button className="primary-btn full-btn" onClick={signIn}>
            Enter TradeVault <ArrowUpRight size={17} />
          </button>
          <p className="legal-note">
            By continuing, you agree to use TradeVault for educational
            simulation only.
          </p>
        </section>
        <div className="auth-footer">
          MARKET KNOWLEDGE IS BUILT ONE DECISION AT A TIME.
        </div>
        {notice && <div className="toast">{notice}</div>}
      </main>
    );

  const navItems = [
    { label: 'Overview', icon: LayoutDashboard },
    { label: 'Markets', icon: ChartNoAxesCombined },
    { label: 'Portfolio', icon: BriefcaseBusiness },
    { label: 'Activity', icon: Clock3 },
  ];

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">
            <Activity size={20} />
          </div>
          <span>
            TRADE<span className="brand-accent">VAULT</span>
          </span>
          <button className="mobile-close" onClick={() => setMobileMenu(false)}>
            <X size={18} />
          </button>
        </div>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="side-nav">
          {navItems.map(item => (
            <button
              key={item.label}
              className={
                activeNav === item.label ? 'nav-item active' : 'nav-item'
              }
              onClick={() => {
                setActiveNav(item.label);
                setMobileMenu(false);
              }}
            >
              <item.icon size={17} />
              {item.label}
              {item.label === 'Activity' && (
                <span className="nav-count">{trades.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="learning-card">
            <div className="learning-icon">
              <BookOpen size={17} />
            </div>
            <strong>Learn as you trade</strong>
            <p>Every order is a chance to understand the market.</p>
            <button onClick={() => setActiveNav('Learn')}>
              Explore guide <ArrowUpRight size={13} />
            </button>
          </div>
          <button
            className="nav-item"
            onClick={() => setNotice('Settings are coming soon.')}
          >
            <Settings2 size={17} />
            Settings
          </button>
          <div className="profile-row">
            <div className="avatar">
              {(user.name || user.email || 'T').slice(0, 1).toUpperCase()}
            </div>
            <div className="profile-copy">
              <strong>{user.name || 'Trader'}</strong>
              <span>{user.email || 'Practice account'}</span>
            </div>
            <button className="icon-btn" title="Sign out" onClick={signOut}>
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>
      {mobileMenu && (
        <button
          className="mobile-scrim"
          onClick={() => setMobileMenu(false)}
          aria-label="Close navigation"
        />
      )}
      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu-btn"
              onClick={() => setMobileMenu(true)}
            >
              <Menu size={19} />
            </button>
            <div className="breadcrumb">
              Workspace <span>/</span> <strong>{activeNav}</strong>
            </div>
          </div>
          <div className="topbar-right">
            <div className="market-status">
              <span className="live-dot" /> SIMULATION MODE
            </div>
            <button
              className="icon-btn notification-btn"
              onClick={() => setNotice('You are all caught up.')}
            >
              <Bell size={17} />
            </button>
            <div className="avatar small-avatar">
              {(user.name || user.email || 'T').slice(0, 1).toUpperCase()}
            </div>
          </div>
        </header>
        <div className="content-wrap">
          {activeNav === 'Overview' && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">
                    SATURDAY, DECEMBER 12, 2026{' '}
                    <span className="heading-line" />
                  </div>
                  <h1>
                    Your market <em>overview.</em>
                  </h1>
                  <p>
                    Make informed practice decisions. No real money, no
                    pressure.
                  </p>
                </div>
                <button
                  className="outline-btn"
                  onClick={() => setActiveNav('Markets')}
                >
                  <Compass size={16} /> Explore markets
                </button>
              </div>
              <section className="metric-grid">
                <div className="metric-card primary-metric">
                  <div className="metric-top">
                    <span>TOTAL PRACTICE EQUITY</span>
                    <button
                      className="subtle-icon"
                      onClick={() => setShowBalance(!showBalance)}
                    >
                      {showBalance ? <Eye size={15} /> : <EyeOff size={15} />}
                    </button>
                  </div>
                  <div className="metric-value">
                    {showBalance ? money(totalValue) : '••••••••'}
                  </div>
                  <div className="metric-foot">
                    <span className="metric-tag">
                      <Sparkles size={12} /> VIRTUAL FUNDS
                    </span>
                    <span>Starting balance $100,000</span>
                  </div>
                  <div className="metric-watermark">
                    <ChartNoAxesCombined size={90} />
                  </div>
                </div>
                <div className="metric-card">
                  <div className="metric-top">
                    <span>AVAILABLE CASH</span>
                    <Wallet size={16} />
                  </div>
                  <div className="metric-value">
                    {showBalance ? money(portfolio.cash) : '••••••'}
                  </div>
                  <div className="metric-foot">
                    <span className="neutral-dot" /> Ready to practise
                  </div>
                </div>
                <div className="metric-card">
                  <div className="metric-top">
                    <span>INVESTED VALUE</span>
                    <BriefcaseBusiness size={16} />
                  </div>
                  <div className="metric-value">
                    {showBalance ? money(holdingsValue) : '••••••'}
                  </div>
                  <div className="metric-foot">
                    <span className="neutral-dot" /> {portfolio.holdings.length}{' '}
                    assets held
                  </div>
                </div>
                <div className="metric-card">
                  <div className="metric-top">
                    <span>COMPLETED ORDERS</span>
                    <Activity size={16} />
                  </div>
                  <div className="metric-value">{trades.length}</div>
                  <div className="metric-foot">
                    <span className="neutral-dot" /> Practice activity
                  </div>
                </div>
              </section>
              <section className="main-grid">
                <div className="panel market-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Market watch</h2>
                      <p>Explore simulated reference prices</p>
                    </div>
                    <button
                      className="text-link"
                      onClick={() => setActiveNav('Markets')}
                    >
                      View all <ArrowUpRight size={14} />
                    </button>
                  </div>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>ASSET</th>
                          <th>PRICE</th>
                          <th>24H CHANGE*</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {markets.slice(0, 6).map(m => (
                          <tr
                            key={m.symbol}
                            onClick={() => {
                              setSelected(m.symbol);
                              setActiveNav('Markets');
                            }}
                          >
                            <td>
                              <div className="asset-cell">
                                <div
                                  className={`asset-icon ${m.type.toLowerCase()}`}
                                >
                                  {m.symbol.slice(0, 1)}
                                </div>
                                <div>
                                  <strong>{m.symbol}</strong>
                                  <span>{m.name}</span>
                                </div>
                              </div>
                            </td>
                            <td className="price-cell">{money(m.price)}</td>
                            <td>
                              <span
                                className={
                                  m.change >= 0
                                    ? 'change positive'
                                    : 'change negative'
                                }
                              >
                                {m.change >= 0 ? '+' : ''}
                                {m.change.toFixed(2)}%
                              </span>
                            </td>
                            <td>
                              <button
                                className="mini-trade"
                                onClick={e => {
                                  e.stopPropagation();
                                  setSelected(m.symbol);
                                  setActiveNav('Markets');
                                }}
                              >
                                Trade
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="table-disclaimer">
                    *Illustrative sample movements. Not live market data.
                  </div>
                </div>
                <div className="panel activity-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Recent activity</h2>
                      <p>Your latest practice orders</p>
                    </div>
                    <button
                      className="text-link"
                      onClick={() => setActiveNav('Activity')}
                    >
                      History <ArrowUpRight size={14} />
                    </button>
                  </div>
                  {trades.length === 0 ? (
                    <div className="empty-state">
                      <div className="empty-icon">
                        <Activity size={20} />
                      </div>
                      <strong>No activity yet</strong>
                      <p>Your practice orders will appear here.</p>
                      <button
                        className="text-link"
                        onClick={() => setActiveNav('Markets')}
                      >
                        Find an asset <ArrowUpRight size={13} />
                      </button>
                    </div>
                  ) : (
                    <div className="activity-list">
                      {trades.slice(0, 5).map(t => (
                        <div className="activity-row" key={t.id}>
                          <div
                            className={
                              t.side === 'buy'
                                ? 'activity-symbol buy'
                                : 'activity-symbol sell'
                            }
                          >
                            {t.side === 'buy' ? (
                              <ArrowDownRight size={16} />
                            ) : (
                              <ArrowUpRight size={16} />
                            )}
                          </div>
                          <div className="activity-copy">
                            <strong>
                              {t.side === 'buy' ? 'Bought' : 'Sold'} {t.symbol}
                            </strong>
                            <span>
                              {new Date(t.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <div className="activity-amount">
                            <strong>{money(t.total)}</strong>
                            <span>{t.quantity} units</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
              <section className="education-strip">
                <div className="education-symbol">
                  <BookOpen size={20} />
                </div>
                <div>
                  <strong>Practice with purpose</strong>
                  <p>
                    TradeVault uses virtual funds and illustrative prices so you
                    can learn order basics and portfolio tracking.
                  </p>
                </div>
                <span className="education-badge">LEARNING ENVIRONMENT</span>
              </section>
            </>
          )}
          {activeNav === 'Markets' && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">EXPLORE ASSET CLASSES</div>
                  <h1>
                    Find your <em>market.</em>
                  </h1>
                  <p>Choose an asset to practise a simulated order.</p>
                </div>
                <div className="market-pill">
                  <Activity size={14} /> Reference quotes
                </div>
              </div>
              <div className="panel full-panel">
                <div className="market-toolbar">
                  <div className="filter-tabs">
                    {['All', 'Stock', 'Crypto', 'Forex'].map(f => (
                      <button
                        key={f}
                        className={
                          marketFilter === f
                            ? 'filter-tab selected'
                            : 'filter-tab'
                        }
                        onClick={() => setMarketFilter(f)}
                      >
                        {f === 'Stock'
                          ? 'Stocks'
                          : f === 'Crypto'
                            ? 'Crypto'
                            : f}
                      </button>
                    ))}
                  </div>
                  <div className="search-box">
                    <Search size={15} />
                    <input
                      placeholder="Search assets..."
                      value={search}
                      onChange={e => setSearch(e.target.value)}
                    />
                  </div>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>ASSET</th>
                        <th>CLASS</th>
                        <th>REFERENCE PRICE</th>
                        <th>ILLUSTRATIVE CHANGE</th>
                        <th>ACTION</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredMarkets.map(m => (
                        <tr key={m.symbol}>
                          <td>
                            <div className="asset-cell">
                              <div
                                className={`asset-icon ${m.type.toLowerCase()}`}
                              >
                                {m.symbol.slice(0, 1)}
                              </div>
                              <div>
                                <strong>{m.symbol}</strong>
                                <span>{m.name}</span>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className="type-label">{m.type}</span>
                          </td>
                          <td className="price-cell">{money(m.price)}</td>
                          <td>
                            <span
                              className={
                                m.change >= 0
                                  ? 'change positive'
                                  : 'change negative'
                              }
                            >
                              {m.change >= 0 ? '+' : ''}
                              {m.change.toFixed(2)}%
                            </span>
                          </td>
                          <td>
                            <button
                              className="mini-trade"
                              onClick={() => {
                                setSelected(m.symbol);
                                setSide('buy');
                              }}
                            >
                              Select
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {filteredMarkets.length === 0 && (
                    <div className="empty-state">
                      <strong>No assets found</strong>
                      <p>Try another symbol or asset class.</p>
                    </div>
                  )}
                </div>
              </div>
              <div className="order-layout">
                <div className="panel order-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Practice order</h2>
                      <p>
                        Simulated execution at the displayed reference price
                      </p>
                    </div>
                    <span className="practice-label">PAPER TRADE</span>
                  </div>
                  <div className="order-asset">
                    <div className="asset-icon large">
                      {selectedMarket.symbol.slice(0, 1)}
                    </div>
                    <div>
                      <strong>{selectedMarket.symbol}</strong>
                      <span>{selectedMarket.name}</span>
                    </div>
                    <div className="order-quote">
                      {money(selectedMarket.price)}
                      <span>Reference price</span>
                    </div>
                  </div>
                  <div className="side-switch">
                    <button
                      className={side === 'buy' ? 'side-buy chosen' : ''}
                      onClick={() => setSide('buy')}
                    >
                      Buy
                    </button>
                    <button
                      className={side === 'sell' ? 'side-sell chosen' : ''}
                      onClick={() => setSide('sell')}
                    >
                      Sell
                    </button>
                  </div>
                  <label className="field-label">Quantity</label>
                  <div className="quantity-field">
                    <input
                      type="number"
                      min="0.000001"
                      step="any"
                      value={quantity}
                      onChange={e => setQuantity(e.target.value)}
                    />
                    <span>{selectedMarket.symbol}</span>
                  </div>
                  <div className="order-summary">
                    <div>
                      <span>Reference price</span>
                      <strong>{money(selectedMarket.price)}</strong>
                    </div>
                    <div>
                      <span>Estimated total</span>
                      <strong>
                        {money((Number(quantity) || 0) * selectedMarket.price)}
                      </strong>
                    </div>
                    <div>
                      <span>Available virtual cash</span>
                      <strong>{money(portfolio.cash)}</strong>
                    </div>
                  </div>
                  <button
                    className={
                      side === 'buy'
                        ? 'primary-btn full-btn'
                        : 'sell-btn full-btn'
                    }
                    onClick={placeTrade}
                    disabled={busy}
                  >
                    {busy
                      ? 'Processing practice order…'
                      : `Place simulated ${side} order`}{' '}
                    <ArrowUpRight size={16} />
                  </button>
                  <p className="order-footnote">
                    <ShieldCheck size={13} /> No real funds are used. Orders are
                    simulated for learning.
                  </p>
                  {notice && <div className="inline-notice">{notice}</div>}
                </div>
                <div className="panel order-note">
                  <div className="note-icon">
                    <BookOpen size={18} />
                  </div>
                  <h3>Before you place an order</h3>
                  <p>
                    A market order in this learning environment uses the
                    platform's displayed reference price. Actual markets move
                    continuously and may behave differently.
                  </p>
                  <div className="note-divider" />
                  <div className="note-stat">
                    <span>Order type</span>
                    <strong>Market simulation</strong>
                  </div>
                  <div className="note-stat">
                    <span>Execution</span>
                    <strong>Instant practice fill</strong>
                  </div>
                  <div className="note-stat">
                    <span>Fees</span>
                    <strong>Not modelled</strong>
                  </div>
                </div>
              </div>
            </>
          )}
          {activeNav === 'Portfolio' && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">YOUR VIRTUAL POSITIONS</div>
                  <h1>
                    Portfolio <em>tracker.</em>
                  </h1>
                  <p>See how your practice holdings are allocated.</p>
                </div>
              </div>
              <section className="metric-grid portfolio-metrics">
                <div className="metric-card primary-metric">
                  <div className="metric-top">
                    <span>TOTAL PRACTICE EQUITY</span>
                    <Wallet size={16} />
                  </div>
                  <div className="metric-value">{money(totalValue)}</div>
                  <div className="metric-foot">
                    Virtual cash + estimated holdings
                  </div>
                </div>
                <div className="metric-card">
                  <div className="metric-top">
                    <span>AVAILABLE CASH</span>
                    <Wallet size={16} />
                  </div>
                  <div className="metric-value">{money(portfolio.cash)}</div>
                  <div className="metric-foot">Unallocated virtual funds</div>
                </div>
                <div className="metric-card">
                  <div className="metric-top">
                    <span>HOLDINGS</span>
                    <BriefcaseBusiness size={16} />
                  </div>
                  <div className="metric-value">
                    {portfolio.holdings.length}
                  </div>
                  <div className="metric-foot">Distinct assets</div>
                </div>
              </section>
              <div className="panel full-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Your holdings</h2>
                    <p>Estimated value at illustrative reference prices</p>
                  </div>
                </div>
                {portfolio.holdings.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-icon">
                      <BriefcaseBusiness size={20} />
                    </div>
                    <strong>Your portfolio is ready</strong>
                    <p>
                      Complete a simulated buy order to add your first holding.
                    </p>
                    <button
                      className="primary-btn"
                      onClick={() => setActiveNav('Markets')}
                    >
                      Explore markets <ArrowUpRight size={15} />
                    </button>
                  </div>
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>ASSET</th>
                          <th>QUANTITY</th>
                          <th>AVERAGE ENTRY</th>
                          <th>REFERENCE VALUE</th>
                        </tr>
                      </thead>
                      <tbody>
                        {portfolio.holdings.map(h => {
                          const m = markets.find(x => x.symbol === h.symbol);
                          return (
                            <tr key={h.symbol}>
                              <td>
                                <div className="asset-cell">
                                  <div className="asset-icon">
                                    {h.symbol.slice(0, 1)}
                                  </div>
                                  <div>
                                    <strong>{h.symbol}</strong>
                                    <span>{m?.name}</span>
                                  </div>
                                </div>
                              </td>
                              <td>{h.quantity}</td>
                              <td>{money(h.averagePrice)}</td>
                              <td className="price-cell">
                                {money(
                                  (m?.price ?? h.averagePrice) * h.quantity
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
          {activeNav === 'Activity' && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">ORDER JOURNAL</div>
                  <h1>
                    Practice <em>activity.</em>
                  </h1>
                  <p>A record of your simulated market decisions.</p>
                </div>
              </div>
              <div className="panel full-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Order history</h2>
                    <p>{trades.length} recorded practice orders</p>
                  </div>
                </div>
                {trades.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-icon">
                      <Clock3 size={20} />
                    </div>
                    <strong>No orders recorded</strong>
                    <p>Your completed practice orders will be saved here.</p>
                    <button
                      className="primary-btn"
                      onClick={() => setActiveNav('Markets')}
                    >
                      Go to markets <ArrowUpRight size={15} />
                    </button>
                  </div>
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>ASSET</th>
                          <th>TYPE</th>
                          <th>QUANTITY</th>
                          <th>PRICE</th>
                          <th>TOTAL</th>
                          <th>DATE</th>
                        </tr>
                      </thead>
                      <tbody>
                        {trades.map(t => (
                          <tr key={t.id}>
                            <td>
                              <strong>{t.symbol}</strong>
                            </td>
                            <td>
                              <span
                                className={
                                  t.side === 'buy'
                                    ? 'change positive'
                                    : 'change negative'
                                }
                              >
                                {t.side.toUpperCase()}
                              </span>
                            </td>
                            <td>{t.quantity}</td>
                            <td>{money(t.price)}</td>
                            <td className="price-cell">{money(t.total)}</td>
                            <td>
                              {new Date(t.createdAt).toLocaleDateString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
          {activeNav === 'Learn' && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">THE TRADEVAULT FIELD GUIDE</div>
                  <h1>
                    Learn the <em>language.</em>
                  </h1>
                  <p>
                    Understand the building blocks before exploring markets.
                  </p>
                </div>
              </div>
              <div className="learn-grid">
                {[
                  {
                    n: '01',
                    title: 'What is a market order?',
                    body: 'A market order is an instruction to buy or sell an asset at the best available price. In TradeVault, orders fill at a sample reference price.',
                  },
                  {
                    n: '02',
                    title: 'Understand your portfolio',
                    body: 'Your portfolio combines available cash and the estimated value of assets you hold. Values can change as market prices move.',
                  },
                  {
                    n: '03',
                    title: 'Stocks, crypto & forex',
                    body: 'Stocks represent ownership in companies, cryptocurrencies are digital assets, and forex involves exchanging one currency for another.',
                  },
                  {
                    n: '04',
                    title: 'Risk and diversification',
                    body: 'Different assets carry different risks. Diversification spreads exposure, but it does not guarantee gains or prevent losses.',
                  },
                ].map(x => (
                  <div className="panel lesson-card" key={x.n}>
                    <span>{x.n}</span>
                    <h3>{x.title}</h3>
                    <p>{x.body}</p>
                  </div>
                ))}
              </div>
            </>
          )}
          <footer className="app-footer">
            <span>TRADEVAULT © 2026</span>
            <span>
              <ShieldCheck size={13} /> EDUCATIONAL SIMULATION ONLY
            </span>
            <span>Prices are illustrative, not live quotes.</span>
          </footer>
        </div>
      </main>
      {notice && activeNav !== 'Markets' && (
        <div className="toast">
          {notice}
          <button onClick={() => setNotice('')}>
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
