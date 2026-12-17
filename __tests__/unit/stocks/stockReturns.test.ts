/**
 * @jest-environment node
 */
// Retour en stock d'une commande remboursée : la boutique ne rend que ce qui est sorti pour cette commande, et chaque
// quantité rendue laisse un mouvement d'entrée rattaché à la commande
import {describe, expect, test} from '@jest/globals';
import {Prisma} from "@prisma/client";
import {ConflictError} from "@/lib/api/errors";
import {recordStockReturn, returnableLines} from "@/lib/stocks/stock-returns";

type StockRow = { id: string; productId: string; quantity: number };
type ExitMovement = { productId: string; type: boolean; oldQtt: number; newQtt: number; orderReference: string | null };

const PRODUCT_A = "65f0c0ffee0000000000aa01";
const PRODUCT_B = "65f0c0ffee0000000000aa02";
const REFERENCE = "ORD20261216AB12CD34";

/** Client de transaction en mémoire, limité aux opérations de Prisma dont le module se sert. */
function fakeDatabase(stocks: StockRow[], exits: ExitMovement[]) {
    const rows = stocks.map((stock) => ({...stock}));
    const movements: Record<string, unknown>[] = [];
    const returns: string[] = [];

    const tx = {
        stocks: {
            findUnique: async ({where}: { where: { productId: string } }) => {
                const stock = rows.find((candidate) => candidate.productId === where.productId);
                return stock ? {...stock} : null;
            },
            updateMany: async ({where, data}: { where: { id: string; quantity: number }; data: { quantity: number } }) => {
                const stock = rows.find((candidate) => candidate.id === where.id && candidate.quantity === where.quantity);
                if (!stock) return {count: 0};

                stock.quantity = data.quantity;
                return {count: 1};
            },
        },
        transactions: {
            findMany: async ({where}: { where: { orderReference: string; type: boolean } }) =>
                exits.filter((movement) => movement.orderReference === where.orderReference && movement.type === where.type),
            create: async ({data}: { data: Record<string, unknown> }) => {
                movements.push(data);
                return {id: `movement-${movements.length}`, ...data};
            },
        },
        stockReturns: {
            create: async ({data}: { data: { orderReference: string } }) => {
                returns.push(data.orderReference);
                return {id: `return-${returns.length}`, ...data};
            },
        },
    };

    return {tx: tx as unknown as Prisma.TransactionClient, rows, movements, returns};
}

const exitOf = (productId: string, quantity: number): ExitMovement =>
    ({productId, type: false, oldQtt: 10, newQtt: 10 - quantity, orderReference: REFERENCE});

describe("returnableLines", () => {
    test("accepte des lignes couvertes par la sortie de la commande", () => {
        expect(returnableLines([{productId: PRODUCT_A, quantity: 2}], [{productId: PRODUCT_A, quantity: 2}])).toBeNull();
    });

    test("refuse un produit qui n'est pas sorti pour cette commande", () => {
        expect(returnableLines([{productId: PRODUCT_A, quantity: 2}], [{productId: PRODUCT_B, quantity: 1}])).toMatch(PRODUCT_B);
    });

    test("refuse une quantité supérieure à la sortie", () => {
        expect(returnableLines([{productId: PRODUCT_A, quantity: 2}], [{productId: PRODUCT_A, quantity: 3}])).toMatch(PRODUCT_A);
    });

    test("refuse un retour quand rien n'est sorti pour la commande", () => {
        expect(returnableLines([], [{productId: PRODUCT_A, quantity: 1}])).not.toBeNull();
    });
});

describe("recordStockReturn", () => {
    test("rend chaque quantité et trace un mouvement d'entrée rattaché à la commande", async () => {
        const {tx, rows, movements, returns} = fakeDatabase(
            [{id: "stock-a", productId: PRODUCT_A, quantity: 8}, {id: "stock-b", productId: PRODUCT_B, quantity: 9}],
            [exitOf(PRODUCT_A, 2), exitOf(PRODUCT_B, 1)],
        );

        const count = await recordStockReturn(tx, REFERENCE, [{productId: PRODUCT_A, quantity: 2}, {productId: PRODUCT_B, quantity: 1}]);

        expect(count).toBe(2);
        expect(rows.map((row) => row.quantity)).toEqual([10, 10]);
        expect(returns).toEqual([REFERENCE]);
        expect(movements[0]).toEqual({
            type: true,
            oldQtt: 8,
            newQtt: 10,
            userId: null,
            userFullName: `Boutique, retour de la commande ${REFERENCE}`,
            orderReference: REFERENCE,
            product: {connect: {id: PRODUCT_A}},
        });
    });

    test("refuse le retour d'une commande sans sortie enregistrée, sans rien écrire", async () => {
        const {tx, rows, movements, returns} = fakeDatabase([{id: "stock-a", productId: PRODUCT_A, quantity: 8}], []);

        await expect(recordStockReturn(tx, REFERENCE, [{productId: PRODUCT_A, quantity: 1}])).rejects.toThrow(ConflictError);
        expect(rows[0].quantity).toBe(8);
        expect(movements).toEqual([]);
        expect(returns).toEqual([]);
    });
});
