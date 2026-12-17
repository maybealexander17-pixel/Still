// Added only when the learner chooses the sample on the welcome screen.
export const sampleDeck = {
  name: "Everyday expressions",
  icon: "teacup",
  cards: [
    {
      front: "a change of scenery",
      back: "A break from your usual surroundings, often to help you feel refreshed.",
      collocations: "need ~\nget ~\nfor ~",
      context: "After a week at my desk, I took the train to the coast for _____."
    },
    {
      front: "play it by ear",
      back: "To decide what to do as things happen instead of making a fixed plan.",
      collocations: "let’s ~\nhave to ~",
      context: "We don't know when the concert will end, so let's _____ for dinner."
    },
    {
      front: "on the fence",
      back: "Still unable to choose between two options.",
      collocations: "be ~ about something\nstill ~",
      context: "I like the apartment, but I'm still _____ about signing a two-year lease."
    },
    {
      front: "a far cry from",
      back: "Something very different from what you are comparing it with.",
      collocations: "be ~\nseem like ~",
      context: "My first flat was _____ the sunny loft in the photos."
    },
    {
      front: "call it a day",
      back: "To stop working on something because you’ve done enough for now.",
      collocations: "decide to ~\nready to ~",
      context: "Once we've painted this last wall, let's _____."
    }
  ],
  speakingPrompts: [
    { text: "Think of a weekend when your plans changed. What did you end up doing, and how did it compare with the original plan?", words: "play it by ear\na far cry from" },
    { text: "You’ve had a long week. Tell a friend where you’d like to go and what’s making you hesitate.", words: "a change of scenery\non the fence" }
  ]
};
