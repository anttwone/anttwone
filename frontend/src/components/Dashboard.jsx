import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import axios from 'axios';
import { API } from '@/App';
import { Bitcoin, TrendingUp, Cpu, DollarSign, Users, Plus, Trash2, RefreshCw, Wallet, ArrowUpRight, Gift, LogOut } from 'lucide-react';

const Dashboard = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState(null);
  const [prices, setPrices] = useState({});
  const [rigs, setRigs] = useState([]);
  const [portfolio, setPortfolio] = useState([]);
  const [staking, setStaking] = useState([]);
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(false);

  // Modal states
  const [showAddRig, setShowAddRig] = useState(false);
  const [showAddCoin, setShowAddCoin] = useState(false);
  const [showStaking, setShowStaking] = useState(false);
  const [showWithdraw, setShowWithdraw] = useState(false);

  // Form states
  const [rigForm, setRigForm] = useState({ name: '', hashrate: '', power_consumption: '', coin: 'bitcoin' });
  const [coinForm, setCoinForm] = useState({ coin: '', amount: '', avg_buy_price: '' });
  const [stakeForm, setStakeForm] = useState({ coin: 'bitcoin', amount: '', duration_days: 30 });
  const [withdrawAmount, setWithdrawAmount] = useState('');

  useEffect(() => {
    const storedUser = localStorage.getItem('crypto_user');
    if (!storedUser) {
      navigate('/');
      return;
    }
    setUser(JSON.parse(storedUser));
  }, [navigate]);

  useEffect(() => {
    if (user) {
      fetchDashboardData();
      fetchPrices();
      const interval = setInterval(fetchPrices, 30000); // Update prices every 30s
      return () => clearInterval(interval);
    }
  }, [user]);

  useEffect(() => {
    // Check for payment session
    const sessionId = searchParams.get('session_id');
    if (sessionId) {
      checkPaymentStatus(sessionId);
    }
  }, [searchParams]);

  const checkPaymentStatus = async (sessionId) => {
    try {
      const response = await axios.get(`${API}/withdrawals/status/${sessionId}`);
      if (response.data.payment_status === 'paid') {
        toast.success('Withdrawal processed successfully!');
      } else if (response.data.status === 'expired') {
        toast.error('Payment session expired');
      } else {
        toast.info('Payment is being processed...');
        setTimeout(() => checkPaymentStatus(sessionId), 2000);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const fetchDashboardData = async () => {
    try {
      const [statsRes, rigsRes, portfolioRes, stakingRes] = await Promise.all([
        axios.get(`${API}/dashboard/${user.id}`),
        axios.get(`${API}/mining-rigs/${user.id}`),
        axios.get(`${API}/portfolio/${user.id}`),
        axios.get(`${API}/staking/${user.id}`)
      ]);
      setStats(statsRes.data);
      setRigs(rigsRes.data);
      setPortfolio(portfolioRes.data);
      setStaking(stakingRes.data);
    } catch (error) {
      console.error(error);
      toast.error('Failed to fetch dashboard data');
    }
  };

  const fetchPrices = async () => {
    try {
      const response = await axios.get(`${API}/prices?coins=bitcoin,ethereum,cardano,solana,polkadot,litecoin`);
      setPrices(response.data);
    } catch (error) {
      console.error(error);
    }
  };

  const handleAddRig = async () => {
    if (!rigForm.name || !rigForm.hashrate || !rigForm.power_consumption) {
      toast.error('Please fill all fields');
      return;
    }
    setLoading(true);
    try {
      await axios.post(`${API}/mining-rigs/${user.id}`, {
        name: rigForm.name,
        hashrate: parseFloat(rigForm.hashrate),
        power_consumption: parseFloat(rigForm.power_consumption),
        coin: rigForm.coin
      });
      toast.success('Mining rig added!');
      setShowAddRig(false);
      setRigForm({ name: '', hashrate: '', power_consumption: '', coin: 'bitcoin' });
      fetchDashboardData();
    } catch (error) {
      toast.error('Failed to add rig');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteRig = async (rigId) => {
    try {
      await axios.delete(`${API}/mining-rigs/${rigId}`);
      toast.success('Rig deleted');
      fetchDashboardData();
    } catch (error) {
      toast.error('Failed to delete rig');
    }
  };

  const handleAddCoin = async () => {
    if (!coinForm.coin || !coinForm.amount) {
      toast.error('Please fill all fields');
      return;
    }
    setLoading(true);
    try {
      await axios.post(`${API}/portfolio/${user.id}`, {
        coin: coinForm.coin.toLowerCase(),
        amount: parseFloat(coinForm.amount),
        avg_buy_price: parseFloat(coinForm.avg_buy_price) || 0
      });
      toast.success('Coin added to portfolio!');
      setShowAddCoin(false);
      setCoinForm({ coin: '', amount: '', avg_buy_price: '' });
      fetchDashboardData();
    } catch (error) {
      toast.error('Failed to add coin');
    } finally {
      setLoading(false);
    }
  };

  const handleStake = async () => {
    if (!stakeForm.amount || parseFloat(stakeForm.amount) <= 0) {
      toast.error('Enter valid amount');
      return;
    }
    if (!stats || parseFloat(stakeForm.amount) > stats.balance) {
      toast.error('Insufficient balance');
      return;
    }
    setLoading(true);
    try {
      await axios.post(`${API}/staking/${user.id}`, {
        coin: stakeForm.coin,
        amount: parseFloat(stakeForm.amount),
        duration_days: parseInt(stakeForm.duration_days)
      });
      toast.success('Staking position created!');
      setShowStaking(false);
      setStakeForm({ coin: 'bitcoin', amount: '', duration_days: 30 });
      fetchDashboardData();
    } catch (error) {
      toast.error('Failed to create stake');
    } finally {
      setLoading(false);
    }
  };

  const handleSimulateMining = async () => {
    if (rigs.length === 0) {
      toast.error('Add mining rigs first');
      return;
    }
    setLoading(true);
    try {
      const response = await axios.post(`${API}/mining/simulate/${user.id}`);
      toast.success(`Earned $${response.data.earned}!`);
      fetchDashboardData();
    } catch (error) {
      toast.error('Failed to simulate mining');
    } finally {
      setLoading(false);
    }
  };

  const handleWithdraw = async () => {
    const amount = parseFloat(withdrawAmount);
    if (!amount || amount < 10) {
      toast.error('Minimum withdrawal is $10');
      return;
    }
    if (!stats || amount > stats.balance) {
      toast.error('Insufficient balance');
      return;
    }
    setLoading(true);
    try {
      const response = await axios.post(`${API}/withdrawals/${user.id}`, {
        amount: amount,
        host_origin: window.location.origin
      });
      window.location.href = response.data.url; // Redirect to Stripe
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Withdrawal failed');
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('crypto_user');
    navigate('/');
  };

  const getCoinPrice = (coin) => {
    return prices[coin.toLowerCase()]?.usd || 0;
  };

  const getCoinChange = (coin) => {
    return prices[coin.toLowerCase()]?.usd_24h_change || 0;
  };

  if (!user || !stats) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <RefreshCw className="w-12 h-12 animate-spin text-blue-400 mx-auto mb-4" />
          <p className="text-gray-400">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-20">
      {/* Header */}
      <header className="px-6 py-4 border-b border-white/10 sticky top-0 backdrop-blur-xl bg-black/40 z-50">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
              <Bitcoin className="w-6 h-6 text-white" />
            </div>
            <span className="text-xl font-bold gradient-text">CryptoMine Pro</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="glass px-4 py-2 rounded-lg">
              <span className="text-sm text-gray-400">Balance: </span>
              <span className="font-semibold text-green-400">${stats.balance.toFixed(2)}</span>
            </div>
            <button className="btn-secondary py-2" onClick={handleLogout} data-testid="logout-btn">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Stats Cards */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="glass p-6 space-y-2" data-testid="balance-card">
            <div className="flex items-center justify-between">
              <span className="text-gray-400">Total Balance</span>
              <DollarSign className="w-5 h-5 text-green-400" />
            </div>
            <div className="text-3xl font-bold">${stats.balance.toFixed(2)}</div>
            <div className="text-sm text-gray-400">Available for withdrawal</div>
          </div>

          <div className="glass p-6 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-gray-400">Total Earned</span>
              <TrendingUp className="w-5 h-5 text-blue-400" />
            </div>
            <div className="text-3xl font-bold">${stats.total_earned.toFixed(2)}</div>
            <div className="text-sm text-green-400">+12% this month</div>
          </div>

          <div className="glass p-6 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-gray-400">Active Rigs</span>
              <Cpu className="w-5 h-5 text-purple-400" />
            </div>
            <div className="text-3xl font-bold">{stats.active_rigs}</div>
            <div className="text-sm text-gray-400">Mining now</div>
          </div>

          <div className="glass p-6 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-gray-400">Affiliate Earnings</span>
              <Users className="w-5 h-5 text-cyan-400" />
            </div>
            <div className="text-3xl font-bold">${stats.affiliate_earnings.toFixed(2)}</div>
            <div className="text-sm text-gray-400">From referrals</div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="glass p-6 mb-8">
          <h2 className="text-xl font-semibold mb-4">Quick Actions</h2>
          <div className="flex flex-wrap gap-3">
            <button className="btn-primary" onClick={() => setShowAddRig(true)} data-testid="add-rig-btn">
              <Plus className="w-4 h-4 mr-2 inline" />
              Add Mining Rig
            </button>
            <button className="btn-secondary" onClick={() => setShowAddCoin(true)} data-testid="add-coin-btn">
              <Plus className="w-4 h-4 mr-2 inline" />
              Add Coin
            </button>
            <button className="btn-secondary" onClick={() => setShowStaking(true)} data-testid="stake-btn">
              <TrendingUp className="w-4 h-4 mr-2 inline" />
              Stake Coins
            </button>
            <button className="btn-secondary" onClick={handleSimulateMining} disabled={loading} data-testid="mine-btn">
              <RefreshCw className={`w-4 h-4 mr-2 inline ${loading ? 'animate-spin' : ''}`} />
              Simulate Mining
            </button>
            <button className="btn-primary" onClick={() => setShowWithdraw(true)} data-testid="withdraw-btn">
              <Wallet className="w-4 h-4 mr-2 inline" />
              Withdraw
            </button>
          </div>
        </div>

        {/* Affiliate Section */}
        <div className="glass p-6 mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold mb-2">Your Affiliate Code</h2>
              <p className="text-gray-400 mb-4">Share this code and earn $10 per referral</p>
              <div className="flex items-center gap-3">
                <div className="bg-blue-500/20 border border-blue-500/30 px-6 py-3 rounded-lg text-2xl font-bold text-blue-400">
                  {stats.affiliate_code}
                </div>
                <button
                  className="btn-secondary"
                  onClick={async () => {
                    try {
                      if (navigator.clipboard && navigator.clipboard.writeText) {
                        await navigator.clipboard.writeText(stats.affiliate_code);
                        toast.success('Code copied!');
                      } else {
                        // Fallback for browsers without clipboard API
                        const textArea = document.createElement('textarea');
                        textArea.value = stats.affiliate_code;
                        textArea.style.position = 'fixed';
                        textArea.style.left = '-999999px';
                        document.body.appendChild(textArea);
                        textArea.select();
                        document.execCommand('copy');
                        document.body.removeChild(textArea);
                        toast.success('Code copied!');
                      }
                    } catch (error) {
                      toast.info(`Your code: ${stats.affiliate_code}`);
                    }
                  }}
                  data-testid="copy-code-btn"
                >
                  Copy Code
                </button>
              </div>
            </div>
            <Gift className="w-24 h-24 text-purple-400 opacity-30" />
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6 overflow-x-auto">
          {['overview', 'mining', 'portfolio', 'staking'].map(tab => (
            <button
              key={tab}
              className={`px-6 py-3 rounded-lg font-medium transition-all ${
                activeTab === tab
                  ? 'bg-blue-500 text-white'
                  : 'glass text-gray-400 hover:text-white'
              }`}
              onClick={() => setActiveTab(tab)}
              data-testid={`tab-${tab}`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="glass p-6">
              <h3 className="text-xl font-semibold mb-4">Live Crypto Prices</h3>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {Object.entries(prices).map(([coin, data]) => (
                  <div key={coin} className="bg-white/5 p-4 rounded-lg flex items-center justify-between">
                    <div>
                      <div className="font-semibold capitalize">{coin}</div>
                      <div className="text-2xl font-bold">${data.usd?.toFixed(2)}</div>
                    </div>
                    <div className={`text-right ${data.usd_24h_change >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      <div className="font-semibold">{data.usd_24h_change >= 0 ? '+' : ''}{data.usd_24h_change?.toFixed(2)}%</div>
                      <div className="text-sm">24h</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'mining' && (
          <div className="glass p-6">
            <h3 className="text-xl font-semibold mb-4">Mining Rigs ({rigs.length})</h3>
            {rigs.length === 0 ? (
              <div className="text-center py-12">
                <Cpu className="w-16 h-16 text-gray-600 mx-auto mb-4" />
                <p className="text-gray-400 mb-4">No mining rigs yet</p>
                <button className="btn-primary" onClick={() => setShowAddRig(true)} data-testid="add-first-rig-btn">
                  Add Your First Rig
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {rigs.map(rig => (
                  <div key={rig.id} className="bg-white/5 p-4 rounded-lg flex items-center justify-between" data-testid={`rig-${rig.id}`}>
                    <div className="flex-1">
                      <div className="font-semibold text-lg">{rig.name}</div>
                      <div className="text-sm text-gray-400">
                        {rig.hashrate} MH/s • {rig.power_consumption}W • Mining {rig.coin}
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className={`px-3 py-1 rounded-full text-sm ${rig.status === 'active' ? 'bg-green-500/20 text-green-400' : 'bg-gray-500/20 text-gray-400'}`}>
                        {rig.status}
                      </div>
                      <button
                        className="text-red-400 hover:text-red-300"
                        onClick={() => handleDeleteRig(rig.id)}
                        data-testid={`delete-rig-${rig.id}`}
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'portfolio' && (
          <div className="glass p-6">
            <h3 className="text-xl font-semibold mb-4">Portfolio ({portfolio.length} coins)</h3>
            {portfolio.length === 0 ? (
              <div className="text-center py-12">
                <Wallet className="w-16 h-16 text-gray-600 mx-auto mb-4" />
                <p className="text-gray-400 mb-4">No coins in portfolio</p>
                <button className="btn-primary" onClick={() => setShowAddCoin(true)} data-testid="add-first-coin-btn">
                  Add Coin
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {portfolio.map(item => {
                  const currentPrice = getCoinPrice(item.coin);
                  const totalValue = item.amount * currentPrice;
                  const change = getCoinChange(item.coin);
                  return (
                    <div key={item.id} className="bg-white/5 p-4 rounded-lg" data-testid={`portfolio-${item.coin}`}>
                      <div className="flex items-center justify-between mb-2">
                        <div className="font-semibold text-lg capitalize">{item.coin}</div>
                        <div className={`font-semibold ${change >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                          {change >= 0 ? '+' : ''}{change.toFixed(2)}%
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <div className="text-gray-400">
                          Amount: <span className="text-white">{item.amount.toFixed(6)}</span>
                        </div>
                        <div className="text-gray-400">
                          Value: <span className="text-white font-semibold">${totalValue.toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'staking' && (
          <div className="glass p-6">
            <h3 className="text-xl font-semibold mb-4">Staking Positions ({staking.length})</h3>
            {staking.length === 0 ? (
              <div className="text-center py-12">
                <TrendingUp className="w-16 h-16 text-gray-600 mx-auto mb-4" />
                <p className="text-gray-400 mb-4">No active stakes</p>
                <button className="btn-primary" onClick={() => setShowStaking(true)} data-testid="add-first-stake-btn">
                  Start Staking
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {staking.map(stake => {
                  const endDate = new Date(stake.end_date);
                  const daysLeft = Math.ceil((endDate - new Date()) / (1000 * 60 * 60 * 24));
                  return (
                    <div key={stake.id} className="bg-white/5 p-4 rounded-lg" data-testid={`stake-${stake.id}`}>
                      <div className="flex items-center justify-between mb-2">
                        <div className="font-semibold text-lg capitalize">{stake.coin}</div>
                        <div className="bg-purple-500/20 text-purple-400 px-3 py-1 rounded-full text-sm">
                          {stake.apy}% APY
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-4 text-sm">
                        <div>
                          <div className="text-gray-400">Staked</div>
                          <div className="font-semibold">{stake.amount} {stake.coin.toUpperCase()}</div>
                        </div>
                        <div>
                          <div className="text-gray-400">Duration</div>
                          <div className="font-semibold">{stake.duration_days} days</div>
                        </div>
                        <div>
                          <div className="text-gray-400">Days Left</div>
                          <div className="font-semibold text-cyan-400">{daysLeft > 0 ? daysLeft : 'Completed'}</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modals */}
      {showAddRig && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setShowAddRig(false)}>
          <div className="glass p-6 max-w-md w-full" onClick={e => e.stopPropagation()} data-testid="add-rig-modal">
            <h3 className="text-2xl font-bold mb-4">Add Mining Rig</h3>
            <div className="space-y-4">
              <input
                type="text"
                placeholder="Rig Name"
                value={rigForm.name}
                onChange={e => setRigForm({...rigForm, name: e.target.value})}
                className="w-full"
                data-testid="rig-name-input"
              />
              <input
                type="number"
                placeholder="Hashrate (MH/s)"
                value={rigForm.hashrate}
                onChange={e => setRigForm({...rigForm, hashrate: e.target.value})}
                className="w-full"
                data-testid="rig-hashrate-input"
              />
              <input
                type="number"
                placeholder="Power Consumption (W)"
                value={rigForm.power_consumption}
                onChange={e => setRigForm({...rigForm, power_consumption: e.target.value})}
                className="w-full"
                data-testid="rig-power-input"
              />
              <select
                value={rigForm.coin}
                onChange={e => setRigForm({...rigForm, coin: e.target.value})}
                className="w-full"
                data-testid="rig-coin-select"
              >
                <option value="bitcoin">Bitcoin</option>
                <option value="ethereum">Ethereum</option>
                <option value="litecoin">Litecoin</option>
              </select>
              <div className="flex gap-3">
                <button className="btn-primary flex-1" onClick={handleAddRig} disabled={loading} data-testid="submit-rig-btn">
                  {loading ? 'Adding...' : 'Add Rig'}
                </button>
                <button className="btn-secondary flex-1" onClick={() => setShowAddRig(false)} data-testid="cancel-rig-btn">
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showAddCoin && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setShowAddCoin(false)}>
          <div className="glass p-6 max-w-md w-full" onClick={e => e.stopPropagation()} data-testid="add-coin-modal">
            <h3 className="text-2xl font-bold mb-4">Add Coin to Portfolio</h3>
            <div className="space-y-4">
              <input
                type="text"
                placeholder="Coin Name (e.g., bitcoin)"
                value={coinForm.coin}
                onChange={e => setCoinForm({...coinForm, coin: e.target.value})}
                className="w-full"
                data-testid="coin-name-input"
              />
              <input
                type="number"
                step="0.00000001"
                placeholder="Amount"
                value={coinForm.amount}
                onChange={e => setCoinForm({...coinForm, amount: e.target.value})}
                className="w-full"
                data-testid="coin-amount-input"
              />
              <input
                type="number"
                placeholder="Avg Buy Price (Optional)"
                value={coinForm.avg_buy_price}
                onChange={e => setCoinForm({...coinForm, avg_buy_price: e.target.value})}
                className="w-full"
                data-testid="coin-price-input"
              />
              <div className="flex gap-3">
                <button className="btn-primary flex-1" onClick={handleAddCoin} disabled={loading} data-testid="submit-coin-btn">
                  {loading ? 'Adding...' : 'Add Coin'}
                </button>
                <button className="btn-secondary flex-1" onClick={() => setShowAddCoin(false)} data-testid="cancel-coin-btn">
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showStaking && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setShowStaking(false)}>
          <div className="glass p-6 max-w-md w-full" onClick={e => e.stopPropagation()} data-testid="stake-modal">
            <h3 className="text-2xl font-bold mb-4">Create Staking Position</h3>
            <div className="space-y-4">
              <select
                value={stakeForm.coin}
                onChange={e => setStakeForm({...stakeForm, coin: e.target.value})}
                className="w-full"
                data-testid="stake-coin-select"
              >
                <option value="bitcoin">Bitcoin</option>
                <option value="ethereum">Ethereum</option>
                <option value="cardano">Cardano</option>
              </select>
              <input
                type="number"
                step="0.01"
                placeholder="Amount to Stake"
                value={stakeForm.amount}
                onChange={e => setStakeForm({...stakeForm, amount: e.target.value})}
                className="w-full"
                data-testid="stake-amount-input"
              />
              <select
                value={stakeForm.duration_days}
                onChange={e => setStakeForm({...stakeForm, duration_days: parseInt(e.target.value)})}
                className="w-full"
                data-testid="stake-duration-select"
              >
                <option value="30">30 Days (5% APY)</option>
                <option value="60">60 Days (8% APY)</option>
                <option value="90">90 Days (12% APY)</option>
                <option value="180">180 Days (15% APY)</option>
                <option value="365">365 Days (20% APY)</option>
              </select>
              <div className="bg-blue-500/10 border border-blue-500/30 p-3 rounded-lg text-sm">
                <div className="text-gray-400">Available Balance: <span className="text-white font-semibold">${stats.balance.toFixed(2)}</span></div>
              </div>
              <div className="flex gap-3">
                <button className="btn-primary flex-1" onClick={handleStake} disabled={loading} data-testid="submit-stake-btn">
                  {loading ? 'Staking...' : 'Stake Now'}
                </button>
                <button className="btn-secondary flex-1" onClick={() => setShowStaking(false)} data-testid="cancel-stake-btn">
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showWithdraw && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setShowWithdraw(false)}>
          <div className="glass p-6 max-w-md w-full" onClick={e => e.stopPropagation()} data-testid="withdraw-modal">
            <h3 className="text-2xl font-bold mb-4">Withdraw to Bank</h3>
            <div className="space-y-4">
              <div className="bg-blue-500/10 border border-blue-500/30 p-4 rounded-lg">
                <div className="text-sm text-gray-400 mb-1">Available Balance</div>
                <div className="text-3xl font-bold">${stats.balance.toFixed(2)}</div>
              </div>
              <input
                type="number"
                step="0.01"
                placeholder="Amount to Withdraw (Min: $10)"
                value={withdrawAmount}
                onChange={e => setWithdrawAmount(e.target.value)}
                className="w-full"
                data-testid="withdraw-amount-input"
              />
              <div className="text-sm text-gray-400">
                <p>• Minimum withdrawal: $10</p>
                <p>• Processing via Stripe</p>
                <p>• Instant to your bank account</p>
              </div>
              <div className="flex gap-3">
                <button className="btn-primary flex-1" onClick={handleWithdraw} disabled={loading} data-testid="submit-withdraw-btn">
                  {loading ? 'Processing...' : 'Withdraw Now'}
                </button>
                <button className="btn-secondary flex-1" onClick={() => setShowWithdraw(false)} data-testid="cancel-withdraw-btn">
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;