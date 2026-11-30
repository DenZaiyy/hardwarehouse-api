import {fireEvent, render, screen} from "@testing-library/react";
import {AttributeField, CategoryAttribute} from "@/components/admin/products/attribute-field";

function attribute(type: CategoryAttribute["type"], options: string[] = [], name = "Mémoire prise en charge"): CategoryAttribute {
    return {id: "ca1", attributeId: "a1", name, type, required: false, displayOrder: 0, options};
}

describe("AttributeField", () => {
    it("coche les valeurs enregistrées d'un MULTI_SELECT parmi celles de la catégorie", () => {
        render(<AttributeField attribute={attribute("MULTI_SELECT", ["DDR4", "DDR5"])} value="DDR5" onChange={jest.fn()}/>);

        expect(screen.getByRole("checkbox", {name: "DDR5"})).toBeChecked();
        expect(screen.getByRole("checkbox", {name: "DDR4"})).not.toBeChecked();
    });

    it("renvoie la liste cochée au format que découpe l'API, dans l'ordre des valeurs proposées", () => {
        const onChange = jest.fn();
        render(<AttributeField attribute={attribute("MULTI_SELECT", ["DDR4", "DDR5"])} value="DDR5" onChange={onChange}/>);

        fireEvent.click(screen.getByRole("checkbox", {name: "DDR4"}));

        expect(onChange).toHaveBeenCalledWith("DDR4, DDR5");
    });

    it("garde une valeur enregistrée absente des propositions et en ajoute une nouvelle", () => {
        const onChange = jest.fn();
        render(<AttributeField attribute={attribute("MULTI_SELECT")} value="LPDDR5" onChange={onChange}/>);

        expect(screen.getByRole("checkbox", {name: "LPDDR5"})).toBeChecked();
        fireEvent.change(screen.getByPlaceholderText("Autre valeur"), {target: {value: " DDR6 "}});
        fireEvent.click(screen.getByRole("button", {name: "Ajouter"}));

        expect(onChange).toHaveBeenCalledWith("LPDDR5, DDR6");
    });

    it("propose les valeurs de la catégorie à un SELECT sans interdire une nouvelle valeur", () => {
        const onChange = jest.fn();
        render(<AttributeField attribute={attribute("SELECT", ["DDR4", "DDR5"], "Type DDR")} value="DDR5" onChange={onChange}/>);

        const input = screen.getByLabelText("Type DDR");
        expect(input).toHaveValue("DDR5");
        const suggestions = document.getElementById(input.getAttribute("list") ?? "");
        expect(Array.from(suggestions?.querySelectorAll("option") ?? [], (option) => option.getAttribute("value")))
            .toEqual(["DDR4", "DDR5"]);

        fireEvent.change(input, {target: {value: "DDR6"}});

        expect(onChange).toHaveBeenCalledWith("DDR6");
    });
});
