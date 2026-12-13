"use client"

import {Bar, BarChart, CartesianGrid, XAxis, YAxis} from "recharts"
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from "@/components/ui/card"
import {ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent} from "@/components/ui/chart"
import {CategoryStock} from "@/lib/stats/stock-stats"

const config = {
    quantity: {label: "Unités", color: "var(--chart-2)"},
} satisfies ChartConfig

const BAR_HEIGHT = 36

export function CategoryStockChart({data}: { data: CategoryStock[] }) {
    return (
        <Card>
            <CardHeader>
                <CardTitle>Stock par catégorie</CardTitle>
                <CardDescription>Unités en stock des produits actifs</CardDescription>
            </CardHeader>
            <CardContent>
                {data.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Aucun produit actif en stock.</p>
                ) : (
                    <ChartContainer config={config} className="aspect-auto w-full" style={{height: Math.max(160, data.length * BAR_HEIGHT)}}>
                        <BarChart accessibilityLayer data={data} layout="vertical" margin={{left: 8, right: 16}}>
                            <CartesianGrid horizontal={false} />
                            <XAxis type="number" tickLine={false} axisLine={false} allowDecimals={false} />
                            <YAxis type="category" dataKey="category" tickLine={false} axisLine={false} width={130} />
                            <ChartTooltip content={<ChartTooltipContent />} />
                            <Bar dataKey="quantity" fill="var(--color-quantity)" radius={4} />
                        </BarChart>
                    </ChartContainer>
                )}
            </CardContent>
        </Card>
    )
}
