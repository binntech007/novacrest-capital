
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import Link from 'next/link';

const TRADERS: Record<string, { name: string; username: string; strategy: string }> = {
  'trader-01': { name: 'Alexander Brooks', username: 'alexbrooks', strategy: 'Forex & Gold' },
  'trader-02': { name: 'Daniel Carter', username: 'danielcarter', strategy: 'Crypto Trading' },
  'trader-03': { name: 'Marcus Bennett', username: 'marcusbennett', strategy: 'Swing Trading' },
  'trader-04': { name: 'Ryan Mitchell', username: 'ryanmitchell', strategy: 'Day Trading' },
  'trader-05': { name: 'Oliver James', username: 'oliverjames', strategy: 'Forex Trading' },
  'trader-06': { name: 'William Scott', username: 'williamscott', strategy: 'Crypto & Forex' },
  'trader-07': { name: 'Ethan Walker', username: 'ethanwalker', strategy: 'Gold Trading' },
  'trader-08': { name: 'Benjamin Harris', username: 'benjaminharris', strategy: 'Forex Scalping' },
  'trader-09': { name: 'Lucas Anderson', username: 'lucasanderson', strategy: 'Crypto Trading' },
  'trader-10': { name: 'Henry Thompson', username: 'henrythompson', strategy: 'Swing Trading' },
  'trader-11': { name: 'Samuel Wilson', username: 'samuelwilson', strategy: 'Forex Trading' },
  'trader-12': { name: 'Matthew Lewis', username: 'matthewlewis', strategy: 'Day Trading' },
  'trader-13': { name: 'David Robinson', username: 'davidrobinson', strategy: 'Crypto & Forex' },
  'trader-14': { name: 'Joseph Clark', username: 'josephclark', strategy: 'Gold & Forex' },
  'trader-15': { name: 'Christopher Hall', username: 'christopherhall', strategy: 'Multi-Asset Trading' },
};

function money(value: number | string, currency = 'USD') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value));
}

function statusStyle(status: string) {
  switch (status) {
    case 'ACTIVE':
      return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
    case 'PENDING_APPROVAL':
      return 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20';
    case 'PAUSED':
      return 'bg-orange-500/10 text-orange-400 border-orange-500/20';
    case 'REJECTED':
      return 'bg-red-500/10 text-red-400 border-red-500/20';
    case 'TERMINATED':
      return 'bg-gray-500/10 text-gray-400 border-gray-500/20';
    default:
      return 'bg-gray-500/10 text-gray-400 border-gray-500/20';
  }
}

function readableStatus(status: string) {
  return status.replaceAll('_', ' ');
}

