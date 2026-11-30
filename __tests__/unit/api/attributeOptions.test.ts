import {attributeOptions} from "@/lib/api/attribute-options";

const row = (value: string, values: string[] = []) => ({value, values});

describe("attributeOptions", () => {
    it("ne propose rien pour un attribut à saisie libre", () => {
        expect(attributeOptions("TEXT", [row("AM5")])).toEqual([]);
        expect(attributeOptions("NUMBER", [row("120")])).toEqual([]);
        expect(attributeOptions("BOOLEAN", [row("true")])).toEqual([]);
    });

    it("propose chaque valeur d'un SELECT une seule fois, dans l'ordre numérique", () => {
        expect(attributeOptions("SELECT", [row("360"), row("240"), row(" 120 "), row("240"), row("")]))
            .toEqual(["120", "240", "360"]);
    });

    it("réunit les valeurs des MULTI_SELECT de la catégorie", () => {
        expect(attributeOptions("MULTI_SELECT", [row("DDR5", ["DDR5"]), row("DDR4, DDR5", ["DDR4", "DDR5"])]))
            .toEqual(["DDR4", "DDR5"]);
    });

    it("découpe le texte d'un MULTI_SELECT enregistré sans tableau", () => {
        expect(attributeOptions("MULTI_SELECT", [row("AM5, AM4")])).toEqual(["AM4", "AM5"]);
    });
});
