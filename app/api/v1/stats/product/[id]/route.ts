import {NextRequest, NextResponse} from "next/server";
import {db} from "@/lib/db";
import {requireStaff} from "@/lib/auth/require-role";
import {handleApiError} from "@/lib/api/handle-api-error";
import {NotFoundError} from "@/lib/api/errors";
import {objectIdSchema} from "@/lib/validators/common";
import {productStockHistory} from "@/lib/stats/stock-stats";

// Historique du stock d'un produit pour sa fiche du back-office : un niveau par jour, sans l'auteur ni la commande des
// mouvements, dont le journal reste réservé à l'administrateur. Lecture légère et appelée à chaque ouverture d'une
// fiche : comme GET /stocks/[id], elle échappe au compteur de débit partagé, qu'une navigation rapide épuiserait
export async function GET(_req: NextRequest, ctx: RouteContext<'/api/v1/stats/product/[id]'>) {
    const { response } = await requireStaff();
    if (response) return response;

    try {
        const id = objectIdSchema.parse((await ctx.params).id);

        const product = await db.products.findUnique({
            where: { id },
            select: {
                stock: { select: { quantity: true, minQuantity: true } },
                Transactions: { select: { type: true, oldQtt: true, newQtt: true, createdAt: true } },
            },
        });

        if (!product) throw new NotFoundError("Produit");

        return NextResponse.json({ data: productStockHistory(product.stock, product.Transactions, new Date()) }, { status: 200 });
    } catch (error) {
        return handleApiError("STATS PRODUCT", error);
    }
}
