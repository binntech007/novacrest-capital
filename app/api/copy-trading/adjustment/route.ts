import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
  try {
    const session = await auth();

    if (!session?.user || session.user.role !== 'ADMIN') {
      return NextResponse.json(
        { success: false, error: 'Unauthorized.' },
        { status: 401 }
      );
    }

    const body = await req.json();

    const userId = String(body.userId ?? '').trim();
    const amountInput = String(body.amount ?? '').trim();
    const type = body.type;
    const reason = String(body.reason ?? '').trim();

    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'Customer is required.' },
        { status: 400 }
      );
    }

    if (type !== 'FUNDING' && type !== 'PROFIT') {
      return NextResponse.json(
        { success: false, error: 'Invalid transaction type.' },
        { status: 400 }
      );
    }

    if (!/^\d+(\.\d{1,2})?$/.test(amountInput)) {
      return NextResponse.json(
        { success: false, error: 'Enter a valid amount with up to two decimal places.' },
        { status: 400 }
      );
    }

    const amount = new Prisma.Decimal(amountInput);

    if (amount.lte(0)) {
      return NextResponse.json(
        { success: false, error: 'Amount must be greater than zero.' },
        { status: 400 }
      );
    }

    if (!reason || reason.length < 5 || reason.length > 500) {
      return NextResponse.json(
        { success: false, error: 'Provide a reason between 5 and 500 characters.' },
        { status: 400 }
      );
    }

    const customer = await prisma.user.findFirst({
      where: {
        id: userId,
        role: 'CUSTOMER',
      },
      select: {
        id: true,
      },
    });

    if (!customer) {
      return NextResponse.json(
        { success: false, error: 'Customer account not found.' },
        { status: 404 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const wallet = await tx.copyTradingWallet.upsert({
        where: {
          userId,
        },
        create: {
          userId,
          balance: amount,
          currency: 'USD',
        },
        update: {
          balance: {
            increment: amount,
          },
        },
        select: {
          id: true,
          balance: true,
          currency: true,
        },
      });

      // For a newly created wallet, the balance already includes this credit.
      // For an existing wallet, upsert has incremented it atomically.
      const transaction = await tx.copyTradingWalletTransaction.create({
        data: {
          walletId: wallet.id,
          adminId: session.user.id,
          amount,
          type: type === 'FUNDING' ? 'FUNDING' : 'PROFIT',
          description: reason,
        },
      });

      return {
        wallet,
        transaction,
      };
    });

    return NextResponse.json({
      success: true,
      message:
        type === 'FUNDING'
          ? 'Copy Trading wallet funded successfully.'
          : 'Profit credit recorded successfully.',
      data: {
        balance: result.wallet.balance.toString(),
        currency: result.wallet.currency,
        transaction: {
          id: result.transaction.id,
          amount: result.transaction.amount.toString(),
          type: result.transaction.type,
          description: result.transaction.description,
          createdAt: result.transaction.createdAt.toISOString(),
        },
      },
    });
  } catch (error) {
    console.error('POST admin copy trading adjustment:', error);

    return NextResponse.json(
      { success: false, error: 'Failed to update Copy Trading wallet.' },
      { status: 500 }
    );
  }
}