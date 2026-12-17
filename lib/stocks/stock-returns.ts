import {Prisma} from "@prisma/client";
import {NotFoundError, UnprocessableError} from "@/lib/api/errors";
import {changeStockQuantity} from "@/lib/stocks/stock-movements";

type DbClient = Prisma.TransactionClient;

/** Quantité d'un produit : sortie pour une commande, ou rendue par son retour. */
export interface StockLine {
    productId: string;
    quantity: number;
}

/**
 * Raison de refuser un retour, ou null s'il est couvert : chaque produit rendu doit être sorti pour cette commande, et
 * pas en plus grande quantité. Le stock ne peut donc pas gonfler par un retour qui ne compense aucune sortie.
 */
export function returnableLines(exited: StockLine[], lines: StockLine[]): string | null {
    if (exited.length === 0) {
        return "Aucune sortie de stock enregistrée pour cette commande : rien à rendre.";
    }

    const exitedQuantities = new Map<string, number>();
    for (const {productId, quantity} of exited) {
        exitedQuantities.set(productId, (exitedQuantities.get(productId) ?? 0) + quantity);
    }

    for (const {productId, quantity} of lines) {
        const exitedQuantity = exitedQuantities.get(productId) ?? 0;
        if (quantity > exitedQuantity) {
            return `Le produit ${productId} n'est sorti qu'en ${exitedQuantity} exemplaire(s) pour cette commande, ${quantity} rendu(s).`;
        }
    }

    return null;
}

/**
 * Remet en stock les produits d'une commande remboursée, dans la transaction de la route : le document StockReturns
 * (référence unique) empêche un second retour, chaque quantité passe par changeStockQuantity (comparaison-échange et
 * mouvement d'entrée rattaché à la commande).
 * @returns le nombre de mouvements écrits
 * @throws UnprocessableError (422, NOTHING_TO_RETURN) si le retour ne compense pas une sortie de la commande. Un 409
 *   reste un conflit d'écriture passager, que la boutique réessaie.
 */
export async function recordStockReturn(tx: DbClient, orderReference: string, lines: StockLine[]): Promise<number> {
    // Les sorties de la commande, écrites par POST /api/v1/stock-exits : des mouvements de sortie (type false)
    const exitMovements = await tx.transactions.findMany({where: {orderReference, type: false}});
    const refusal = returnableLines(
        exitMovements.map((movement) => ({productId: movement.productId, quantity: movement.oldQtt - movement.newQtt})),
        lines,
    );
    if (refusal) {
        throw new UnprocessableError(refusal, "NOTHING_TO_RETURN");
    }

    await tx.stockReturns.create({data: {orderReference}});

    const author = {userId: null, userFullName: `Boutique, retour de la commande ${orderReference}`};
    for (const {productId, quantity} of lines) {
        const stock = await tx.stocks.findUnique({where: {productId}});
        if (!stock) throw new NotFoundError(`Stock du produit ${productId}`);

        await changeStockQuantity(tx, stock, stock.quantity + quantity, author, orderReference);
    }

    return lines.length;
}
