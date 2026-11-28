import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== 'ADMIN') {
      return NextResponse.json({ success: false, error: 'Unauthorized.' }, { status: 403 });
    }

    const body = await request.json();
    const userId = String(body.userId ?? '').trim();
    const amountText = String(body.amount ?? '').trim();
    const type = String(body.type ?? '');
    const reason = String(body.reason ?? '').trim();

    if (!userId) {
      return NextResponse.json({ success: false, error: 'Customer is required.' }, { status: 400 });
    }
    if (!/^\d{1,14}(\.\d{1,2})?$/.test(amountText)) {
      return NextResponse.json({ success: false, error: 'Enter a valid positive amount with up to 2 decimal places.' }, { status: 400 });
    }
    const amount = new Prisma.Decimal(amountText);
    if (amount.lte(0)) {
      return NextResponse.json({ success: false, error: 'Amount must be greater than zero.' }, { status: 400 });
    }
    if (type !== 'FUNDING' && type !== 'PROFIT') {
      return NextResponse.json({ success: false, error: 'Transaction type must be FUNDING or PROFIT.' }, { status: 400 });
    }
    if (reason.length < 5 || reason.length > 500) {
      return NextResponse.json({ success: false, error: 'Provide a reason between 5 and 500 characters.' }, { status: 400 });
    }

    const customer = await prisma.user.findFirst({
      where: { id: userId, role: 'CUSTOMER' },
      select: { id: true },
    });
    if (!customer) {
      return NextResponse.json({ success: false, error: 'Customer not found.' }, { status: 404 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const wallet = await tx.copyTradingWallet.upsert({
        where: { userId },
        create: { userId, balance: amount },
        update: { balance: { increment: amount } },
        select: { id: true, balance: true, currency: true },
      });

      const transaction = await tx.copyTradingWalletTransaction.create({
        data: {
          walletId: wallet.id,
          amount,
          type,
          description: reason,
        },
        select: {
          id: true,
          amount: true,
          type: true,
          description: true,
          reference: true,
          createdAt: true,
        },
      });

      return { wallet, transaction };
    });

    return NextResponse.json({
      success: true,
      message: type === 'FUNDING' ? 'Copy Trading wallet funded successfully.' : 'Profit transaction recorded.',
      data: {
        balance: result.wallet.balance.toString(),
        currency: result.wallet.currency,
        transaction: {
          ...result.transaction,
          amount: result.transaction.amount.toString(),
          createdAt: result.transaction.createdAt.toISOString(),
        },
      },
    });
  } catch (error) {
    console.error('POST /api/admin/copy-trading/wallet-adjustment:', error);
    return NextResponse.json({ success: false, error: 'Failed to update Copy Trading wallet.' }, { status: 500 });
  }
}
