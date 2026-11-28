'use client';

import { useEffect, useMemo, useState } from 'react';

type CopyStatus = 'PENDING_APPROVAL' | 'ACTIVE' | 'PAUSED' | 'REJECTED' | 'TERMINATED';

interface CopyRequest {
  id: string;
  investorId: string;
  masterTraderId: string | null;
  traderIdentifier?: string | null;
  allocatedAmount: string | number;
  status: string;
  linkedAt?: string;
}

interface TraderAccount {
  id: string;
  name?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  email: string;
  role: string;
  status?: string | null;
}

interface CustomerOption {
  id: string;
  name: string;
  email: string;
  walletBalance: string;
  currency: string;
}

interface LinkedTrader {
  id: string;
  traderIdentifier: string | null;
  traderName: string;
  username: string;
  strategy: string;
  allocatedAmount: string;
  stopLossPercentage: string;
  status: CopyStatus;
  linkedAt: string;
}

interface CustomerOverview {
  customer: { id: string; name: string; email: string };
  walletBalance: string;
  currency: string;
  totalAllocated: string;
  requestCount: number;
  activeCount: number;
  pendingCount: number;
  relations: LinkedTrader[];
}

const STATUS_OPTIONS: CopyStatus[] = [
  'PENDING_APPROVAL',
  'ACTIVE',
  'PAUSED',
  'REJECTED',
  'TERMINATED',
];

