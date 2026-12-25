import {AreaExtractor, Landmass} from "pagasa-parser";
import {restoreAreaSpaces} from "../../src/AreaText";
import PagasaParserPDFSource from "../../src/PagasaParserPDFSource";
import type {TabulaJSONOutput} from "../../src/Tabula";

const namesIn = (text: string) =>
    new AreaExtractor(restoreAreaSpaces(text)).extractAreas().map(({ name }) => name);

describe("restoreAreaSpaces", () => {

    test.each([
        ["therestofmainlandCagayan,Isabela", "the rest of mainland Cagayan, Isabela"],
        ["Nueva\rVizcayaandthenorthernandcentralportionsofAurora(Dilasag,\rCasiguran)",
            "Nueva Vizcaya and the northern and central portions of Aurora (Dilasag, Casiguran)"],
        ["CagayanincludingBabuyanIslands,theeastern", "Cagayan including Babuyan Islands, the eastern"],
        ["(Babuyan\rIs.,CamiguinIsl.,Dalupiri Is,Fuga Is.)andthenortheasternmost\rportion",
            "(Babuyan Island, Camiguin Island, Dalupiri Island, Fuga Island) and the northeasternmost portion"],
        ["CityofSanFernando,Dupaxdel Sur,Isabelaand Quirino",
            "City of San Fernando, Dupax del Sur, Isabela and Quirino"],
    ])("restores %j", (joined, spaced) => {
        expect(restoreAreaSpaces(joined)).toBe(spaced);
    });

    test.each([
        "-", "Plaridel", "Lal-Lo", "MacArthur", "Pandan", "Tawi-Tawi", "Peñablanca", "Brooke's Point",
        "Polillo Islands", "Davao de Oro", "Agusan del Norte",
        "the northern portion of Zambales (Candelaria, Santa Cruz)",
    ])("leaves %j alone", (text) => {
        expect(restoreAreaSpaces(text)).toBe(text);
    });

    test("keeps provinces that stood before a joined \"rest\"", () => {
        expect(namesIn("Pangasinan,Apayao,therestofAbra,Kalinga,therestofMountain\rProvince, Ifugao"))
            .toEqual(["Pangasinan", "Apayao", "Abra", "Kalinga", "Mountain Province", "Ifugao"]);
    });

    test("reads \"including the rest of\" an island group (INDAY #8)", () => {
        const [cagayan] = new AreaExtractor(restoreAreaSpaces(
            "The rest of Cagayan including the rest of Babuyan Islands,\rIsabela"
        )).extractAreas();
        expect(cagayan).toMatchObject({ name: "Cagayan", islands: [{ name: "Babuyan Island" }] });
    });

});

describe("extractSignals", () => {

    // extractSignals reads Tabula output only, so these tests need no Java.
    const extractSignals = (...rows: string[][]) => {
        const table = { data: rows.map((row) => row.map((text) => ({ text }))) };
        return PagasaParserPDFSource.prototype.extractSignals(
            [] as TabulaJSONOutput, [table] as unknown as TabulaJSONOutput
        );
    };
    const names = (areas: { name: string }[]) => areas.map(({ name }) => name);

    test("reads the next row when the Luzon heading is repeated (INDAY #7)", () => {
        const signals = extractSignals(
            ["TCWS No.", "Luzon", "Visayas", "Mindanao"],
            ["2\rWind threat:\rGale-force\rwinds", "Batanes", "-", "-"],
            ["", "Warning lead time: 24 hours", "", ""],
            ["1\rWind threat:\rStrong\rwinds", "Luzon", "", ""],
            ["Cagayan including Babuyan Islands, Isabela", "Aklan", "-", ""],
        );
        expect(names(signals[2].areas[Landmass.Luzon])).toEqual(["Batanes"]);
        expect(names(signals[1].areas[Landmass.Luzon])).toEqual(["Cagayan", "Isabela"]);
        expect(names(signals[1].areas[Landmass.Visayas])).toEqual(["Aklan"]);
        expect(signals[1].areas[Landmass.Mindanao]).toEqual([]);
    });

    test("does not read the sea condition outlook as Signal No. 2 (PILANDOK)", () => {
        const signals = extractSignals(
            ["TROPICAL CYCLONE WIND SIGNALS (TCWS) IN EFFECT"],
            ["No Wind Signal is currently hoisted"],
            ["24-Hour Sea Condition Outlook\r\rUp to rough seas due to strong winds"],
            ["TRACK AND INTENSITY OUTLOOK"],
            ["Heavy rainfall and severe winds may still be experienced"],
        );
        expect(signals).toEqual({ 1: null, 2: null, 3: null, 4: null, 5: null });
    });

});
