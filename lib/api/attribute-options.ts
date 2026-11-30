import {AttributeType} from "@prisma/client";

/** Attributs à choix : le formulaire produit du back-office leur propose les valeurs déjà employées. */
export const CHOICE_ATTRIBUTE_TYPES: readonly AttributeType[] = ["SELECT", "MULTI_SELECT"];

type StoredAttributeValue = {value: string; values: string[]};

/**
 * Valeurs déjà employées par les produits d'une catégorie pour un attribut à choix, sans doublon et dans l'ordre
 * numérique (120 avant 240, DDR4 avant DDR5). Un attribut ne porte pas de liste de valeurs permises : proposer celles
 * du catalogue évite les fautes de frappe, qui rendraient un produit incompatible dans le configurateur de la boutique.
 * Liste vide pour un attribut à saisie libre.
 */
export function attributeOptions(type: AttributeType, stored: StoredAttributeValue[]): string[] {
    if (!CHOICE_ATTRIBUTE_TYPES.includes(type)) return [];

    const options = new Set<string>();
    for (const {value, values} of stored) {
        // Un MULTI_SELECT garde son tableau dans values, value n'en est que la forme lisible séparée par des virgules
        const items = type === "MULTI_SELECT" ? (values.length > 0 ? values : value.split(",")) : [value];
        for (const item of items) {
            const trimmed = item.trim();
            if (trimmed !== "") options.add(trimmed);
        }
    }

    return [...options].sort((a, b) => a.localeCompare(b, "fr", {numeric: true}));
}