function money(value: string | number, currency = 'USD') {
  const amount = Number(value);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

function readableStatus(status: string) {
  return status.replaceAll('_', ' ');
}

function statusClass(status: string) {
  switch (status) {
    case 'ACTIVE':
      return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
    case 'PENDING_APPROVAL':
      return 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20';
    case 'PAUSED':
      return 'bg-orange-500/10 text-orange-400 border-orange-500/20';
    case 'REJECTED':
      return 'bg-red-500/10 text-red-400 border-red-500/20';
    default:
      return 'bg-gray-500/10 text-gray-400 border-gray-500/20';
  }
}

export default function AdminCopyRequestsPage() {
  const [requests, setRequests] = useState<CopyRequest[]>([]);
  const [traders, setTraders] = useState<TraderAccount[]>([]);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [overview, setOverview] = useState<CustomerOverview | null>(null);
  const [customerSearch, setCustomerSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [showTraderModal, setShowTraderModal] = useState(false);
  const [traderName, setTraderName] = useState('');
  const [traderFirstName, setTraderFirstName] = useState('');
  const [traderLastName, setTraderLastName] = useState('');
  const [traderEmail, setTraderEmail] = useState('');
  const [traderPassword, setTraderPassword] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createSuccess, setCreateSuccess] = useState('');

  const [editRelation, setEditRelation] = useState<LinkedTrader | null>(null);
  const [editAllocation, setEditAllocation] = useState('');
  const [editStopLoss, setEditStopLoss] = useState('');
  const [editStatus, setEditStatus] = useState<CopyStatus>('PENDING_APPROVAL');
  const [savingRelation, setSavingRelation] = useState(false);

  const [walletAction, setWalletAction] = useState<'FUNDING' | 'PROFIT' | null>(null);
  const [walletAmount, setWalletAmount] = useState('');
  const [walletReason, setWalletReason] = useState('');
  const [savingWallet, setSavingWallet] = useState(false);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((customer) =>
      `${customer.name} ${customer.email}`.toLowerCase().includes(q)
    );
  }, [customers, customerSearch]);

  async function readJson(response: Response) {
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.success === false) {
      throw new Error(data.error || 'The request could not be completed.');
    }
    return data;
  }

  async function fetchRequests() {
    const response = await fetch('/api/admin/copy-requests', { cache: 'no-store' });
    const data = await readJson(response);
    setRequests(data.data || []);
  }

  async function fetchTraders() {
    const response = await fetch('/api/admin/traders', { cache: 'no-store' });
    const data = await readJson(response);
    setTraders(data.data || []);
  }

  async function fetchCustomers() {
    const response = await fetch('/api/admin/copy-trading/customers', { cache: 'no-store' });
    const data = await readJson(response);
    setCustomers(data.data || []);
    return (data.data || []) as CustomerOption[];
  }

  async function fetchOverview(userId: string) {
    if (!userId) {
      setOverview(null);
      return;
    }
    setOverviewLoading(true);
    setErrorMsg('');
    try {
      const response = await fetch(
        `/api/admin/copy-trading/customers?userId=${encodeURIComponent(userId)}`,
        { cache: 'no-store' }
      );
      const data = await readJson(response);
      setOverview(data.data);
    } catch (error) {
      setOverview(null);
      setErrorMsg(error instanceof Error ? error.message : 'Could not load customer overview.');
    } finally {
      setOverviewLoading(false);
    }
  }

  useEffect(() => {
    let alive = true;
    Promise.all([fetchRequests(), fetchTraders(), fetchCustomers()])
      .then(([_, __, customerRows]) => {
        if (alive && customerRows.length > 0) setSelectedCustomerId(customerRows[0].id);
      })
      .catch((error) => {
        if (alive) setErrorMsg(error instanceof Error ? error.message : 'Failed to load admin data.');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (selectedCustomerId) void fetchOverview(selectedCustomerId);
    else setOverview(null);
  }, [selectedCustomerId]);

  async function handleReviewAction(id: string, action: 'APPROVE' | 'REJECT') {
    setMessage('');
    setErrorMsg('');
    try {
      const response = await fetch(`/api/admin/copy-requests/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await readJson(response);
      setMessage(data.message || 'Copy request updated.');
      await fetchRequests();
      if (selectedCustomerId) await fetchOverview(selectedCustomerId);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Could not update request.');
    }
  }

  async function handleCreateTrader(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreating(true);
    setCreateError('');
    setCreateSuccess('');
    try {
      const response = await fetch('/api/admin/traders/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: traderName,
          firstName: traderFirstName,
          lastName: traderLastName,
          email: traderEmail,
          password: traderPassword,
        }),
      });
      const data = await readJson(response);
      setCreateSuccess(data.message || 'Master trader account created.');
      setTraderName('');
      setTraderFirstName('');
      setTraderLastName('');
      setTraderEmail('');
      setTraderPassword('');
      await fetchTraders();
      window.setTimeout(() => {
        setShowTraderModal(false);
        setCreateSuccess('');
      }, 1200);
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : 'Could not create trader.');
    } finally {
      setCreating(false);
    }
  }

  function openEdit(relation: LinkedTrader) {
    setEditRelation(relation);
    setEditAllocation(relation.allocatedAmount);
    setEditStopLoss(relation.stopLossPercentage);
    setEditStatus(relation.status);
  }

  async function saveRelation(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editRelation) return;
    setSavingRelation(true);
    setErrorMsg('');
    setMessage('');
    try {
      const response = await fetch(`/api/admin/copy-trading/relations/${editRelation.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          allocatedAmount: editAllocation,
          stopLossPercentage: editStopLoss,
          status: editStatus,
        }),
      });
      const data = await readJson(response);
      setMessage(data.message || 'Trader allocation updated.');
      setEditRelation(null);
      await fetchOverview(selectedCustomerId);
      await fetchRequests();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Could not update trader allocation.');
    } finally {
      setSavingRelation(false);
    }
  }

  function openWalletAction(type: 'FUNDING' | 'PROFIT') {
    setWalletAction(type);
    setWalletAmount('');
    setWalletReason('');
  }

  async function saveWalletAction(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCustomerId || !walletAction) return;
    setSavingWallet(true);
    setErrorMsg('');
    setMessage('');
    try {
      const response = await fetch('/api/admin/copy-trading/wallet-adjustment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: selectedCustomerId,
          amount: walletAmount,
          type: walletAction,
          reason: walletReason,
        }),
      });
      const data = await readJson(response);
      setMessage(data.message || 'Copy Trading wallet updated.');
      setWalletAction(null);
      await fetchOverview(selectedCustomerId);
      await fetchCustomers();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Could not update wallet.');
    } finally {
      setSavingWallet(false);
    }
  }

  if (loading) {
    return <div className="p-6 text-center text-gray-400">Loading admin data...</div>;
  }

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-6 text-white space-y-10">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-wide">Admin: Copy Trading Management</h1>
          <p className="text-sm text-gray-400 mt-1">View and manage each customer&apos;s Copy Trading Overview.</p>
        </div>
        <button type="button" onClick={() => setShowTraderModal(true)}
          className="px-4 py-2.5 bg-[#7c3aed] hover:bg-[#6d28d9] rounded-xl font-semibold">
          + Create Master Trader
        </button>
      </div>

      {message && <div role="status" className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-sm">{message}</div>}
      {errorMsg && <div role="alert" className="p-3 rounded-xl border border-red-500/30 bg-red-500/10 text-red-400 text-sm">{errorMsg}</div>}

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Select Customer</h2>
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(260px,1fr)] gap-3">
          <input value={customerSearch} onChange={(e) => setCustomerSearch(e.target.value)}
            placeholder="Search customer by name or email"
            className="w-full px-4 py-3 bg-[#12131a] border border-[#26293d] rounded-xl text-white outline-none focus:border-purple-500" />
          <select value={selectedCustomerId} onChange={(e) => setSelectedCustomerId(e.target.value)}
            className="w-full px-4 py-3 bg-[#12131a] border border-[#26293d] rounded-xl text-white outline-none focus:border-purple-500">
            <option value="">Choose a customer</option>
            {filteredCustomers.map((customer) => (
              <option key={customer.id} value={customer.id}>{customer.name} — {customer.email}</option>
            ))}
          </select>
        </div>
        {customers.length === 0 && <p className="text-sm text-gray-400">No customer accounts were returned by the admin customers endpoint.</p>}
      </section>

      {overviewLoading && <div className="p-8 text-center text-gray-400 bg-[#12131a] border border-[#26293d] rounded-2xl">Loading customer Copy Trading Overview...</div>}

      {overview && !overviewLoading && (
        <section className="space-y-6">
          <div>
            <h2 className="text-xl font-bold">COPY TRADING OVERVIEW</h2>
            <p className="text-sm text-gray-400 mt-1">{overview.customer.name} · {overview.customer.email}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-[#12131a] border border-[#26293d] rounded-2xl p-6">
              <p className="text-sm text-gray-400">Copy Trading Wallet Balance</p>
              <h3 className="text-2xl font-bold mt-3">{money(overview.walletBalance, overview.currency)}</h3>
              <p className="text-xs text-gray-500 mt-2">Available balance in the customer&apos;s Copy Trading wallet</p>
              <div className="flex flex-wrap gap-2 mt-4">
                <button type="button" onClick={() => openWalletAction('FUNDING')} className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold">Fund Wallet</button>
                <button type="button" onClick={() => openWalletAction('PROFIT')} className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold">Record Verified Profit</button>
              </div>
            </div>
            <div className="bg-[#12131a] border border-[#26293d] rounded-2xl p-6">
              <p className="text-sm text-gray-400">Total Allocated Amount</p>
              <h3 className="text-2xl font-bold mt-3">{money(overview.totalAllocated, overview.currency)}</h3>
              <p className="text-xs text-gray-500 mt-2">Total allocation across recorded trader requests</p>
            </div>
            <div className="bg-[#12131a] border border-[#26293d] rounded-2xl p-6">
              <p className="text-sm text-gray-400">Linked Trader Requests</p>
              <h3 className="text-2xl font-bold mt-3">{overview.requestCount}</h3>
              <div className="flex gap-4 text-xs mt-2">
                <span className="text-emerald-400">{overview.activeCount} Active</span>
                <span className="text-yellow-400">{overview.pendingCount} Pending</span>
              </div>
            </div>
          </div>

          <div className="bg-[#12131a] border border-[#26293d] rounded-2xl overflow-hidden">
            <div className="p-5 md:p-6 border-b border-[#26293d]">
              <h3 className="text-lg font-semibold">Linked Traders</h3>
              <p className="text-sm text-gray-400 mt-1">Customer allocations and approval statuses.</p>
            </div>
            {overview.relations.length === 0 ? (
              <div className="p-10 text-center text-gray-400">This customer has no linked trader requests.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#181a26] text-gray-400">
                    <tr>
                      <th className="px-5 py-4 font-medium">Trader</th>
                      <th className="px-5 py-4 font-medium">Strategy</th>
                      <th className="px-5 py-4 font-medium">Allocation</th>
                      <th className="px-5 py-4 font-medium">Stop Loss</th>
                      <th className="px-5 py-4 font-medium">Status</th>
                      <th className="px-5 py-4 font-medium">Date Linked</th>
                      <th className="px-5 py-4 font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#26293d]">
                    {overview.relations.map((relation) => (
                      <tr key={relation.id} className="hover:bg-white/[0.02]">
                        <td className="px-5 py-4">
                          <div className="font-semibold">{relation.traderName}</div>
                          <div className="text-xs text-gray-500 mt-1">@{relation.username}</div>
                        </td>
                        <td className="px-5 py-4 text-gray-300">{relation.strategy}</td>
                        <td className="px-5 py-4 font-medium">{money(relation.allocatedAmount, overview.currency)}</td>
                        <td className="px-5 py-4 text-gray-300">{Number(relation.stopLossPercentage).toFixed(2)}%</td>
                        <td className="px-5 py-4"><span className={`inline-flex px-3 py-1 rounded-full border text-xs font-medium ${statusClass(relation.status)}`}>{readableStatus(relation.status)}</span></td>
                        <td className="px-5 py-4 text-gray-400 whitespace-nowrap">{new Date(relation.linkedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}</td>
                        <td className="px-5 py-4"><button type="button" onClick={() => openEdit(relation)} className="px-3 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-xs font-semibold">Edit</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <p className="text-xs text-gray-500">Allocation edits update the recorded allocation value only; they do not move funds between wallets. Wallet credits are recorded separately in the Copy Trading transaction ledger.</p>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Pending Copy Trader Requests</h2>
        {requests.length === 0 ? (
          <div className="p-8 text-center bg-[#12131a] border border-[#1f2233] rounded-2xl text-gray-400">No pending trader link requests found.</div>
        ) : (
          <div className="overflow-x-auto bg-[#12131a] border border-[#1f2233] rounded-2xl">
            <table className="min-w-full divide-y divide-[#1f2233]">
              <thead className="bg-[#181a26] text-xs uppercase text-gray-400"><tr>
                <th className="px-5 py-3 text-left">Investor ID</th><th className="px-5 py-3 text-left">Trader</th><th className="px-5 py-3 text-left">Allocation</th><th className="px-5 py-3 text-left">Status</th><th className="px-5 py-3 text-right">Actions</th>
              </tr></thead>
              <tbody className="divide-y divide-[#1f2233]">
                {requests.map((request) => <tr key={request.id}>
                  <td className="px-5 py-4 text-sm text-gray-300">{request.investorId}</td>
                  <td className="px-5 py-4 text-sm text-gray-300">{request.traderIdentifier || request.masterTraderId || '—'}</td>
                  <td className="px-5 py-4 text-sm text-emerald-400">{money(request.allocatedAmount)}</td>
                  <td className="px-5 py-4 text-sm">{readableStatus(request.status)}</td>
                  <td className="px-5 py-4 text-right space-x-2">
                    <button type="button" onClick={() => handleReviewAction(request.id, 'APPROVE')} className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 rounded-lg text-xs">Approve</button>
                    <button type="button" onClick={() => handleReviewAction(request.id, 'REJECT')} className="px-3 py-2 bg-red-600 hover:bg-red-700 rounded-lg text-xs">Reject</button>
                  </td>
                </tr>)}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Master Traders ({traders.length})</h2>
        <div className="overflow-x-auto bg-[#12131a] border border-[#1f2233] rounded-2xl">
          <table className="min-w-full divide-y divide-[#1f2233]">
            <thead className="bg-[#181a26] text-xs uppercase text-gray-400"><tr>
              <th className="px-5 py-3 text-left">Username / Name</th><th className="px-5 py-3 text-left">Full Name</th><th className="px-5 py-3 text-left">Email</th><th className="px-5 py-3 text-left">Status</th>
            </tr></thead>
            <tbody className="divide-y divide-[#1f2233]">
              {traders.map((trader) => <tr key={trader.id}>
                <td className="px-5 py-4 text-sm">{trader.name ? `@${trader.name}` : trader.id}</td>
                <td className="px-5 py-4 text-sm text-gray-300">{[trader.firstName, trader.lastName].filter(Boolean).join(' ') || '—'}</td>
                <td className="px-5 py-4 text-sm text-gray-300">{trader.email}</td>
                <td className="px-5 py-4 text-sm">{trader.status || 'ACTIVE'}</td>
              </tr>)}
            </tbody>
          </table>
        </div>
      </section>

      {showTraderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#26293d] bg-[#12131a] p-6">
            <h3 className="text-xl font-bold mb-4">Create New Master Trader</h3>
            {createError && <p className="text-sm text-red-400 mb-3">{createError}</p>}
            {createSuccess && <p className="text-sm text-emerald-400 mb-3">{createSuccess}</p>}
            <form onSubmit={handleCreateTrader} className="space-y-3">
              <input required value={traderName} onChange={(e) => setTraderName(e.target.value)} placeholder="Username / display name" className="w-full rounded-xl bg-[#181a26] border border-[#26293d] p-3" />
              <div className="grid grid-cols-2 gap-3">
                <input required value={traderFirstName} onChange={(e) => setTraderFirstName(e.target.value)} placeholder="First name" className="w-full rounded-xl bg-[#181a26] border border-[#26293d] p-3" />
                <input required value={traderLastName} onChange={(e) => setTraderLastName(e.target.value)} placeholder="Last name" className="w-full rounded-xl bg-[#181a26] border border-[#26293d] p-3" />
              </div>
              <input required type="email" value={traderEmail} onChange={(e) => setTraderEmail(e.target.value)} placeholder="Email address" className="w-full rounded-xl bg-[#181a26] border border-[#26293d] p-3" />
              <input required minLength={8} type="password" value={traderPassword} onChange={(e) => setTraderPassword(e.target.value)} placeholder="Password (minimum 8 characters)" className="w-full rounded-xl bg-[#181a26] border border-[#26293d] p-3" />
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowTraderModal(false)} className="px-4 py-2 rounded-xl bg-zinc-800">Cancel</button>
                <button disabled={creating} className="px-4 py-2 rounded-xl bg-purple-600 disabled:opacity-50">{creating ? 'Creating...' : 'Create Trader'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editRelation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form onSubmit={saveRelation} className="w-full max-w-lg rounded-2xl border border-[#26293d] bg-[#12131a] p-6 space-y-4">
            <h3 className="text-xl font-bold">Edit Trader Allocation</h3>
            <p className="text-sm text-gray-400">{editRelation.traderName} · @{editRelation.username}</p>
            <label className="block text-sm text-gray-300">Allocation amount
              <input required type="number" min="0.01" step="0.01" value={editAllocation} onChange={(e) => setEditAllocation(e.target.value)} className="mt-2 w-full rounded-xl bg-[#181a26] border border-[#26293d] p-3 text-white" />
            </label>
            <label className="block text-sm text-gray-300">Stop loss percentage
              <input required type="number" min="0" max="100" step="0.01" value={editStopLoss} onChange={(e) => setEditStopLoss(e.target.value)} className="mt-2 w-full rounded-xl bg-[#181a26] border border-[#26293d] p-3 text-white" />
            </label>
            <label className="block text-sm text-gray-300">Request status
              <select value={editStatus} onChange={(e) => setEditStatus(e.target.value as CopyStatus)} className="mt-2 w-full rounded-xl bg-[#181a26] border border-[#26293d] p-3 text-white">
                {STATUS_OPTIONS.map((status) => <option key={status} value={status}>{readableStatus(status)}</option>)}
              </select>
            </label>
            <p className="text-xs text-gray-500">Changing the allocation does not debit or credit either wallet.</p>
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setEditRelation(null)} className="px-4 py-2 rounded-xl bg-zinc-800">Cancel</button>
              <button disabled={savingRelation} className="px-4 py-2 rounded-xl bg-purple-600 disabled:opacity-50">{savingRelation ? 'Saving...' : 'Save Changes'}</button>
            </div>
          </form>
        </div>
      )}

      {walletAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form onSubmit={saveWalletAction} className="w-full max-w-lg rounded-2xl border border-[#26293d] bg-[#12131a] p-6 space-y-4">
            <h3 className="text-xl font-bold">{walletAction === 'FUNDING' ? 'Fund Copy Trading Wallet' : 'Record Verified Profit'}</h3>
            <p className="text-sm text-gray-400">{overview?.customer.name} · {overview?.customer.email}</p>
            <label className="block text-sm text-gray-300">Amount ({overview?.currency || 'USD'})
              <input required type="number" min="0.01" step="0.01" value={walletAmount} onChange={(e) => setWalletAmount(e.target.value)} className="mt-2 w-full rounded-xl bg-[#181a26] border border-[#26293d] p-3 text-white" />
            </label>
            <label className="block text-sm text-gray-300">Reason / reference
              <textarea required minLength={5} maxLength={500} value={walletReason} onChange={(e) => setWalletReason(e.target.value)} className="mt-2 w-full rounded-xl bg-[#181a26] border border-[#26293d] p-3 text-white" rows={3} />
            </label>
            <p className="text-xs text-gray-500">This records a positive credit and a matching wallet transaction. Profit entries should only represent verified results; do not use them to display fabricated earnings.</p>
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setWalletAction(null)} className="px-4 py-2 rounded-xl bg-zinc-800">Cancel</button>
              <button disabled={savingWallet} className="px-4 py-2 rounded-xl bg-purple-600 disabled:opacity-50">{savingWallet ? 'Processing...' : 'Confirm'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
