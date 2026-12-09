const clubPromptVersion = 1;
const touchGrass = {
  id: "builtin-touch-grass",
  name: "How to Touch Grass",
  prompts: [
    {
      text: "Describe a class, hobby, or routine you’d recommend to a friend who’s unsure about trying it. What got you to give it a chance, and when did you start seeing a payoff?",
      words: "a leap of faith\nreap the benefits"
    },
    {
      text: "Pitch a low-cost activity you’ve tried to a friend planning a group outing. Explain why it could become a regular thing and how you’d settle on a plan if people disagree.",
      words: "catch on\nland on sth"
    }
  ]
};

function isTouchGrassDeck(deck) {
  return deck.id === touchGrass.id || (!deck.subscription && deck.name === touchGrass.name);
}

export function withClubSpeakingPrompts(deck, cards) {
  if (!isTouchGrassDeck(deck) || deck.speakingPrompts?.length) return deck;
  const fronts = new Set(cards.map(card => card.front));
  if (!touchGrass.prompts.every(prompt => prompt.words.split("\n").every(word => fronts.has(word)))) return deck;
  return { ...deck, speakingPrompts: touchGrass.prompts.map(prompt => ({ ...prompt })) };
}

export function migrateClubSpeakingPrompts(state) {
  if (state.preferences.clubSpeakingPromptsVersion >= clubPromptVersion) return state;
  const decks = state.decks.map(deck =>
    isTouchGrassDeck(deck) ? withClubSpeakingPrompts(deck, state.cards.filter(card => card.deckId === deck.id)) : deck
  );
  return { ...state, decks, preferences: { ...state.preferences, clubSpeakingPromptsVersion: clubPromptVersion } };
}
