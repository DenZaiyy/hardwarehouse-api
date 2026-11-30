"use client"

import React, {useState} from "react";
import {AttributeType} from "@prisma/client";
import {Button} from "@/components/ui/button";
import {Checkbox} from "@/components/ui/checkbox";
import {Input} from "@/components/ui/input";
import {Label} from "@/components/ui/label";
import {Switch} from "@/components/ui/switch";

export type CategoryAttribute = {
    id: string;
    attributeId: string;
    name: string;
    type: AttributeType;
    required: boolean;
    displayOrder: number;
    // Valeurs déjà employées dans la catégorie, proposées pour un SELECT ou un MULTI_SELECT (GET /categories/{slug}/attributes)
    options: string[];
}

type AttributeFieldProps = {
    attribute: CategoryAttribute;
    value: string;
    onChange: (value: string) => void;
}

/**
 * Champ de saisie d'un attribut de produit, selon son type. La valeur reste du texte : un MULTI_SELECT s'écrit en
 * valeurs séparées par des virgules, la forme que l'API découpe en tableau (lib/api/attribute-values.ts).
 */
export function AttributeField({attribute, value, onChange}: AttributeFieldProps) {
    const id = `attribute-${attribute.id}`;

    return (
        <div className="w-full">
            <Label id={`${id}-label`} htmlFor={attribute.type === "MULTI_SELECT" ? undefined : id}>
                {attribute.name}
                {attribute.required && <span className="text-red-500 ml-1">*</span>}
            </Label>
            {(attribute.type === "TEXT" || attribute.type === "NUMBER") && (
                <Input
                    id={id}
                    type={attribute.type === "NUMBER" ? "number" : "text"}
                    placeholder={`Entrez ${attribute.name.toLowerCase()}`}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    className="mt-2"
                />
            )}
            {attribute.type === "BOOLEAN" && (
                <div className="flex items-center space-x-2 mt-2">
                    <Switch id={id} checked={value === "true"} onCheckedChange={(checked) => onChange(checked.toString())}/>
                </div>
            )}
            {attribute.type === "SELECT" && (
                <>
                    {/* Suggestions plutôt que liste fermée : une nouvelle valeur reste possible */}
                    <Input
                        id={id}
                        list={`${id}-options`}
                        placeholder={`Choisissez ou saisissez ${attribute.name.toLowerCase()}`}
                        value={value}
                        onChange={(e) => onChange(e.target.value)}
                        className="mt-2"
                    />
                    <datalist id={`${id}-options`}>
                        {attribute.options.map((option) => <option key={option} value={option}/>)}
                    </datalist>
                </>
            )}
            {attribute.type === "MULTI_SELECT" && (
                <MultiSelectField id={id} name={attribute.name} options={attribute.options} value={value} onChange={onChange}/>
            )}
        </div>
    );
}

function splitValues(text: string): string[] {
    return text.split(",").map((item) => item.trim()).filter(Boolean);
}

type MultiSelectFieldProps = {
    id: string;
    name: string;
    options: string[];
    value: string;
    onChange: (value: string) => void;
}

/** Cases à cocher pour les valeurs de la catégorie, et un champ pour en ajouter une qu'aucun produit n'emploie encore. */
function MultiSelectField({id, name, options, value, onChange}: MultiSelectFieldProps) {
    const [added, setAdded] = useState<string[]>([]);
    const [draft, setDraft] = useState("");
    const selected = splitValues(value);
    // Une valeur enregistrée absente des propositions reste affichée, cochée, pour ne pas la perdre à l'enregistrement
    const choices = [...new Set([...options, ...selected, ...added])];

    // Les valeurs cochées gardent l'ordre des propositions
    const save = (next: string[], all: string[]) => onChange(all.filter((choice) => next.includes(choice)).join(", "));

    const add = () => {
        const item = draft.trim();
        if (item === "") return;
        const all = choices.includes(item) ? choices : [...choices, item];
        if (!choices.includes(item)) setAdded((previous) => [...previous, item]);
        save(selected.includes(item) ? selected : [...selected, item], all);
        setDraft("");
    };

    return (
        <div className="mt-2 space-y-3" role="group" aria-labelledby={`${id}-label`}>
            {choices.length > 0 && (
                <div className="flex flex-wrap gap-x-6 gap-y-2">
                    {choices.map((choice, index) => (
                        <div key={choice} className="flex items-center gap-2">
                            <Checkbox
                                id={`${id}-option-${index}`}
                                checked={selected.includes(choice)}
                                onCheckedChange={(checked) => save(
                                    checked === true ? [...selected, choice] : selected.filter((item) => item !== choice),
                                    choices,
                                )}
                            />
                            <Label htmlFor={`${id}-option-${index}`} className="font-normal">{choice}</Label>
                        </div>
                    ))}
                </div>
            )}
            <div className="flex gap-2">
                <Input
                    id={id}
                    aria-label={`Autre valeur pour ${name.toLowerCase()}`}
                    placeholder="Autre valeur"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                        // Entrée ajoute la valeur au lieu d'envoyer le formulaire produit
                        if (e.key === "Enter") {
                            e.preventDefault();
                            add();
                        }
                    }}
                />
                <Button type="button" variant="outline" onClick={add}>Ajouter</Button>
            </div>
        </div>
    );
}
