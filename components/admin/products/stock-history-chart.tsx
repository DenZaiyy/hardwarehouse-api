"use client"

import {CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis} from "recharts"
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from "@/components/ui/card"
import {ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent} from "@/components/ui/chart"
import {ProductStockHistory} from "@/lib/stats/stock-stats"

const config = {
    quantity: {label: "Stock", color: "var(--chart-2)"},
} satisfies ChartConfig

const DAY_MS = 24 * 60 * 60 * 1000

const dayLabel = (day: number | string) => new Date(day).toLocaleDateString("fr-FR", {day: "numeric", month: "short", year: "numeric"})

export function StockHistoryChart({quantity, minQuantity, history}: ProductStockHistory) {
    // Axe du temps proportionnel : trois mois sans mouvement ne doivent pas tenir la place d'un seul jour
    const points = history.map((level) => ({...level, time: Date.parse(level.date)}))
    const first = points[0]?.time ?? 0
    const domain = points.length > 1 ? ["dataMin", "dataMax"] : [first - DAY_MS, first + DAY_MS]

    return (
        <Card>
            <CardHeader>
                <CardTitle>Évolution du stock</CardTitle>
                <CardDescription>
                    Quantité en fin de journée, d&#39;après les mouvements enregistrés. Seuil d&#39;alerte : {minQuantity}
                </CardDescription>
            </CardHeader>
            <CardContent>
                {history.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                        Aucun mouvement enregistré pour ce produit. Stock actuel : {quantity} unité{quantity > 1 ? "s" : ""}.
                    </p>
                ) : (
                    <ChartContainer config={config} className="aspect-auto h-[250px] w-full">
                        <LineChart accessibilityLayer data={points} margin={{left: 12, right: 24, top: 16}}>
                            <CartesianGrid vertical={false} />
                            <XAxis
                                dataKey="time"
                                type="number"
                                scale="time"
                                domain={domain}
                                tickLine={false}
                                axisLine={false}
                                tickMargin={8}
                                minTickGap={32}
                                tickFormatter={dayLabel}
                            />
                            <YAxis tickLine={false} axisLine={false} width={40} allowDecimals={false} />
                            <ChartTooltip content={<ChartTooltipContent labelFormatter={(_, payload) => dayLabel(Number(payload[0]?.payload?.time))} />} />
                            <ReferenceLine
                                y={minQuantity}
                                stroke="var(--destructive)"
                                strokeDasharray="4 4"
                                label={{value: "Seuil", position: "insideTopRight", fontSize: 12}}
                            />
                            <Line dataKey="quantity" type="stepAfter" stroke="var(--color-quantity)" strokeWidth={2} dot />
                        </LineChart>
                    </ChartContainer>
                )}
            </CardContent>
        </Card>
    )
}
