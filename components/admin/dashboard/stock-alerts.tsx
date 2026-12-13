import Link from "next/link";
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from "@/components/ui/card";
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from "@/components/ui/table";
import {Badge} from "@/components/ui/badge";
import {StockAlert} from "@/lib/stats/stock-stats";

const SHOWN_ALERTS = 8;

export function StockAlerts({alerts}: { alerts: StockAlert[] }) {
    const hidden = alerts.length - SHOWN_ALERTS;

    return (
        <Card>
            <CardHeader>
                <CardTitle>Produits à réapprovisionner</CardTitle>
                <CardDescription>Produits actifs en rupture ou au seuil d&#39;alerte, les plus urgents d&#39;abord</CardDescription>
            </CardHeader>
            <CardContent>
                {alerts.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Aucun produit actif n&#39;est sous son seuil d&#39;alerte.</p>
                ) : (
                    <>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Produit</TableHead>
                                    <TableHead className="text-right">Stock</TableHead>
                                    <TableHead className="text-right">Seuil</TableHead>
                                    <TableHead>État</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {alerts.slice(0, SHOWN_ALERTS).map((alert) => (
                                    <TableRow key={alert.slug}>
                                        <TableCell className="max-w-64 truncate">
                                            <Link href={`/admin/products/${alert.slug}`} className="hover:underline">{alert.name}</Link>
                                        </TableCell>
                                        <TableCell className="text-right tabular-nums">{alert.quantity}</TableCell>
                                        <TableCell className="text-right tabular-nums">{alert.minQuantity}</TableCell>
                                        <TableCell>
                                            {alert.quantity <= 0
                                                ? <Badge variant="destructive">Rupture</Badge>
                                                : <Badge variant="secondary">Stock bas</Badge>}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                        {hidden > 0 && (
                            <p className="mt-3 text-sm text-muted-foreground">
                                Et {hidden} autre{hidden > 1 ? "s" : ""} : <Link href="/admin/stocks" className="underline">voir tous les stocks</Link>
                            </p>
                        )}
                    </>
                )}
            </CardContent>
        </Card>
    );
}
