/**
 * Puts back the spaces that PDF extraction drops from a signal table cell.
 *
 * Tabula often returns "Isabela,Quirino,therestofNueva Vizcaya". The area
 * extractor splits on spaces, so it would read that run as one term and lose
 * the provinces in it. This adds spaces and writes out "Is."; it never removes
 * a name.
 */

const DIRECTION = "(?:north|south)(?:eastern|western|ern)|eastern|western|central|extreme|far";
const LINK_WORD = `(?:(?:${DIRECTION})(?:most)?|portions?|regions?|including|mainland|remaining|rest|and|the|of)`;

/** A run made only of link words: "thenorthernandcentralportionsof". */
const LINK_RUN = new RegExp(`^${LINK_WORD}+$`, "i");
/** A name, then "and" with more link words: "Vizcayaandthenorthern". */
const NAME_THEN_LINKS = new RegExp(`^(.*?[^\\s(])(and${LINK_WORD}+|including${LINK_WORD}*)$`, "u");
const EACH_LINK_WORD = new RegExp(LINK_WORD, "gi");

function splitLinkWords(run: string): string {
    return run.match(EACH_LINK_WORD).join(" ");
}

function splitWord(word: string): string {
    if (LINK_RUN.test(word)) return splitLinkWords(word);

    const joined = word.match(NAME_THEN_LINKS);
    if (joined) return `${joined[1]} ${splitLinkWords(joined[2])}`;

    return word
        // "Cityof San Fernando"
        .replace(/^Cityof$/, "City of")
        // "Isabelaand Quirino", but not "Island"
        .replace(/^(\p{Lu}.{2,})(?<!Isl)and$/u, "$1 and")
        .replace(/^Davaode$/, "Davao de");
}

export function restoreAreaSpaces(text: string): string {
    return text
        .replace(/[\r\n]+/g, " ")
        .replace(/,(?=\S)/g, ", ")
        .replace(/(\S)\(/g, "$1 (")
        .replace(/\)(?=[^\s,.)])/g, ") ")
        // "MountainProvince", "ofBenguet", "Sta.Ana", but not "MacArthur"
        .replace(/(?<!\bMa?c)(?<=[\p{Ll}.])(?=\p{Lu})/gu, " ")
        .replace(/(?<='s)(?=\p{Lu})/gu, " ")
        // "Dupaxdel Sur", but not "Plaridel"
        .replace(/(?<=\p{Lu}\p{L}{3,})del(?= \p{Lu})/gu, " del")
        // "Calayan Is.", "Dalupiri Is,", "Camiguin Isl."
        .replace(/(?<=\p{L}\s*)\bIsl?\b\.?/gu, "Island")
        .replace(/[^\s,()]+/g, splitWord)
        .replace(/ {2,}/g, " ")
        // The area extractor would read "rest" and "of" as islands here (INDAY #8).
        .replace(/\bincluding the rest of (?=\p{Lu})/gu, "including ")
        .trim();
}
