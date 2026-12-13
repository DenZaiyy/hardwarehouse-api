import {Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle} from "@/components/ui/card";
import Link from "next/link";
import {CatalogImage} from "@/components/admin/catalog-image";
import {Separator} from "@/components/ui/separator";
import {formatDate} from "@/lib/utils";
import {StockHistoryChart} from "@/components/admin/products/stock-history-chart";
import {Tabs, TabsContent, TabsList, TabsTrigger} from "@/components/ui/tabs";
import {getProduct, getProductStock} from "@/services/product.service";
import Characteristics from "@/components/admin/products/characteristics";
import {formattedPercentNumber} from "@/lib/discounts/formatted-percent-number";
import {getTransactionsByProduct} from "@/services/transaction.service";
import {DataTable} from "@/components/admin/data-table";
import {Suspense} from "react";
import {Transactions} from "@prisma/client";
import {auth} from "@clerk/nextjs/server";
import {isAdminRole} from "@/lib/auth/roles";
import {columns} from "@/app/(admin)/admin/products/[slug]/columns";

interface ProductParams {
    params: Promise<{ slug: string }>;
}

function TransactionsTable({ data }: { data: Transactions[] }) {
    return <DataTable columns={columns} data={data} inputSearch={false} />;
}

function TransactionsTableSkeleton() {
    return <DataTable columns={columns} data={[]} searchHolder="Filtrer les transactions..." isLoading={true} />;
}

const ProductDetails = async ({ params }: ProductParams) => {
    const { slug } = await params;
    const { sessionClaims } = await auth();
    const product = await getProduct(slug);
    // Le journal des mouvements (auteur, commande) est réservé à l'administrateur : le gestionnaire voit la fiche sans lui
    const [transactions, stockHistory] = await Promise.all([
        isAdminRole(sessionClaims?.publicMetadata?.role) ? getTransactionsByProduct(slug) : null,
        getProductStock(product.id).catch(() => null),
    ]);

    return (
        <>
            <h1>Détails du produit</h1>
            <Card>
                <CardHeader>
                    <CardTitle>
                        Produit: {product.name}
                    </CardTitle>
                    <CardDescription>
                        Voici les caractéristiques du produit en détails
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 flex flex-row justify-between gap-2">
                    <div className="flex flex-col gap-2 w-1/4">
                        <p>Nom: <strong>{product.name}</strong></p>
                        <p>Prix HT: <strong>{product.price}</strong></p>
                        <p>En promo: <strong className={product.promote ? 'text-green-500' : 'text-red-500'}>{product.promote ? 'Oui' : 'Non'}</strong></p>
                        <p>Remise: <strong>{product.discountAmount ? formattedPercentNumber(product.discountAmount) : 'N/A'}</strong></p>
                        <p>Prix remise HT: <strong>{product.discountPrice ?? 'N/A'}</strong></p>
                        <p>TVA: <strong>20%</strong></p>
                        <p>Prix TTC: <strong>{Number((product.price * 1.2)).toFixed(2)}</strong></p>
                    </div>
                    <Separator orientation="vertical" />
                    <div className="flex flex-col gap-2 w-1/4">
                        <p>Catégorie: <strong><Link href={`/admin/categories/${product.category.slug}`}>{product.category.name}</Link></strong></p>
                        <p>Marque: <strong><Link href={`/admin/brands/${product.brand.slug}`}>{product.brand.name}</Link></strong></p>
                    </div>
                    <Separator orientation="vertical" />
                    <div className="flex flex-col gap-2 w-1/4">
                        <p>Crée le: <strong>{formatDate(product.createdAt)}</strong></p>
                        <p>Mise à jour le: <strong>{formatDate(product.updatedAt)}</strong></p>
                    </div>
                    <Separator orientation="vertical" />
                    <div className="flex flex-col gap-2 w-1/4">
                        <p>Description courte: {product.shortDescription}</p>
                        <p className="text-wrap">Description longue: {product.description}</p>
                    </div>
                </CardContent>
                <CardFooter>
                    <p>ID: {product.id}</p>
                </CardFooter>
            </Card>

            <Tabs defaultValue="images" className="mt-4">
                <TabsList>
                    <TabsTrigger value="images">Images</TabsTrigger>
                    <TabsTrigger value="characteristics">Caractéristiques</TabsTrigger>
                    <TabsTrigger value="statistics">Statistiques</TabsTrigger>
                    {transactions && transactions.data.length > 0 ? <TabsTrigger value="transactions">Transactions ({transactions.total || 0})</TabsTrigger> : null}
                </TabsList>
                <TabsContent value="images" className="space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle>Images du produit</CardTitle>
                            <CardDescription>Thumbnail et galerie d&apos;images</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            {/* Thumbnail */}
                            <div>
                                <h3 className="text-sm font-medium mb-3">Thumbnail</h3>
                                {product.thumbnail ? (
                                    <div className="relative w-48 h-48 rounded-lg overflow-hidden border">
                                        <CatalogImage
                                            src={product.thumbnail}
                                            alt={`Thumbnail de ${product.name}`}
                                            fill
                                            className="object-cover"
                                        />
                                    </div>
                                ) : (
                                    <div className="w-48 h-48 rounded-lg border border-dashed flex items-center justify-center bg-muted">
                                        <span className="text-muted-foreground text-sm">Aucun thumbnail</span>
                                    </div>
                                )}
                            </div>

                            <Separator />

                            {/* Galerie d'images */}
                            <div>
                                <h3 className="text-sm font-medium mb-3">
                                    Galerie d&apos;images ({product.images?.length || 0})
                                </h3>
                                {product.images && product.images.length > 0 ? (
                                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                                        {product.images.map((imageUrl, index) => (
                                            <div key={index} className="relative aspect-square rounded-lg overflow-hidden border">
                                                <CatalogImage
                                                    src={imageUrl}
                                                    alt={`Image ${index + 1} de ${product.name}`}
                                                    fill
                                                    className="object-cover"
                                                />
                                                <div className="absolute bottom-0 left-0 right-0 bg-black/50 text-white text-xs py-1 px-2 text-center">
                                                    Image {index + 1}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="w-full h-32 rounded-lg border border-dashed flex items-center justify-center bg-muted">
                                        <span className="text-muted-foreground text-sm">Aucune image dans la galerie</span>
                                    </div>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>
                <TabsContent value="characteristics" className="space-y-4">
                    <Characteristics attributes={product.productAttributeValues || []} />
                </TabsContent>
                <TabsContent value="statistics" className="space-y-4">
                    {stockHistory
                        ? <StockHistoryChart {...stockHistory} />
                        : <p className="text-sm text-muted-foreground">L&#39;historique du stock n&#39;a pas pu être chargé.</p>}
                </TabsContent>
                {transactions && transactions.data.length > 0 ?
                    <TabsContent value="transactions">
                        <Suspense fallback={<TransactionsTableSkeleton />}>
                            <TransactionsTable data={transactions.data} />
                        </Suspense>
                    </TabsContent>
                    : null
                }
            </Tabs>
        </>
    )
}

export default ProductDetails;