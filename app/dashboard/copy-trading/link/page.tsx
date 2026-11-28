
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

const TRADERS = [
  { id: 'trader-01', name: 'Alexander Brooks', username: 'alexbrooks', strategy: 'Forex & Gold', experience: '8 Years', winRate: '78%' },
  { id: 'trader-02', name: 'Daniel Carter', username: 'danielcarter', strategy: 'Crypto Trading', experience: '6 Years', winRate: '82%' },
  { id: 'trader-03', name: 'Marcus Bennett', username: 'marcusbennett', strategy: 'Swing Trading', experience: '7 Years', winRate: '75%' },
  { id: 'trader-04', name: 'Ryan Mitchell', username: 'ryanmitchell', strategy: 'Day Trading', experience: '5 Years', winRate: '73%' },
  { id: 'trader-05', name: 'Oliver James', username: 'oliverjames', strategy: 'Forex Trading', experience: '9 Years', winRate: '85%' },
  { id: 'trader-06', name: 'William Scott', username: 'williamscott', strategy: 'Crypto & Forex', experience: '7 Years', winRate: '80%' },
  { id: 'trader-07', name: 'Ethan Walker', username: 'ethanwalker', strategy: 'Gold Trading', experience: '6 Years', winRate: '76%' },
  { id: 'trader-08', name: 'Benjamin Harris', username: 'benjaminharris', strategy: 'Forex Scalping', experience: '10 Years', winRate: '81%' },
  { id: 'trader-09', name: 'Lucas Anderson', username: 'lucasanderson', strategy: 'Crypto Trading', experience: '5 Years', winRate: '74%' },
  { id: 'trader-10', name: 'Henry Thompson', username: 'henrythompson', strategy: 'Swing Trading', experience: '8 Years', winRate: '79%' },
  { id: 'trader-11', name: 'Samuel Wilson', username: 'samuelwilson', strategy: 'Forex Trading', experience: '11 Years', winRate: '84%' },
  { id: 'trader-12', name: 'Matthew Lewis', username: 'matthewlewis', strategy: 'Day Trading', experience: '6 Years', winRate: '77%' },
  { id: 'trader-13', name: 'David Robinson', username: 'davidrobinson', strategy: 'Crypto & Forex', experience: '9 Years', winRate: '83%' },
  { id: 'trader-14', name: 'Joseph Clark', username: 'josephclark', strategy: 'Gold & Forex', experience: '7 Years', winRate: '80%' },
  { id: 'trader-15', name: 'Christopher Hall', username: 'christopherhall', strategy: 'Multi-Asset Trading', experience: '12 Years', winRate: '86%' },
];

