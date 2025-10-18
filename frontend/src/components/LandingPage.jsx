import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import axios from 'axios';
import { API } from '@/App';
import { Bitcoin, TrendingUp, Cpu, Users, ArrowRight, Zap, Shield, Wallet } from 'lucide-react';

const LandingPage = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [affiliateCode, setAffiliateCode] = useState('');
  const [loading, setLoading] = useState(false);

  const handleGetStarted = async () => {
    if (!email || !email.includes('@')) {
      toast.error('Please enter a valid email');
      return;
    }

    setLoading(true);
    try {
      // Check if user exists
      let user;
      try {
        const response = await axios.get(`${API}/users/email/${email}`);
        user = response.data;
        toast.success('Welcome back!');
      } catch (error) {
        // User doesn't exist, create new
        const createResponse = await axios.post(`${API}/users`, {
          email,
          referred_by: affiliateCode || null
        });
        user = createResponse.data;
        toast.success('Account created! Starting with $100 demo balance.');
        
        // Give initial demo balance
        await axios.post(`${API}/mining/simulate/${user.id}`);
        await axios.post(`${API}/portfolio/${user.id}`, {
          coin: 'bitcoin',
          amount: 0.01,
          avg_buy_price: 50000
        });
      }

      // Store user in localStorage
      localStorage.setItem('crypto_user', JSON.stringify(user));
      navigate('/dashboard');
    } catch (error) {
      console.error(error);
      toast.error('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-10 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl animate-float"></div>
        <div className="absolute bottom-20 right-10 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl animate-float" style={{animationDelay: '2s'}}></div>
        <div className="absolute top-1/2 left-1/2 w-72 h-72 bg-cyan-500/10 rounded-full blur-3xl animate-float" style={{animationDelay: '4s'}}></div>
      </div>

      {/* Header */}
      <header className="relative z-10 px-6 py-6">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center">
              <Bitcoin className="w-7 h-7 text-white" />
            </div>
            <span className="text-2xl font-bold gradient-text">CryptoMine Pro</span>
          </div>
          <div className="flex items-center gap-4">
            <button className="btn-secondary" data-testid="login-btn" onClick={() => document.getElementById('email-input').focus()}>Sign In</button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative z-10 px-6 py-20 lg:py-32">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Left side - Content */}
            <div className="space-y-8">
              <div className="inline-block px-4 py-2 bg-blue-500/10 border border-blue-500/30 rounded-full text-sm text-blue-300">
                <Zap className="inline w-4 h-4 mr-2" />
                Mine, Stake & Earn Instantly
              </div>
              <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold leading-tight">
                The Future of
                <span className="gradient-text block">Crypto Mining</span>
              </h1>
              <p className="text-lg sm:text-xl text-gray-300 leading-relaxed">
                Start mining Bitcoin and altcoins with our advanced platform. Track your portfolio, stake for passive income, and withdraw instantly to any bank.
              </p>

              {/* Get Started Form */}
              <div className="glass p-6 space-y-4">
                <input
                  id="email-input"
                  type="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full"
                  data-testid="email-input"
                  onKeyPress={(e) => e.key === 'Enter' && handleGetStarted()}
                />
                <input
                  type="text"
                  placeholder="Affiliate Code (Optional)"
                  value={affiliateCode}
                  onChange={(e) => setAffiliateCode(e.target.value.toUpperCase())}
                  className="w-full"
                  data-testid="affiliate-input"
                />
                <button
                  className="btn-primary w-full flex items-center justify-center gap-2"
                  onClick={handleGetStarted}
                  disabled={loading}
                  data-testid="get-started-btn"
                >
                  {loading ? 'Loading...' : 'Get Started Free'}
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-4 pt-4">
                <div>
                  <div className="text-2xl font-bold text-blue-400">10K+</div>
                  <div className="text-sm text-gray-400">Active Miners</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-purple-400">$2M+</div>
                  <div className="text-sm text-gray-400">Paid Out</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-cyan-400">15%</div>
                  <div className="text-sm text-gray-400">Avg APY</div>
                </div>
              </div>
            </div>

            {/* Right side - Visual */}
            <div className="relative hidden lg:block">
              <div className="glass p-8 space-y-6 animate-pulse-glow">
                <div className="flex items-center justify-between">
                  <span className="text-gray-400">Live Mining Stats</span>
                  <div className="w-3 h-3 bg-green-400 rounded-full animate-pulse"></div>
                </div>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-white/5 rounded-lg">
                    <div className="flex items-center gap-3">
                      <Bitcoin className="w-8 h-8 text-orange-400" />
                      <div>
                        <div className="font-semibold">Bitcoin</div>
                        <div className="text-sm text-gray-400">BTC</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-green-400 font-semibold">+3.2%</div>
                      <div className="text-sm text-gray-400">$45,234</div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between p-4 bg-white/5 rounded-lg">
                    <div className="flex items-center gap-3">
                      <Cpu className="w-8 h-8 text-blue-400" />
                      <div>
                        <div className="font-semibold">Hashrate</div>
                        <div className="text-sm text-gray-400">Current</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold">250 MH/s</div>
                      <div className="text-sm text-green-400">+12% Today</div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between p-4 bg-white/5 rounded-lg">
                    <div className="flex items-center gap-3">
                      <Wallet className="w-8 h-8 text-purple-400" />
                      <div>
                        <div className="font-semibold">Earnings</div>
                        <div className="text-sm text-gray-400">Today</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold">$127.50</div>
                      <div className="text-sm text-gray-400">0.0028 BTC</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="relative z-10 px-6 py-20 bg-black/20">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl sm:text-5xl font-bold mb-4">Why Choose <span className="gradient-text">CryptoMine Pro</span></h2>
            <p className="text-lg text-gray-400">Everything you need to succeed in crypto mining</p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="glass glass-hover p-6 space-y-4">
              <div className="w-14 h-14 bg-blue-500/20 rounded-xl flex items-center justify-center">
                <Cpu className="w-7 h-7 text-blue-400" />
              </div>
              <h3 className="text-xl font-semibold">Mining Dashboard</h3>
              <p className="text-gray-400">Monitor your rigs, hashrate, and earnings in real-time with advanced analytics.</p>
            </div>

            <div className="glass glass-hover p-6 space-y-4">
              <div className="w-14 h-14 bg-purple-500/20 rounded-xl flex items-center justify-center">
                <TrendingUp className="w-7 h-7 text-purple-400" />
              </div>
              <h3 className="text-xl font-semibold">Portfolio Tracker</h3>
              <p className="text-gray-400">Track any cryptocurrency with live prices and performance metrics.</p>
            </div>

            <div className="glass glass-hover p-6 space-y-4">
              <div className="w-14 h-14 bg-green-500/20 rounded-xl flex items-center justify-center">
                <Shield className="w-7 h-7 text-green-400" />
              </div>
              <h3 className="text-xl font-semibold">Staking Pools</h3>
              <p className="text-gray-400">Earn passive income with up to 20% APY on your crypto holdings.</p>
            </div>

            <div className="glass glass-hover p-6 space-y-4">
              <div className="w-14 h-14 bg-cyan-500/20 rounded-xl flex items-center justify-center">
                <Users className="w-7 h-7 text-cyan-400" />
              </div>
              <h3 className="text-xl font-semibold">Affiliate Program</h3>
              <p className="text-gray-400">Earn $10 for every referral. Share your code and grow your earnings.</p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="relative z-10 px-6 py-20">
        <div className="max-w-4xl mx-auto text-center">
          <div className="glass p-12 space-y-6">
            <h2 className="text-4xl sm:text-5xl font-bold">Ready to Start <span className="gradient-text">Mining?</span></h2>
            <p className="text-xl text-gray-300">Join thousands of miners earning daily. Get started in less than 60 seconds.</p>
            <button className="btn-primary text-lg" onClick={() => document.getElementById('email-input').focus()} data-testid="cta-start-btn">
              Start Mining Now
              <ArrowRight className="inline w-5 h-5 ml-2" />
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 px-6 py-8 border-t border-white/10">
        <div className="max-w-7xl mx-auto text-center text-gray-400">
          <p>&copy; 2025 CryptoMine Pro. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;