import {NextRequest, NextResponse} from "next/server";
import {clientIp, rateLimiter} from "@/lib/rate-limit";
import {db} from "@/lib/db";
import {requireStaff} from "@/lib/auth/require-role";
import {handleApiError} from "@/lib/api/handle-api-error";
import {buildDashboardStats} from "@/lib/stats/stock-stats";

// 31 jours couvrent les 30 jours civils affichés, à toute heure : le premier commence à minuit, heure de Paris
const MOVEMENTS_WINDOW_MS = 31 * 24 * 60 * 60 * 1000;

// Tableau de bord du back-office : valeur du stock, produits à réapprovisionner, stock par catégorie et mouvements
// des 30 derniers jours, en agrégats seulement
export async function GET(req: NextRequest) {
    const { response } = await requireStaff();
    if (response) return response;

    try {
        const { success, remaining, reset } = await rateLimiter.limit(clientIp(req));

        if (!success) {
            return NextResponse.json({ error: "Trop de demandes" }, { status: 429 });
        }

        const now = new Date();
        const [stocks, activeProducts, movements] = await Promise.all([
            db.stocks.findMany({
                select: {
                    quantity: true,
                    minQuantity: true,
                    product: {
                        select: { slug: true, name: true, price: true, active: true, category: { select: { name: true } } },
                    },
                },
            }),
            db.products.count({ where: { active: true } }),
            db.transactions.findMany({
                where: { createdAt: { gte: new Date(now.getTime() - MOVEMENTS_WINDOW_MS) } },
                select: { type: true, oldQtt: true, newQtt: true, createdAt: true },
            }),
        ]);

        const res = NextResponse.json({ data: buildDashboardStats({ stocks, activeProducts, movements, now }) }, { status: 200 });
        res.headers.set('X-RateLimit-Remaining', remaining.toString());
        res.headers.set('X-RateLimit-Reset', reset.toString());

        return res;
    } catch (error) {
        return handleApiError("STATS STOCK", error);
    }
}
