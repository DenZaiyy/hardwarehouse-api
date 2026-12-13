/**
 * @jest-environment node
 */
// Statistiques du tableau de bord et de la fiche produit, calculées sur le stock et les mouvements réels
import {describe, expect, test} from '@jest/globals';
import {
    buildDashboardStats,
    dailyMovements,
    type MovementRow,
    parisDay,
    productStockHistory,
    stockAlerts,
    stockByCategory,
    stockHistory,
    type StockRow,
    stockValue,
} from "@/lib/stats/stock-stats";

const stock = (slug: string, quantity: number, minQuantity: number, options: { price?: number; active?: boolean; category?: string } = {}): StockRow => ({
    quantity,
    minQuantity,
    product: {
        slug,
        name: slug.toUpperCase(),
        price: options.price ?? 100,
        active: options.active ?? true,
        category: {name: options.category ?? 'Processeurs'},
    },
});

const movement = (type: boolean, oldQtt: number, newQtt: number, createdAt: string): MovementRow => ({type, oldQtt, newQtt, createdAt: new Date(createdAt)});

describe('parisDay', () => {
    test("rattache un mouvement au jour civil de Paris, en heure d'hiver comme en heure d'été", () => {
        expect(parisDay(new Date('2026-12-12T23:30:00Z'))).toBe('2026-12-13');
        expect(parisDay(new Date('2026-07-12T22:30:00Z'))).toBe('2026-07-13');
        expect(parisDay(new Date('2026-12-12T22:30:00Z'))).toBe('2026-12-12');
    });
});

describe('stockValue', () => {
    test("additionne quantité × prix de vente de tous les produits, actifs ou non", () => {
        expect(stockValue([stock('a', 3, 1, {price: 19.99}), stock('b', 2, 0, {active: false})])).toBe(259.97);
    });
});

describe('stockAlerts', () => {
    test("liste les produits actifs en rupture ou au seuil d'alerte, les plus urgents d'abord", () => {
        const alerts = stockAlerts([
            stock('large', 50, 5),
            stock('bas', 2, 5),
            stock('rupture', 0, 5),
            stock('au-seuil', 5, 5),
            stock('sans-seuil-vide', 0, 0),
            stock('inactif', 0, 5, {active: false}),
        ]);

        expect(alerts.map(alert => alert.slug)).toEqual(['rupture', 'sans-seuil-vide', 'bas', 'au-seuil']);
        expect(alerts[2]).toEqual({slug: 'bas', name: 'BAS', quantity: 2, minQuantity: 5});
    });
});

describe('stockByCategory', () => {
    test("regroupe les produits actifs par catégorie, de la plus fournie à la moins fournie", () => {
        expect(stockByCategory([
            stock('cpu-1', 4, 1, {price: 300}),
            stock('ssd-1', 10, 2, {price: 80, category: 'SSD'}),
            stock('cpu-2', 1, 1, {price: 500}),
            stock('ssd-ancien', 7, 1, {category: 'SSD', active: false}),
        ])).toEqual([
            {category: 'SSD', quantity: 10, value: 800},
            {category: 'Processeurs', quantity: 5, value: 1700},
        ]);
    });
});

describe('dailyMovements', () => {
    const now = new Date('2026-12-13T10:00:00Z');

    test("couvre les 30 derniers jours jusqu'à aujourd'hui, jours sans mouvement compris", () => {
        const days = dailyMovements([], now);

        expect(days).toHaveLength(30);
        expect(days[0]).toEqual({date: '2026-11-14', entrees: 0, sorties: 0});
        expect(days[29]).toEqual({date: '2026-12-13', entrees: 0, sorties: 0});
    });

    test("additionne les unités entrées et sorties de chaque jour, à l'heure de Paris", () => {
        const days = dailyMovements([
            movement(true, 18, 21, '2026-12-10T09:00:00Z'),
            movement(false, 21, 18, '2026-12-10T15:00:00Z'),
            movement(false, 18, 17, '2026-12-10T16:00:00Z'),
            movement(false, 17, 15, '2026-12-12T23:30:00Z'),
            movement(true, 5, 9, '2026-10-01T09:00:00Z'),
        ], now);

        expect(days.find(day => day.date === '2026-12-10')).toEqual({date: '2026-12-10', entrees: 3, sorties: 4});
        expect(days.find(day => day.date === '2026-12-13')).toEqual({date: '2026-12-13', entrees: 0, sorties: 2});
        expect(days.reduce((total, day) => total + day.entrees + day.sorties, 0)).toBe(9);
    });
});

describe('stockHistory', () => {
    test("donne, jour par jour, la quantité laissée par le dernier mouvement", () => {
        expect(stockHistory([
            movement(false, 21, 18, '2026-12-10T15:00:00Z'),
            movement(true, 18, 21, '2026-09-07T09:00:00Z'),
            movement(false, 18, 17, '2026-12-10T16:00:00Z'),
        ])).toEqual([
            {date: '2026-09-07', quantity: 21},
            {date: '2026-12-10', quantity: 17},
        ]);
    });

    test("ne renvoie rien pour un produit dont le stock n'a jamais bougé", () => {
        expect(stockHistory([])).toEqual([]);
    });
});

describe('productStockHistory', () => {
    const now = new Date('2026-12-13T10:00:00Z');

    test("prolonge l'historique jusqu'à aujourd'hui avec la quantité actuelle", () => {
        expect(productStockHistory({quantity: 17, minQuantity: 5}, [movement(false, 21, 17, '2026-12-10T15:00:00Z')], now)).toEqual({
            quantity: 17,
            minQuantity: 5,
            history: [{date: '2026-12-10', quantity: 17}, {date: '2026-12-13', quantity: 17}],
        });
    });

    test("laisse vide l'historique d'un produit qui n'a jamais bougé, même sans fiche de stock", () => {
        expect(productStockHistory(null, [], now)).toEqual({quantity: 0, minQuantity: 0, history: []});
    });
});

describe('buildDashboardStats', () => {
    test("sépare les ruptures des stocks bas parmi les alertes", () => {
        const stats = buildDashboardStats({
            stocks: [stock('rupture', 0, 3), stock('bas', 1, 3), stock('large', 9, 3)],
            activeProducts: 3,
            movements: [],
            now: new Date('2026-12-13T10:00:00Z'),
        });

        expect(stats).toMatchObject({stockValue: 1000, activeProducts: 3, outOfStock: 1, belowThreshold: 1});
        expect(stats.alerts).toHaveLength(2);
        expect(stats.movements).toHaveLength(30);
    });
});