export default function LinkTraderPage() {
  const router = useRouter();

  const [selectedTrader, setSelectedTrader] = useState(
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('trader') || ''
      : ''
  );

  const [allocatedAmount, setAllocatedAmount] = useState('');
  const [stopLossPercentage, setStopLossPercentage] = useState('20.00');
  const [step, setStep] = useState<'select' | 'allocation'>('select');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const trader = TRADERS.find((item) => item.id === selectedTrader);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!trader) {
      setError('Please select a trader.');
      return;
    }

    const amount = Number(allocatedAmount);
    const stopLoss = Number(stopLossPercentage);

    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter a valid allocation amount.');
      return;
    }

    if (!Number.isFinite(stopLoss) || stopLoss < 0 || stopLoss > 100) {
      setError('Stop loss must be between 0 and 100%.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const res = await fetch('/api/copy-trading/follow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          traderIdentifier: trader.id,
          allocatedAmount: amount,
          stopLossPercentage: stopLoss,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit copy trading request.');
      }

      setSuccess(data.message || 'Copy trading request submitted successfully.');

      router.push('/dashboard/copy-trading');
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Something went wrong.'
      );
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'w-full px-4 py-3 bg-[#181a26] border border-[#26293d] rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-[#7c3aed] transition-colors';

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-8 mt-6 text-white">

      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-wide">
          COPY TRADING
        </h1>
        <p className="text-gray-400 text-sm mt-2">
          Select a trader and configure your copy trading allocation.
        </p>
      </div>

      {error && (
        <div className="mb-5 p-3 bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl text-sm">
          {error}
        </div>
      )}

      {success && (
        <div className="mb-5 p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 rounded-xl text-sm">
          {success}
        </div>
      )}

      {step === 'select' && (
        <>
          <div className="flex justify-between items-center mb-5">
            <h2 className="text-lg font-semibold">
              Available Traders
            </h2>
            <span className="text-sm text-purple-400">
              15 Profiles
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">

            {TRADERS.map((item) => {
              const isSelected = selectedTrader === item.id;

              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => {
                    setSelectedTrader(item.id);
                    setError('');
                  }}
                  className={`text-left p-5 rounded-2xl border transition-all ${
                    isSelected
                      ? 'border-purple-500 bg-purple-500/10 ring-1 ring-purple-500'
                      : 'border-[#26293d] bg-[#12131a] hover:border-purple-500/50'
                  }`}
                >
                  <div className="flex justify-between items-center mb-4">
                    <div className="w-12 h-12 rounded-full bg-purple-500/15 flex items-center justify-center text-purple-400 font-bold">
                      {item.name.split(' ').map((n) => n[0]).join('')}
                    </div>

                    {isSelected && (
                      <span className="text-purple-400 text-sm font-semibold">
                        SELECTED
                      </span>
                    )}
                  </div>

                  <h3 className="font-semibold text-white">
                    {item.name}
                  </h3>

                  <p className="text-xs text-gray-500 mt-1">
                    @{item.username}
                  </p>

                  <div className="mt-4 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-400">Strategy</span>
                      <span>{item.strategy}</span>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-gray-400">Experience</span>
                      <span>{item.experience}</span>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-gray-400">Illustrative win rate</span>
                      <span className="text-emerald-400">{item.winRate}</span>
                    </div>
                  </div>

                  <div className="mt-5 text-center py-2 rounded-lg bg-purple-500/10 text-purple-400 text-sm font-medium">
                    {isSelected ? 'Trader Selected' : 'Select Trader'}
                  </div>
                </button>
              );
            })}

          </div>

          <button
            type="button"
            disabled={!trader}
            onClick={() => {
              setError('');
              setStep('allocation');
            }}
            className="w-full mt-8 py-4 bg-purple-600 hover:bg-purple-700 rounded-xl font-semibold disabled:opacity-40 transition-colors"
          >
            CONTINUE TO ALLOCATION
          </button>
        </>
      )}

      {step === 'allocation' && trader && (
        <div className="max-w-xl mx-auto bg-[#12131a] border border-[#26293d] rounded-2xl p-6 md:p-8">

          <button
            type="button"
            onClick={() => {
              setStep('select');
              setError('');
            }}
            className="text-purple-400 text-sm mb-6 hover:text-purple-300"
          >
            ← Change Trader
          </button>

          <div className="text-center mb-8">
            <div className="w-16 h-16 mx-auto rounded-full bg-purple-500/15 flex items-center justify-center text-purple-400 text-xl font-bold">
              {trader.name.split(' ').map((n) => n[0]).join('')}
            </div>

            <h2 className="text-xl font-bold mt-4">
              {trader.name}
            </h2>

            <p className="text-gray-400 text-sm mt-1">
              {trader.strategy}
            </p>

            <span className="inline-block mt-3 px-3 py-1 rounded-full bg-purple-500/10 text-purple-400 text-xs">
              Selected Trader
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">

            <div>
              <label className="block text-sm text-gray-400 mb-2">
                Allocated Amount (USD)
              </label>

              <input
                type="number"
                min="0.01"
                step="0.01"
                value={allocatedAmount}
                onChange={(e) => setAllocatedAmount(e.target.value)}
                placeholder="Enter allocation amount"
                required
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-2">
                Stop Loss Percentage (%)
              </label>

              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={stopLossPercentage}
                onChange={(e) => setStopLossPercentage(e.target.value)}
                required
                className={inputClass}
              />

              <p className="text-xs text-gray-500 mt-2">
                This is your configured loss threshold, not a guarantee against losses.
              </p>
            </div>

            <div className="p-4 bg-[#181a26] border border-[#26293d] rounded-xl">
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Selected Trader</span>
                <span>{trader.name}</span>
              </div>

              <div className="flex justify-between text-sm mt-3">
                <span className="text-gray-400">Allocation</span>
                <span>
                  ${allocatedAmount ? Number(allocatedAmount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}
                </span>
              </div>

              <div className="flex justify-between text-sm mt-3">
                <span className="text-gray-400">Stop Loss</span>
                <span>{stopLossPercentage}%</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 bg-purple-600 hover:bg-purple-700 rounded-xl font-semibold disabled:opacity-50 transition-colors"
            >
              {loading ? 'SUBMITTING REQUEST...' : 'SUBMIT COPY TRADING REQUEST'}
            </button>

          </form>
        </div>
      )}

    </div>
  );
}