export default async function CopyTradingOverviewPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect('/login');
  }

  if (session.user.role !== 'CUSTOMER') {
    redirect('/dashboard');
  }

  const userId = session.user.id;

  const [wallet, relations] = await Promise.all([
    prisma.copyTradingWallet.findUnique({
      where: { userId },
      select: {
        balance: true,
        currency: true,
      },
    }),

    prisma.copyRelation.findMany({
      where: { investorId: userId },
      orderBy: { linkedAt: 'desc' },
      select: {
        id: true,
        traderIdentifier: true,
        allocatedAmount: true,
        stopLossPercentage: true,
        status: true,
        linkedAt: true,
      },
    }),
  ]);

  const currency = wallet?.currency || 'USD';

  const totalAllocated = relations.reduce((total, relation) => {
    return total + Number(relation.allocatedAmount);
  }, 0);

  const activeCount = relations.filter(
    (relation) => relation.status === 'ACTIVE'
  ).length;

  const pendingCount = relations.filter(
    (relation) => relation.status === 'PENDING_APPROVAL'
  ).length;

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-8 mt-6 text-white">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold tracking-wide">
            COPY TRADING OVERVIEW
          </h1>
          <p className="text-gray-400 text-sm mt-2">
            View your copy trading wallet, allocations and linked trader requests.
          </p>
        </div>

        <Link
          href="/dashboard/copy-trading/link"
          className="inline-flex items-center justify-center px-5 py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold transition-colors"
        >
          + Link a Trader
        </Link>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        <div className="bg-[#12131a] border border-[#26293d] rounded-2xl p-6">
          <p className="text-sm text-gray-400">Copy Trading Wallet Balance</p>
          <h2 className="text-2xl font-bold mt-3">
            {money(wallet?.balance?.toString() || '0', currency)}
          </h2>
          <p className="text-xs text-gray-500 mt-2">
            Available balance in your copy trading wallet
          </p>
        </div>

        <div className="bg-[#12131a] border border-[#26293d] rounded-2xl p-6">
          <p className="text-sm text-gray-400">Total Allocated Amount</p>
          <h2 className="text-2xl font-bold mt-3">
            {money(totalAllocated, currency)}
          </h2>
          <p className="text-xs text-gray-500 mt-2">
            Total allocation across your recorded trader requests
          </p>
        </div>

        <div className="bg-[#12131a] border border-[#26293d] rounded-2xl p-6">
          <p className="text-sm text-gray-400">Linked Trader Requests</p>
          <h2 className="text-2xl font-bold mt-3">
            {relations.length}
          </h2>
          <div className="flex gap-4 text-xs mt-2">
            <span className="text-emerald-400">{activeCount} Active</span>
            <span className="text-yellow-400">{pendingCount} Pending</span>
          </div>
        </div>
      </div>

      {/* Linked traders */}
      <div className="bg-[#12131a] border border-[#26293d] rounded-2xl overflow-hidden">
        <div className="p-5 md:p-6 border-b border-[#26293d]">
          <h2 className="text-lg font-semibold">Linked Traders</h2>
          <p className="text-sm text-gray-400 mt-1">
            Your trader allocations and approval statuses.
          </p>
        </div>

        {relations.length === 0 ? (
          <div className="p-10 text-center">
            <div className="w-14 h-14 mx-auto rounded-full bg-purple-500/10 flex items-center justify-center text-purple-400 text-2xl">
              +
            </div>
            <h3 className="font-semibold mt-4">No linked traders yet</h3>
            <p className="text-sm text-gray-400 mt-2">
              You have not submitted a trader allocation request.
            </p>
            <Link
              href="/dashboard/copy-trading/link"
              className="inline-block mt-5 px-5 py-3 bg-purple-600 hover:bg-purple-700 rounded-xl text-sm font-semibold"
            >
              Select a Trader
            </Link>
          </div>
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
                </tr>
              </thead>

              <tbody className="divide-y divide-[#26293d]">
                {relations.map((relation) => {
                  const trader = relation.traderIdentifier
                    ? TRADERS[relation.traderIdentifier]
                    : undefined;

                  return (
                    <tr key={relation.id} className="hover:bg-white/[0.02]">
                      <td className="px-5 py-4">
                        <div className="font-semibold">
                          {trader?.name || 'Unknown Trader'}
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                          {trader ? `@${trader.username}` : relation.traderIdentifier || 'N/A'}
                        </div>
                      </td>

                      <td className="px-5 py-4 text-gray-300">
                        {trader?.strategy || 'N/A'}
                      </td>

                      <td className="px-5 py-4 font-medium">
                        {money(relation.allocatedAmount.toString(), currency)}
                      </td>

                      <td className="px-5 py-4 text-gray-300">
                        {Number(relation.stopLossPercentage).toFixed(2)}%
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex px-3 py-1 rounded-full border text-xs font-medium ${statusStyle(relation.status)}`}
                        >
                          {readableStatus(relation.status)}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-gray-400 whitespace-nowrap">
                        {new Date(relation.linkedAt).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="text-xs text-gray-500 mt-5">
        Copy trading requests shown here are subject to approval. Profile
        statistics are illustrative and do not represent verified performance
        or guarantee results.
      </p>
    </div>
  );
}
