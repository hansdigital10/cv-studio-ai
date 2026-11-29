import { Prisma } from "@prisma/client";

export async function generateNextCustomerCode(
  tx: Prisma.TransactionClient
): Promise<string> {
  const latest = await tx.customer.findFirst({
    where: { customerCode: { startsWith: "CUS-" } },
    orderBy: { customerCode: "desc" },
    select: { customerCode: true },
  });

  let nextNum = 1;
  if (latest?.customerCode) {
    const match = latest.customerCode.match(/CUS-(\d+)/);
    if (match) {
      nextNum = parseInt(match[1], 10) + 1;
    }
  }
  return `CUS-${String(nextNum).padStart(4, "0")}`;
}
