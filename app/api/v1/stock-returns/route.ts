import {NextRequest, NextResponse} from "next/server";
import {Prisma} from "@prisma/client";
import {db} from "@/lib/db";
import {requireShop} from "@/lib/auth/require-shop";
import {handleApiError} from "@/lib/api/handle-api-error";
import {recordStockReturn} from "@/lib/stocks/stock-returns";
import {stockExitSchema} from "@/lib/validators/stockExitSchema";

/**
 * Retour en stock d'une commande remboursée, appelé par la boutique de serveur à serveur, symétrique de la sortie de
 * stock (POST /api/v1/stock-exits) et sur les mêmes données :
 * - il ne rend que ce qui est sorti pour cette commande (422 NOTHING_TO_RETURN sinon, la boutique alerte un
 *   administrateur, alors qu'un 409, conflit d'écriture passager, est réessayé) ;
 * - le stock et ses mouvements d'entrée sont écrits dans une seule transaction ;
 * - idempotent : une commande ne revient en stock qu'une fois (index unique sur sa référence).
 */
export async function POST(req: NextRequest) {
    const denied = requireShop(req);
    if (denied) return denied;

    let orderReference: string | undefined;

    try {
        const stockReturn = stockExitSchema.parse(await req.json());
        orderReference = stockReturn.orderReference;

        if (await db.stockReturns.findUnique({where: {orderReference}})) {
            return NextResponse.json({orderReference, alreadyRecorded: true}, {status: 200});
        }

        const reference = orderReference;
        const movements = await db.$transaction((tx) => recordStockReturn(tx, reference, stockReturn.lines));

        return NextResponse.json({orderReference, movements}, {status: 201});
    } catch (error) {
        // Deux appels simultanés pour la même commande : le second heurte l'index unique
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
            return NextResponse.json({orderReference, alreadyRecorded: true}, {status: 200});
        }

        return handleApiError("STOCK RETURN POST", error);
    }
}
