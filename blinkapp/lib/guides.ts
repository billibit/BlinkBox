export type Guide = {
  slug: string;
  title: string;
  description: string;
  sections: [string, string][];
  publishAt?: string;
};

const guides: Guide[] = [
  {
    slug: "ai-gift-generator",
    title: "How to give an AI gift generator better clues",
    description: "Turn a broad interest into a useful gift brief with a routine, a favorite category and one clear limit.",
    sections: [
      ["Start with an ordinary moment", "“I like books” leaves a lot to guesswork. Try “I read paperbacks on the train. I like botanical art and carry a small bag.” Now you have a setting, a visual preference and a practical constraint. A slim illustrated bookmark makes more sense than a heavy bookend."],
      ["Separate wishes from rules", "In BlinkBox, put the detail in your profile and add Art as a favorite category. Use the format selector, blocked categories and price cap for firm limits. A note alone cannot enforce them."],
      ["What the generator sees", "BlinkBox scores matches locally, including words shared by your notes and the catalog. The model receives shortlisted gift details, your companion style and preference scores. It doesn’t receive your raw profile notes. A reviewer checks each selection before purchase."]
    ]
  },
  {
    slug: "ai-surprise-gifts",
    title: "AI surprise gifts that leave room for discovery",
    description: "Decide which parts of a surprise to fix in advance and which to leave open, from gift format to mood.",
    sections: [
      ["Choose one familiar anchor", "Imagine a quiet Sunday with tea. The familiar part might be the ritual. The unexpected part could be an illustration of a tea garden or a printable tasting journal. The same preference can point to different formats."],
      ["Make the boundaries explicit", "If you have no space for another mug, choose digital only. To avoid a whole category, enter its exact catalog name in blocked categories. Specific exclusions work better than a long list of dislikes in a note."],
      ["What happens when nothing fits?", "The service checks available stock, shipping readiness, budget and gift limits before ranking. When nothing qualifies, that run produces no gift. The example ideas here illustrate the process and do not imply current availability."]
    ]
  },
  {
    slug: "personalized-gifts-under-20",
    title: "Personalized gifts under $20",
    description: "Try three small gift ideas tied to everyday habits, then set a per-gift ceiling that keeps each choice below $20.",
    sections: [
      ["For a reader, a cook or a walker", "For a commuter who reads, look for a bookmark featuring a favorite city. For someone learning family recipes, consider illustrated recipe cards. For a neighborhood walker, try a printable bird checklist. These are ideas to look for, with prices and availability to check separately."],
      ["Keep each gift below $20", "For a strict under-$20 limit, enter $19.99 as your maximum price per gift. Set a separate period budget for the total. For example, a $12 approved gift against a $20 monthly budget leaves $8 available for that period."],
      ["Limit the number of surprises", "If you want only one gift each calendar month, set the monthly maximum to one. A price cap by itself can still allow several smaller gifts. Refunds do not replenish the current period budget."]
    ]
  },
  {
    slug: "surprise-gifts-for-yourself",
    title: "Surprise gifts for yourself",
    description: "Build a self-gifting routine around a moment you want to enjoy more often, with space between surprises.",
    sections: [
      ["Choose a moment worth repeating", "Think about a ten-minute break you actually take. A person who draws after dinner might appreciate a short sketch prompt. Someone winding down before bed might prefer a small paper puzzle."],
      ["Write a two-sentence profile", "Try “I sketch trees on my evening walks and enjoy quiet creative tasks. My desk is already full.” Then choose digital only if storage really matters. Keep personal details such as your home address out of the note."],
      ["Give each gift some time", "Set a minimum gap between gifts so you can use the last one before another is approved. After fulfilment, rate the gift in your history. Marking a gift as disliked helps keep that item out of future selections."]
    ]
  },
  {
    slug: "ai-personal-gift-shopper",
    title: "What an AI personal gift shopper can do",
    description: "Follow a recommendation from the available catalog through preference matching, human review and fulfilment.",
    sections: [
      ["Which items can the shopper consider?", "BlinkBox works from its own catalog. It filters out inactive items, unavailable stock and gifts outside your preferences or remaining budget. Physical gifts also need a shipping address."],
      ["How does it choose?", "Suppose you enjoy art and puzzles. An art print and a word game both fit your spending limit. Listing Art as a favorite gives the print a stronger preference signal. The model compares a shortlist and explains a choice to the reviewer."],
      ["Who can spend the money?", "You authorize the period budget. During the private beta, an administrator must approve each proposal before the app can reserve funds or initiate a charge. Once authorized, a gift may be charged automatically without another checkout."]
    ]
  },
  {
    slug: "monthly-mystery-gifts",
    title: "Planning a budget for monthly mystery gifts",
    description: "Compare a monthly budget with a gift count and a minimum gap. Each setting controls a different part of your gifting routine.",
    sections: [
      ["A monthly example", "With a $25 monthly budget and a $15 maximum per gift, a $14 gift leaves $11. Another $14 gift cannot fit in that period. You can also set a maximum of one gift per calendar month."],
      ["Avoid back-to-back surprises", "A calendar-month limit alone could allow gifts near the end of one month and the start of the next. Add a minimum of 14 days between gifts if you prefer more breathing room."],
      ["What to expect each month", "A period budget limits spending. There is no guaranteed shipment or fixed delivery date. Availability, scheduling and administrator approval all affect whether a gift goes ahead. You can pause the budget before a future purchase."]
    ]
  },
  {
    slug: "digital-or-physical-gifts",
    publishAt: "2027-01-02T17:00:00Z",
    title: "Digital or physical gifts for a small space?",
    description: "Choose a format based on how you use a gift, where you will keep it and whether you can receive a package.",
    sections: [
      ["Start with the space you have", "If your only work surface is the kitchen table, a printable pattern or a digital drawing exercise can be easier to enjoy than a new set of supplies. If a screen-free break matters more, a small paper craft might be worth the shelf space."],
      ["Check delivery before you decide", "A physical surprise needs a current shipping address and somewhere safe to receive it. A digital gift may include instructions in your gift history. Check the instructions before requesting a replacement."],
      ["Set a preference you can live with", "Choose digital only while moving or traveling. Switch to either format once your delivery address is settled. The price and frequency limits apply to both formats."]
    ]
  },
  {
    slug: "gift-feedback",
    publishAt: "2027-01-09T17:00:00Z",
    title: "How to give useful gift feedback",
    description: "Distinguish a one-off miss from a category you want to avoid and use your preferences to improve future picks.",
    sections: [
      ["Rate the actual item", "If a puzzle felt too easy but you still enjoy puzzles, mark that item as disliked in your gift history. BlinkBox excludes items marked as disliked or rated two stars or below from future shortlists."],
      ["Change a category only when the problem is broader", "If you no longer use paper stationery, block the exact category in your profile. For a temporary lack of space, a switch to digital gifts may be enough."],
      ["Use support for delivery problems", "A missing package is different from a disappointing gift. Open a support request linked to the order so the team can follow up on fulfilment, replacement or refund questions."]
    ]
  }
];

export function publishedGuides(now = Date.now()) {
  return guides.filter(guide => !guide.publishAt || Date.parse(guide.publishAt) <= now);
}
