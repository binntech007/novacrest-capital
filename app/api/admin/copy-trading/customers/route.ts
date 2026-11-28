import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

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

export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== 'ADMIN') {
      return NextResponse.json({ success: false, error: 'Unauthorized.' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      const users = await prisma.user.findMany({
        where: { role: 'CUSTOMER' },
        orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
        select: {
          id: true,
          name: true,
          firstName: true,
          lastName: true,
          email: true,
          copyTradingWallet: { select: { balance: true, currency: true } },
        },
      });

      const data = users.map((user) => ({
        id: user.id,
        name: [user.firstName, user.lastName].filter(Boolean).join(' ') || user.name || user.email,
        email: user.email,
        walletBalance: user.copyTradingWallet?.balance.toString() || '0.00',
        currency: user.copyTradingWallet?.currency || 'USD',
      }));

      return NextResponse.json({ success: true, data });
    }

    const user = await prisma.user.findFirst({
      where: { id: userId, role: 'CUSTOMER' },
      select: {
        id: true,
        name: true,
        firstName: true,
        lastName: true,
        email: true,
        copyTradingWallet: { select: { balance: true, currency: true } },
        investorRelations: {
          orderBy: { linkedAt: 'desc' },
          select: {
            id: true,
            traderIdentifier: true,
            allocatedAmount: true,
            stopLossPercentage: true,
            status: true,
            linkedAt: true,
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ success: false, error: 'Customer not found.' }, { status: 404 });
    }

    const relations = user.investorRelations.map((relation) => {
      const trader = relation.traderIdentifier ? TRADERS[relation.traderIdentifier] : undefined;
      return {
        id: relation.id,
        traderIdentifier: relation.traderIdentifier,
        traderName: trader?.name || 'Unknown Trader',
        username: trader?.username || relation.traderIdentifier || 'N/A',
        strategy: trader?.strategy || 'N/A',
        allocatedAmount: relation.allocatedAmount.toString(),
        stopLossPercentage: relation.stopLossPercentage.toString(),
        status: relation.status,
        linkedAt: relation.linkedAt.toISOString(),
      };
    });

    const totalAllocated = relations.reduce((total, relation) => total + Number(relation.allocatedAmount), 0);
    const activeCount = relations.filter((relation) => relation.status === 'ACTIVE').length;
    const pendingCount = relations.filter((relation) => relation.status === 'PENDING_APPROVAL').length;

    return NextResponse.json({
      success: true,
      data: {
        customer: {
          id: user.id,
          name: [user.firstName, user.lastName].filter(Boolean).join(' ') || user.name || user.email,
          email: user.email,
        },
        walletBalance: user.copyTradingWallet?.balance.toString() || '0.00',
        currency: user.copyTradingWallet?.currency || 'USD',
        totalAllocated: totalAllocated.toFixed(2),
        requestCount: relations.length,
        activeCount,
        pendingCount,
        relations,
      },
    });
  } catch (error) {
    console.error('GET /api/admin/copy-trading/customers:', error);
    return NextResponse.json({ success: false, error: 'Failed to load customer Copy Trading data.' }, { status: 500 });
  }
}
