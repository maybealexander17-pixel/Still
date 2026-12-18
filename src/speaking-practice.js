import { speakingCues } from "./learning-stats.js";
import { maskTarget } from "./study-clues.js";

export const activities = {
  personal: { title: "Make it personal", icon: "teacup" },
  connect: { title: "Connect the words", icon: "quill" },
  respond: { title: "Respond naturally", icon: "conversation" },
  custom: { title: "Deck prompts", icon: "open-book" }
};

const personal = [
  "When could you have used this expression recently? Say what you would have said.",
  "Who comes to mind when you see this word? Tell a short story about them.",
  "Think of a memory this brings back. Where were you, and what happened?",
  "Use this expression to describe something about yourself that a new friend wouldn’t know.",
  "Imagine you’re writing a diary entry. What would you say about your week using this word?"
];

const stories = [
  "Tell a story that begins with an unexpected phone call. Work these words into it.",
  "Tell a friend about a plan that went wrong. Use each expression as the story unfolds.",
  "Invent a scene with two people who want different things. Use these words in their conversation.",
  "Give a friend a quick update on your week. Find a way to connect these words.",
  "Start with a small misunderstanding. Use these words to explain how it all worked out."
];

const replies = [
  "“What’s been on your mind lately?” Answer a friend with a short voice message.",
  "“I can’t believe that happened. What did you do next?” Reply as if you were there.",
  "“I missed the whole conversation. What were you talking about?” Catch your friend up.",
  "“Can you give me an example?” Explain your point to a colleague in one or two sentences.",
  "“You look like you have a story to tell.” What would you say back?"
];

// Pick a real conversational situation when the card gives us a clear topic.
// The generic prompts still work offline for unfamiliar or newly imported words.
const topics = [
  [/\b(habit|addiction|ingrained|cold turkey|give up|quit)\b/i,
    "What’s one habit you’ve tried to change? Tell someone what happened the first week.",
    "“Every time I try to cut down on screen time, I give up after a day.” What would you tell a friend?"],
  [/\b(struggle|challenge|difficult|setback|obstacle|failure|persevere)\b/i,
    "What was much harder than you expected? Describe the moment you nearly gave up.",
    "“I’ve been learning English for a year and I still freeze when I speak. Should I give up?” Talk to your friend."],
  [/\b(risk|leap of faith|chance|decision|decide|on the fence|hesitate)\b/i,
    "Tell a friend about a decision you kept putting off. What finally made you choose?",
    "“I’ve been offered a job abroad, but I’m not sure I should take it.” What would you say back?"],
  [/\b(plans?|play it by ear|spontaneous|arrange|schedule|postpone)\b/i,
    "When did you last have to change your plans at the last minute? How did it turn out?",
    "“Should we book everything for the trip now or see how we feel when we get there?” Reply to your friend."],
  [/\b(work|deadline|project|colleague|manager|call it a day)\b/i,
    "Describe a moment at work or school that changed how you do things.",
    "“It’s getting late and we’re still nowhere near finished. What do we do?” Respond to your teammate."],
  [/\b(money|afford|budget|bargain|expensive|price|costly)\b/i,
    "What’s a purchase you still think about? Explain why it was or wasn’t worth the money.",
    "“I love this place, but the rent is twice what I’d planned to pay.” Give your friend some advice."],
  [/\b(travel|journey|holiday|vacation|change of scenery)\b/i,
    "Describe a place you’ve visited that made you feel different. What do you remember about it?",
    "“I need a break, but I’ve only got a weekend. Any ideas?” Leave a friend a voice message."]
];

function distinctCards(cards) {
  const unique = new Map();
  for (const card of cards) {
    const key = card.front.trim().replace(/\s+/g, " ").toLowerCase().replaceAll("’", "'");
    if (!unique.has(key)) unique.set(key, card);
  }
  return [...unique.values()];
}

function cue(card) {
  return { word: card.front.trim().replace(/\s+/g, " "), entry: { cardId: card.id } };
}

export function speakingRounds(cards, deck, { recap = false, random = Math.random } = {}) {
  const pool = distinctCards(cards);
  const rounds = {};
  if (pool.length) {
    // Recap cards arrive in priority order, starting with missed words.
    if (!recap) {
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
    }
    const usedTopics = new Set();
    rounds.personal = [];
    rounds.connect = [];
    rounds.respond = [];
    for (const [i, card] of pool.slice(0, personal.length).entries()) {
      const match = text => topics.find(([pattern]) => pattern.test(text));
      const topic = match(card.front) || match(card.back);
      const specific = topic && !usedTopics.has(topic);
      if (specific) usedTopics.add(topic);
      const cues = [cue(card)];
      rounds.personal.push({ text: specific ? topic[1] : personal[i], cues });
      rounds.respond.push({ text: specific ? topic[2] : replies[i], cues });
    }
    for (let i = 0; i < pool.length && rounds.connect.length < stories.length;) {
      // Split four remaining words into pairs instead of leaving a single word.
      const chunk = pool.slice(i, i + (pool.length - i === 4 ? 2 : 3));
      const text = chunk.length === 1
        ? "Choose a second word that reminds you of this one. Tell a short story using both."
        : stories[rounds.connect.length];
      rounds.connect.push({ text, cues: chunk.map(cue) });
      i += chunk.length;
    }
  }
  if (deck?.speakingPrompts?.length) {
    rounds.custom = deck.speakingPrompts.map(({ text, words }) => ({
      text, cues: speakingCues(deck.cards || cards, deck.id, words || "")
    }));
  }
  return rounds;
}

export function hiddenPrompt({ text, cues }) {
  // A teacher can write the target directly into a question.
  const longestFirst = cues.map(cue => cue.word).sort((a, b) => b.length - a.length);
  return longestFirst.reduce((result, word) => maskTarget(result, word), text);
}

// Today's vocabulary and this attempt are different. A later unsuccessful
// attempt must not erase a word the learner already used in another prompt.
export function speakingAssessment(previous, action, usedToday, usedEarlier) {
  if (action === "toggle") {
    const used = previous === "missed" || !usedToday;
    return { rating: used ? "used" : null, used };
  }
  const rating = previous === action ? null : action;
  return { rating, used: rating === "used" || usedEarlier };
}
