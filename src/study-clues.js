import { clubExampleForm } from "./club-example-forms.js";

export function maskTarget(text,target,replacement="_____"){
  const clean=target.trim().replace(/^to\s+/i,"");if(!clean)return text;
  const words=clean.split(/\s+/).filter(w=>!["sth","something","sb","somebody"].includes(w.toLowerCase())).map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"));if(!words.length)return text;
  const pattern=words.map((word,i)=>{
    if(i!==0)return word;
    const forms=[word+"(?:s|es|ed|d|ing)?"];
    if(/[a-z]e$/i.test(word))forms.push(word.slice(0,-1)+"ing");
    if(/[^aeiou]y$/i.test(word))forms.push(word.slice(0,-1)+"(?:ies|ied)");
    if(/[^aeiou][aeiou][bdgmnprt]$/i.test(word))forms.push(word+word.at(-1)+"(?:ed|ing)");
    return "(?:"+forms.join("|")+")";
  }).join("\\s+");
  try{return text.replace(new RegExp(`(?<![\\p{L}\\p{N}_])${pattern}(?![\\p{L}\\p{N}_])`,"giu"),replacement)}catch{return text}
}
function cleanStudyText(text){
  return text
    .replace(/^The author's first bantam locker room in the Bronx\s+(?=To be full of)/i,"")
    .replace(/^A slogan of Coach P\., the author's father\s+(?=Said by someone)/i,"")
    .split(/(?<=[.!?])\s+|\n+/)
    .map(part=>part.replace(/\s*(?:[—–]|\()\s*(?:from |source:|in |as (?:used|said) (?:in|by) )?(?:(?:the |this )?(?:article|podcast|episode|interview|story|author|speaker|narrator)\b|(?:pronounced|stress(?:ed)?|spelled|rhymes with)\b).*$/i,"").trim())
    .filter(part=>part&&!/^(?:(?:word |primary )?stress (?:falls|is|on)\b|pronunciation\b|pronounced\b|spelling\b|spelled\b|rhymes with\b|(?:source|context|answer|target word|hint)\s*:|(?:from|in) (?:the|this) (?:article|podcast|episode|interview|story)\b|(?:the )?(?:author|host|narrator|speaker) (?:says|said|uses|used|describes|described|explains|explained|recalls|recalled)\b)/i.test(part))
    .join(" ");
}

// Use the same masking for definitions, examples and collocations. An accepted
// alternative is also an answer, so hide it even if the primary term is absent.
function conceal(text, card, replacement = "_____") {
  const targets = [card.front, ...(card.alternatives || "").split("\n")];
  for (const target of targets) {
    const term = target.replace(/\s*\([^()]+\)/g, "").trim();
    if (term) text = maskTarget(text, term, replacement);
  }
  return text;
}

export function studyDefinition(card) {
  const definition = cleanStudyText(card.back);
  const sentences = definition.split(/(?<=[.!?])\s+/);
  const safe = sentences.filter(sentence => conceal(sentence, card) === sentence);
  return safe.length ? safe.join(" ") : conceal(definition, card);
}

export function concealedCollocations(card) {
  return (card.collocations || "").split("\n")
    .map(line => conceal(cleanStudyText(line), card, "~"))
    .filter(line => line.includes("~") && /[\p{L}\p{N}]/u.test(line)).join("\n");
}

// Keep the setup and follow-up together with the gap, including on reveal.
function exampleText(card) {
  return cleanStudyText(card.context || "").replace(/(?<!\p{L})~(?!\p{L})/gu, "_____");
}

function maskExample(sentence, card) {
  const gap = conceal(sentence.replace(/\[\[[^\[\]]+\]\]/g, "_____"), card);
  return /_{2,}/.test(gap) && /\p{L}/u.test(gap) ? gap : "";
}

export function contextGap(card) {
  return maskExample(exampleText(card), card);
}

function fillBlank(card, before, after) {
  const form = clubExampleForm(card);
  if (form) return form;
  let text = card.front.trim().replace(/\s*\([^()]+\)/g, "").trim();
  if (/\bto\s+$/i.test(before)) text = text.replace(/^to\s+/i, "");
  if (/\b(a|an|the)\s+$/i.test(before)) text = text.replace(/^(?:a|an|the)\s+/i, "");
  if (/\p{L}/u.test(after)) text = text.replace(/\s+(?:sb|sth|someone|somebody|something)$/i, "");
  // Don't put dictionary placeholders or lists of alternatives in a sentence.
  if (/\b(?:sb|sth|smb|smt|one['’]s)\b|[()/]|_{2,}|~/i.test(text)) return "";
  return before.trim() && !/[.!?]$/.test(before.trim()) ? text : text.charAt(0).toUpperCase()+text.slice(1);
}

function examplePair(card) {
  const sentence = exampleText(card);
  const gap = maskExample(sentence, card);
  const parts = gap.split(/_{2,}/);
  if (parts.length !== 2) return {gap, answer:null};
  const [before, after] = parts;
  const marked = sentence.match(/\[\[([^\[\]]+)\]\]/)?.[1].trim();
  // Preserve the author's spelling, case and tense in an unblanked example.
  const word = marked || (/_{2,}/.test(sentence) ? fillBlank(card, before, after)
    : sentence.slice(before.length, sentence.length - after.length));
  return {gap, answer:word ? {before, word, after} : null};
}

export function recallContent(card, alternate = false) {
  const definition = studyDefinition(card);
  const {gap, answer} = examplePair(card);
  const collocations = concealedCollocations(card);
  const collocation = collocations.split("\n")[0].replaceAll("~", "_____");
  const clues = [...new Set([definition, gap, collocation].filter(Boolean))];
  if (alternate && clues.length > 1) [clues[0], clues[1]] = [clues[1], clues[0]];
  return {clue:clues[0] || "Recall the word or phrase.", hint:clues[1] || "", gap, answer, collocations};
}
