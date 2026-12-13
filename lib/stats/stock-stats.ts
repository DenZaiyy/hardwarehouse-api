// Statistiques du tableau de bord et de la fiche produit : des calculs purs sur le stock et ses mouvements, lus par les
// routes /api/v1/stats/*. Elles ne renvoient que des agrégats : le journal des mouvements reste réservé à l'administrateur

export type StockRow = {
    quantity: number;
    minQuantity: number;
    product: { slug: string; name: string; price: number; active: boolean; category: { name: string } };
};

export type MovementRow = { type: boolean; oldQtt: number; newQtt: number; createdAt: Date };

export type StockAlert = { slug: string; name: string; quantity: number; minQuantity: number };
export type CategoryStock = { category: string; quantity: number; value: number };
export type DailyMovements = { date: string; entrees: number; sorties: number };
export type StockLevel = { date: string; quantity: number };

export type DashboardStats = {
    stockValue: number;
    activeProducts: number;
    outOfStock: number;
    belowThreshold: number;
    alerts: StockAlert[];
    stockByCategory: CategoryStock[];
    movements: DailyMovements[];
};

export type ProductStockHistory = { quantity: number; minQuantity: number; history: StockLevel[] };

const TIME_ZONE = 'Europe/Paris';

const roundCents = (amount: number) => Math.round(amount * 100) / 100;

/** Jour civil (AAAA-MM-JJ) à Paris : un mouvement de 23 h 30 UTC appartient déjà au lendemain en France */
export function parisDay(date: Date, timeZone: string = TIME_ZONE): string {
    return new Intl.DateTimeFormat('fr-CA', {timeZone, year: 'numeric', month: '2-digit', day: '2-digit'}).format(date);
}

/** Valeur du stock au prix de vente, sur tous les produits : la marchandise est en réserve, que le produit soit actif ou non */
export function stockValue(stocks: StockRow[]): number {
    return roundCents(stocks.reduce((total, stock) => total + Math.max(0, stock.quantity) * stock.product.price, 0));
}

/** Produits actifs à réapprovisionner, en rupture ou au seuil d'alerte, les plus urgents d'abord */
export function stockAlerts(stocks: StockRow[]): StockAlert[] {
    return stocks
        .filter(stock => stock.product.active && stock.quantity <= stock.minQuantity)
        .map(stock => ({slug: stock.product.slug, name: stock.product.name, quantity: stock.quantity, minQuantity: stock.minQuantity}))
        .sort((a, b) => a.quantity - b.quantity || a.name.localeCompare(b.name, 'fr'));
}

/** Unités et valeur en stock par catégorie, sur les produits actifs, de la catégorie la plus fournie à la moins fournie */
export function stockByCategory(stocks: StockRow[]): CategoryStock[] {
    const categories = new Map<string, CategoryStock>();

    for (const stock of stocks) {
        if (!stock.product.active) continue;

        const name = stock.product.category.name;
        const category = categories.get(name) ?? {category: name, quantity: 0, value: 0};
        const quantity = Math.max(0, stock.quantity);
        category.quantity += quantity;
        category.value += quantity * stock.product.price;
        categories.set(name, category);
    }

    return [...categories.values()]
        .map(category => ({...category, value: roundCents(category.value)}))
        .sort((a, b) => b.quantity - a.quantity || a.category.localeCompare(b.category, 'fr'));
}

/** Les `days` derniers jours civils, du plus ancien à aujourd'hui */
function lastDays(now: Date, days: number, timeZone: string): string[] {
    const [year, month, day] = parisDay(now, timeZone).split('-').map(Number);

    return Array.from({length: days}, (_, index) =>
        new Date(Date.UTC(year, month - 1, day - (days - 1 - index))).toISOString().slice(0, 10)
    );
}

/** Unités entrées et sorties par jour, jours sans mouvement compris : l'axe du graphique reste continu */
export function dailyMovements(movements: MovementRow[], now: Date, days = 30, timeZone: string = TIME_ZONE): DailyMovements[] {
    const series = lastDays(now, days, timeZone).map(date => ({date, entrees: 0, sorties: 0}));
    const byDate = new Map(series.map(day => [day.date, day]));

    for (const movement of movements) {
        const day = byDate.get(parisDay(movement.createdAt, timeZone));
        if (!day) continue;

        const moved = Math.abs(movement.newQtt - movement.oldQtt);
        if (movement.type) {
            day.entrees += moved;
        } else {
            day.sorties += moved;
        }
    }

    return series;
}

/** Niveau de stock en fin de journée : la quantité laissée par le dernier mouvement de chaque jour */
export function stockHistory(movements: MovementRow[], timeZone: string = TIME_ZONE): StockLevel[] {
    const levels = new Map<string, number>();

    [...movements]
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
        .forEach(movement => levels.set(parisDay(movement.createdAt, timeZone), movement.newQtt));

    return [...levels].map(([date, quantity]) => ({date, quantity}));
}

/** Historique du stock d'un produit, prolongé jusqu'à aujourd'hui par la quantité actuelle quand il a déjà bougé */
export function productStockHistory(stock: { quantity: number; minQuantity: number } | null, movements: MovementRow[], now: Date): ProductStockHistory {
    const quantity = stock?.quantity ?? 0;
    const history = stockHistory(movements);
    const today = parisDay(now);

    if (history.length > 0 && history[history.length - 1].date !== today) {
        history.push({date: today, quantity});
    }

    return {quantity, minQuantity: stock?.minQuantity ?? 0, history};
}

export function buildDashboardStats(input: { stocks: StockRow[]; activeProducts: number; movements: MovementRow[]; now: Date }): DashboardStats {
    const alerts = stockAlerts(input.stocks);

    return {
        stockValue: stockValue(input.stocks),
        activeProducts: input.activeProducts,
        outOfStock: alerts.filter(alert => alert.quantity <= 0).length,
        belowThreshold: alerts.filter(alert => alert.quantity > 0).length,
        alerts,
        stockByCategory: stockByCategory(input.stocks),
        movements: dailyMovements(input.movements, input.now),
    };
}
