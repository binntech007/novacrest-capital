
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { z } from "zod";

// Predefined trader profiles displayed in the frontend.
// These are identifiers, not registered database users.
const PREDEFINED_TRADER_IDS = new Set([
  "trader-01",
  "trader-02",
  "trader-03",
  "trader-04",
  "trader-05",
  "trader-06",
  "trader-07",
  "trader-08",
  "trader-09",
  "trader-10",
  "trader-11",
  "trader-12",
  "trader-13",
  "trader-14",
  "trader-15",
]);

const followTraderSchema = z.object({
  traderIdentifier: z.string().trim().min(1, "Please select a trader."),
  allocatedAmount: z.coerce
    .number()
    .finite()
    .positive("Allocation must be greater than zero.")
    .max(100000000, "Allocation amount is too large."),
  stopLossPercentage: z.coerce
    .number()
    .finite()
    .min(0, "Stop loss cannot be below 0%.")
    .max(100, "Stop loss cannot exceed 100%.")
    .default(20),
});

export async function POST(req: Request) {
  try {
    // 1. Authenticate customer.
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: "Please sign in to continue." },
        { status: 401 }
      );
    }

    if (session.user.role !== "CUSTOMER") {
      return NextResponse.json(
        {
          success: false,
          error: "Only customer accounts can submit copy trading requests.",
        },
        { status: 403 }
      );
    }

    if (session.user.status !== "ACTIVE") {
      return NextResponse.json(
        { success: false, error: "Your account is not active." },
        { status: 403 }
      );
    }

    // 2. Read and validate request body.
    let body: unknown;

    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid request body." },
        { status: 400 }
      );
    }

    const parsed = followTraderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            parsed.error.issues[0]?.message ||
            "Invalid copy trading request.",
        },
        { status: 400 }
      );
    }

    const {
      traderIdentifier,
      allocatedAmount,
      stopLossPercentage,
    } = parsed.data;

    // 3. Validate selected predefined trader.
    if (!PREDEFINED_TRADER_IDS.has(traderIdentifier)) {
      console.error(
        "Invalid predefined trader identifier:",
        traderIdentifier
      );

      return NextResponse.json(
        {
          success: false,
          error:
            "The selected trader profile could not be found. Please go back and select a trader again.",
        },
        { status: 400 }
      );
    }

    const investorId = session.user.id;

    // Convert amount to a two-decimal Prisma Decimal.
    const amount = new Prisma.Decimal(allocatedAmount.toFixed(2));

    if (amount.lessThanOrEqualTo(0)) {
      return NextResponse.json(
        { success: false, error: "Invalid allocation amount." },
        { status: 400 }
      );
    }

    // 4. Perform all wallet and request operations atomically.
    const result = await prisma.$transaction(
      async (tx) => {
        const investor = await tx.user.findUnique({
          where: { id: investorId },
          include: {
            wallet: true,
          },
        });

        if (!investor || investor.role !== "CUSTOMER") {
          throw new Error("INVESTOR_NOT_FOUND");
        }

        if (investor.status !== "ACTIVE") {
          throw new Error("ACCOUNT_NOT_ACTIVE");
        }

        if (!investor.wallet) {
          throw new Error("MAIN_WALLET_NOT_FOUND");
        }

        const mainWallet = investor.wallet;

        const currentBalance = new Prisma.Decimal(
          mainWallet.balance.toString()
        );

        // Check available main wallet balance.
        if (currentBalance.lessThan(amount)) {
          throw new Error(
            `INSUFFICIENT_BALANCE:${currentBalance.toFixed(2)}`
          );
        }

        // Create Copy Trading wallet if it does not exist.
        const copyWallet = await tx.copyTradingWallet.upsert({
          where: {
            userId: investorId,
          },
          update: {},
          create: {
            userId: investorId,
            balance: new Prisma.Decimal(0),
            currency: mainWallet.currency || "USD",
          },
        });

        // Atomically debit the main wallet.
        const debit = await tx.wallet.updateMany({
          where: {
            id: mainWallet.id,
            balance: {
              gte: amount,
            },
          },
          data: {
            balance: {
              decrement: amount,
            },
          },
        });

        if (debit.count !== 1) {
          throw new Error("BALANCE_CHANGED");
        }

        // Credit the Copy Trading wallet.
        await tx.copyTradingWallet.update({
          where: {
            id: copyWallet.id,
          },
          data: {
            balance: {
              increment: amount,
            },
          },
        });

        // Create pending copy trading request.
        const copyRelation = await tx.copyRelation.create({
          data: {
            investorId,
            masterTraderId: null,
            traderIdentifier,
            allocatedAmount: amount,
            stopLossPercentage: new Prisma.Decimal(
              stopLossPercentage.toFixed(2)
            ),
            status: "PENDING_APPROVAL",
          },
        });

        // Record main wallet withdrawal.
        await tx.walletTransaction.create({
          data: {
            walletId: mainWallet.id,
            amount,
            type: "WITHDRAWAL",
            description:
              `Allocation transferred to Copy Trading for ${traderIdentifier}. ` +
              "Request pending admin approval.",
          },
        });

        // Record Copy Trading wallet funding.
        await tx.copyTradingWalletTransaction.create({
          data: {
            walletId: copyWallet.id,
            copyRelationId: copyRelation.id,
            amount,
            type: "FUNDING",
            description:
              `Copy Trading allocation for ${traderIdentifier}. ` +
              "Pending admin approval.",
          },
        });

        return {
          copyRelation,
          copyWalletId: copyWallet.id,
          newCopyWalletBalance: copyWallet.balance
            .plus(amount)
            .toString(),
          newMainWalletBalance: currentBalance
            .minus(amount)
            .toString(),
        };
      },
      {
        maxWait: 10000,
        timeout: 20000,
      }
    );

    // 5. Return successful response.
    return NextResponse.json(
      {
        success: true,
        message:
          "Your copy trading request has been submitted successfully and is pending admin approval.",
        data: {
          id: result.copyRelation.id,
          traderIdentifier: result.copyRelation.traderIdentifier,
          allocatedAmount:
            result.copyRelation.allocatedAmount.toString(),
          stopLossPercentage:
            result.copyRelation.stopLossPercentage.toString(),
          status: result.copyRelation.status,
          createdAt: result.copyRelation.linkedAt.toISOString(),
          copyTradingWalletBalance:
            result.newCopyWalletBalance,
          mainWalletBalance:
            result.newMainWalletBalance,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error(
      "========== COPY TRADING SUBMISSION ERROR =========="
    );
    console.error(error);
    console.error(
      "==================================================="
    );

    if (error instanceof Error) {
      // Customer and wallet errors.
      if (error.message === "INVESTOR_NOT_FOUND") {
        return NextResponse.json(
          { success: false, error: "Customer account not found." },
          { status: 404 }
        );
      }

      if (error.message === "MAIN_WALLET_NOT_FOUND") {
        return NextResponse.json(
          {
            success: false,
            error: "Your main wallet could not be found.",
          },
          { status: 404 }
        );
      }

      if (error.message === "ACCOUNT_NOT_ACTIVE") {
        return NextResponse.json(
          {
            success: false,
            error: "Your account is not active.",
          },
          { status: 403 }
        );
      }

      if (error.message.startsWith("INSUFFICIENT_BALANCE:")) {
        const available = error.message.split(":")[1];

        return NextResponse.json(
          {
            success: false,
            error: `Insufficient wallet balance. Available: $${available}`,
          },
          { status: 400 }
        );
      }

      if (error.message === "BALANCE_CHANGED") {
        return NextResponse.json(
          {
            success: false,
            error:
              "Your wallet balance has changed. Please refresh the page and try again.",
          },
          { status: 409 }
        );
      }
    }

    // Report Prisma-specific errors for diagnosis.
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      console.error("PRISMA ERROR CODE:", error.code);
      console.error("PRISMA ERROR META:", error.meta);

      return NextResponse.json(
        {
          success: false,
          error: "A database operation failed.",
          code: error.code,
          details:
            process.env.NODE_ENV === "development"
              ? error.message
              : undefined,
        },
        { status: 500 }
      );
    }

    if (error instanceof Prisma.PrismaClientValidationError) {
      console.error("PRISMA VALIDATION ERROR:", error.message);

      return NextResponse.json(
        {
          success: false,
          error: "The database rejected the submitted data.",
          details:
            process.env.NODE_ENV === "development"
              ? error.message
              : undefined,
        },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: "Unable to submit your copy trading request.",
        details:
          process.env.NODE_ENV === "development" &&
          error instanceof Error
            ? error.message
            : undefined,
      },
      { status: 500 }
    );
  }
}
