import type {Metadata} from "next";
import Link from "next/link";
import {Button} from "@/components/ui/button";
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from "@/components/ui/card";

export const metadata: Metadata = {
    title: "HardWareHouse - API du catalogue",
    description: "API REST du catalogue de la boutique hardwarehouse.fr et back-office de l'équipe",
    // Comme la boutique, le site n'est pas proposé aux moteurs de recherche
    robots: {
        index: false,
        follow: false
    }
}

const SHOP_URL = "https://hardwarehouse.fr";

export default function Home() {
    return (
        <div className="mx-auto flex max-w-4xl flex-col gap-10 py-10 md:py-16">
            <section className="flex flex-col gap-4">
                <h1 className="text-3xl font-bold tracking-tight md:text-4xl">HardWareHouse API</h1>
                <p className="max-w-2xl text-lg text-muted-foreground">
                    L&#39;API REST du catalogue de la boutique en ligne HardWareHouse, et le back-office où l&#39;équipe gère
                    les produits, les stocks, les promotions et l&#39;approvisionnement.
                </p>
                <div className="flex flex-wrap gap-3">
                    <Button asChild>
                        <Link href="/admin">Accéder au back-office</Link>
                    </Button>
                    <Button asChild variant="outline">
                        <a href={SHOP_URL}>Voir la boutique</a>
                    </Button>
                </div>
            </section>

            <section className="grid gap-4 md:grid-cols-2">
                <Card>
                    <CardHeader>
                        <CardTitle>Le catalogue</CardTitle>
                        <CardDescription>Lu par la boutique, en lecture seule</CardDescription>
                    </CardHeader>
                    <CardContent className="text-sm text-muted-foreground">
                        Produits, catégories, marques, caractéristiques techniques et promotions sont servis en JSON
                        sous <code className="rounded bg-muted px-1 py-0.5 text-foreground">/api/v1</code>. La boutique
                        n&#39;y écrit que la sortie de stock d&#39;une commande payée.
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle>Le back-office</CardTitle>
                        <CardDescription>Réservé à l&#39;équipe, sur invitation</CardDescription>
                    </CardHeader>
                    <CardContent className="text-sm text-muted-foreground">
                        Les comptes sont créés par un administrateur. Le gestionnaire tient le catalogue, les stocks et
                        les promotions, l&#39;administrateur gère en plus les comptes, les mouvements de stock et les bons
                        de commande.
                    </CardContent>
                </Card>
            </section>
        </div>
    );
}
