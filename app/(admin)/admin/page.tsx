import type {Metadata} from "next";
import {auth, currentUser} from "@clerk/nextjs/server";
import {Card, CardDescription, CardHeader, CardTitle} from "@/components/ui/card";
import {BarChartCard} from "@/components/admin/bar-chart-card";
import {StockAlerts} from "@/components/admin/dashboard/stock-alerts";
import {CategoryStockChart} from "@/components/admin/dashboard/category-stock-chart";
import {getStockStats} from "@/services/stock.service";
import {DashboardStats} from "@/lib/stats/stock-stats";
import {formatPrice} from "@/lib/utils";

export const metadata: Metadata = {
    title: "HardWareHouse - Administration - Dashboard",
    description: "Tableau de bord pour la gestion des produits et des catégories dans le panneau d'administration HardWareHouse",
    robots: {
        index: false,
        follow: false
    }
}

const movementsConfig = {
    entrees: { label: "Entrées", color: "var(--chart-2)" },
    sorties: { label: "Sorties", color: "var(--chart-1)" },
} as const

function StockDashboard({ stats }: { stats: DashboardStats }) {
    const indicators = [
        { label: "Valeur du stock", value: formatPrice(stats.stockValue), hint: "Au prix de vente, tous produits confondus" },
        { label: "Produits actifs", value: stats.activeProducts.toLocaleString("fr-FR"), hint: "Visibles dans la boutique" },
        { label: "En rupture", value: stats.outOfStock.toLocaleString("fr-FR"), hint: "Produits actifs sans stock" },
        { label: "Sous le seuil", value: stats.belowThreshold.toLocaleString("fr-FR"), hint: "Stock au seuil d'alerte ou en dessous" },
    ]

    return (
        <>
            <section aria-label="Indicateurs du stock" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {indicators.map((indicator) => (
                    <Card key={indicator.label}>
                        <CardHeader>
                            <CardDescription>{indicator.label}</CardDescription>
                            <CardTitle className="text-2xl tabular-nums">{indicator.value}</CardTitle>
                            <p className="text-xs text-muted-foreground">{indicator.hint}</p>
                        </CardHeader>
                    </Card>
                ))}
            </section>

            <section className="grid gap-4 xl:grid-cols-2">
                <StockAlerts alerts={stats.alerts} />
                <CategoryStockChart data={stats.stockByCategory} />
            </section>

            <BarChartCard
                title="Mouvements de stock"
                description="Unités entrées et sorties sur les 30 derniers jours"
                data={stats.movements}
                config={movementsConfig}
                defaultKey="sorties"
            />
        </>
    )
}

export default async function DashboardPage() {
    const { isAuthenticated } = await auth()

    if (!isAuthenticated) {
        return <div>Connectez-vous pour afficher cette page.</div>
    }

    // Une panne des statistiques (ou le compteur de débit atteint) ne doit pas fermer l'accès au back-office
    const [user, stats] = await Promise.all([
        currentUser(),
        getStockStats().catch((error: unknown) => {
            console.error("[DASHBOARD]", error instanceof Error ? error.message : error)
            return null
        }),
    ])

    return (
        <div className="py-5 space-y-6">
            <div className="flex flex-col">
                <h1>Tableau de bord d&#39;administration</h1>
                <p>Vous êtes actuellement connecté sur <span className="font-bold">{user?.fullName} ({user?.username})</span></p>
            </div>

            {stats ? <StockDashboard stats={stats} /> : (
                <Card>
                    <CardHeader>
                        <CardTitle>Statistiques indisponibles</CardTitle>
                        <CardDescription>Les statistiques du stock n&#39;ont pas pu être chargées. Réessayez dans une minute.</CardDescription>
                    </CardHeader>
                </Card>
            )}
        </div>
    )
}
