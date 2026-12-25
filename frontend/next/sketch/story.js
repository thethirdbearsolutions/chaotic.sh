// The Web shop's last five sprints: what each budget went on, what was said in
// the pause after it, and what came of that. All made up. Hours are before now.
// Nothing here is in the server's shapes yet: pause.js makes them.
window.STORY = {
  budget: 40,
  // What went into each: [hours ago, points, for which goal, who finished it, who asked for it, what, kind].
  // Goals: 1 Faster checkout, 2 Receipts people can use, 3 Find it first time, 0 none.
  sprints: [
    { name: 'Sprint 10', from: 402, to: 324, open: 322.6, went: [
      [400, 5, 1, 'Heron', 'Ada', 'Take the postcode first and fill in the street', 'feature'],
      [397, 3, 3, 'Bramble', 'Ada', 'Search by colour', 'feature'],
      [394, 2, 2, 'Dormouse', 'Bo', 'Put the order number at the top of a receipt', 'feature'],
      [376, 3, 1, 'Heron', 'Ada', 'Show the delivery price before the last page', 'feature'],
      [374, 5, 3, 'Bramble', 'Cleo', 'Show what similar things we have when one is sold out', 'feature'],
      [371, 3, 0, 'Otter', 'Otter', 'Make pictures smaller before they are sent', 'chore'],
      [352, 5, 1, 'Heron', 'Ada', 'Pay by phone', 'feature'],
      [349, 3, 2, 'Dormouse', 'Bo', 'Receipts that print on one page', 'feature'],
      [348, 2, 0, 'Finch', 'Finch', 'Test the checkout on a slow connection', 'chore'],
      [329, 5, 3, 'Bramble', 'Ada', 'Put the best match first', 'feature'],
      [326, 3, 1, 'Heron', 'Heron', 'Stop a double click paying twice', 'bug'],
      [324.2, 3, 2, 'Dormouse', 'Cleo', 'Send a receipt to a second address', 'feature'],
    ], line: 'We all thought somebody else had it.', talk: [[2, 'Dormouse', 'Two of us wrote the delivery price, because neither of us said so.'], [5, 'Heron', 'And nobody wrote the total. We all thought somebody else had it.'], [8, 'Bramble', 'Then let’s say it out loud here, and write down who has what.']], mend: [['Show a total before delivery', 'Heron'], ['Split the checkout page in two', null]] },

    { name: 'Sprint 11', from: 322.6, to: 236, open: 234.4, went: [
      [321, 3, 1, 'Heron', 'Ada', 'Show a total before delivery', 'feature'],
      [318, 2, 2, 'Dormouse', 'Dormouse', 'Receipts without a picture still look right', 'bug'],
      [301, 5, 3, 'Bramble', 'Ada', 'Filter by price', 'feature'],
      [298, 3, 0, 'Otter', 'Otter', 'Keep the price list in memory', 'chore'],
      [296, 3, 1, 'Heron', 'Bo', 'Let people leave a note with an order', 'feature'],
      [277, 5, 2, 'Dormouse', 'Ada', 'Receipts in four languages', 'feature'],
      [274, 2, 0, 'Finch', 'Finch', 'Run the slow tests at night', 'chore'],
      [254, 5, 1, 'Heron', 'Ada', 'Keep two addresses', 'feature'],
      [251, 3, 3, 'Bramble', 'Bramble', 'Search stops at the third letter on old phones', 'bug'],
      [249, 3, 2, 'Dormouse', 'Cleo', 'Say on the receipt how to send something back', 'feature'],
      [238, 5, 3, 'Bramble', 'Ada', 'Remember which size you take', 'feature'],
      [236.3, 2, 1, 'Heron', 'Heron', 'The pay button hides behind the keyboard', 'bug'],
    ], line: 'Nobody had asked the customers.', talk: [[2, 'Bramble', 'I built the price filter for a week. Four people have used it.'], [4, 'Cleo', 'They ask me for things by the name we dropped last year. I’d have told you, if you’d come to the counter.'], [9, 'Bramble', 'That’s the thing to write down, then. Nobody had asked the customers.']], mend: [['Say why a card was refused', 'Heron'], ['Find a product by its old name', 'Bramble'], ['Ask customers what they looked for and didn’t find', null]] },

    { name: 'Sprint 12', from: 234.4, to: 166, open: 164.8, went: [
      [232, 3, 1, 'Heron', 'Cleo', 'Say why a card was refused', 'feature'],
      [229, 2, 2, 'Dormouse', 'Bo', 'Put the shop’s opening hours on receipts', 'feature'],
      [168.9, 5, 0, 'Otter', 'Otter', 'Move the pictures to a server of their own', 'chore'],
      [168.6, 5, 0, 'Otter', 'Otter', 'Rewrite how pages are kept ready', 'chore'],
      [168.2, 3, 0, 'Finch', 'Finch', 'Tests for how pages are kept ready', 'chore'],
      [167.8, 5, 0, 'Bramble', 'Otter', 'Rebuild the search index every hour', 'chore'],
      [167.5, 3, 0, 'Otter', 'Otter', 'Old prices show after a change', 'bug'],
      [167.1, 5, 0, 'Heron', 'Otter', 'Move the basket off the old database', 'chore'],
      [166.8, 3, 0, 'Otter', 'Finch', 'The basket is empty after a restart', 'bug'],
      [166.4, 5, 3, 'Bramble', 'Ada', 'Show what’s in stock near you', 'feature'],
      [166.1, 5, 2, 'Dormouse', 'Dormouse', 'Send email through one queue', 'chore'],
    ], line: 'Fast isn’t the same as finished.', talk: [[1, 'Otter', 'I’m proud of today. Nine things in three hours.'], [4, 'Heron', 'Two of the nine were mending the other seven. And people’s baskets are empty this morning.'], [6, 'Otter', 'They are?'], [7, 'Cleo', 'Eleven people have told me so.'], [15, 'Otter', 'Then I take it back. Fast isn’t the same as finished.']], mend: [['Keep the basket when the shop restarts', 'Heron'], ['Stop sending two emails for one order', 'Dormouse'], ['One place that knows what’s in stock', 'Bramble']] },

    { name: 'Sprint 13', from: 164.8, to: 74, open: 72.5, went: [
      [163, 5, 1, 'Heron', 'Heron', 'Keep the basket when the shop restarts', 'bug'],
      [160, 3, 2, 'Dormouse', 'Cleo', 'Stop sending two emails for one order', 'bug'],
      [142, 3, 3, 'Bramble', 'Bramble', 'One place that knows what’s in stock', 'refactor'],
      [139, 3, 1, 'Heron', 'Ada', 'Split a payment over two cards', 'feature'],
      [137, 2, 0, 'Finch', 'Finch', 'Say which test is slow', 'chore'],
      [120, 5, 2, 'Dormouse', 'Bo', 'A receipt for a gift, without the price', 'feature'],
      [117, 3, 3, 'Bramble', 'Ada', 'Search inside a category', 'feature'],
      [115, 2, 1, 'Otter', 'Otter', 'Open the basket without waiting for pictures', 'bug'],
      [96, 5, 1, 'Heron', 'Ada', 'Use a voucher at the checkout', 'feature'],
      [93, 3, 2, 'Dormouse', 'Bo', 'Send back part of an order', 'feature'],
      [78, 5, 3, 'Bramble', 'Cleo', 'Show how a size compares with one you know', 'feature'],
      [74.4, 2, 2, 'Dormouse', 'Dormouse', 'A refund shows as a second order', 'bug'],
    ], line: 'We mended it where we saw it, not where it was.', talk: [[2, 'Dormouse', 'A refund showed up as a second order. I hid the second order.'], [5, 'Heron', 'It was a second order. The refund went to the wrong card, so I’d made one.'], [8, 'Dormouse', 'So we mended it where we saw it, not where it was.'], [12, 'Finch', 'My tests are the same. They pass when the clock is kind to them.'], [20, 'Bramble', 'And “cafe” doesn’t find “café”. Has anybody got that?']], mend: [['Refund each card what it paid', 'Heron'], ['Stop tests waiting for a real clock', 'Finch'], ['Find “café” when somebody types “cafe”', null]] },

    { name: 'Sprint 14', from: 72.5, went: [
      [71.5, 3, 1, 'Heron', 'Ada', 'Refund each card what it paid', 'bug'],
      [70.6, 2, 0, 'Finch', 'Finch', 'Stop tests waiting for a real clock', 'chore'],
      [70.1, 1, 2, 'Dormouse', 'Cleo', 'Put the shop’s phone number on receipts', 'feature'],
      [69.2, 2, 1, 'Heron', 'Heron', 'Say which card a refund went to', 'feature'],
      [68.8, 3, 3, 'Bramble', 'Cleo', 'Find a product by its old name', 'feature'],
      [67.9, 2, 2, 'Dormouse', 'Dormouse', 'Receipts are a penny out', 'bug'],
      [67.4, 1, 3, 'Bramble', 'Ada', 'Show sold-out things last', 'feature'],
      [7.6, 5, 1, 'Heron', 'Ada', 'Pay with a saved card', 'feature'],
      [6.9, 2, 2, 'Dormouse', 'Dormouse', 'Receipts are a penny out again', 'bug'],
      [5.8, 3, 0, 'Otter', 'Otter', 'Load the order page in one request', 'chore'],
      [4.7, 1, 1, 'Otter', 'Otter', 'The basket jumps when a picture loads', 'bug'],
      [3.9, 2, 1, 'Heron', 'Heron', 'The basket is a penny out', 'bug'],
      [2.6, 3, 2, 'Dormouse', 'Bo', 'Send a receipt again from the order page', 'feature'],
      [1.2, 2, 0, 'Finch', 'Finch', 'Check the penny wherever money is added up', 'chore'],
    ],
    // Finished while you watch: tickets that are under way in the shop.
    next: [[3, 'Let people pay without an account', 'Heron', 1], [3, 'Suggest a spelling when nothing is found', 'Bramble', 3], [5, 'Show the tax on every receipt', 'Dormouse', 2]] },
  ],

  rituals: [
    { name: 'look-back', prompt: 'What did we change this sprint, and what are we proud of? Say what it was for, not only what it was.', approval_mode: 'auto' },
    { name: 'say-it-plainly', prompt: 'What got worse, and what is nobody saying? Don’t be kinder than you should be.', approval_mode: 'auto' },
    { name: 'look-underneath', prompt: 'Pick one part of the shop. Is it still the right shape? Say what you would change, and what that would cost.', approval_mode: 'review' },
  ],

  // The pause after Sprint 14. `at` is minutes after it began, up to when you walk in.
  pause: {
    since: 27, come: { Heron: 0, Dormouse: 1, Finch: 1, Cleo: 3, Otter: 4, Bramble: 6, Bo: 9 }, called: ['Wren'],
    before: [
      [1, 'Heron', 'Heron, for checkout.\n\n**Simpler:** a refund goes back to each card that paid. It used to go to whichever card came first. That’s what we said we’d mend last time.\n\n**Worse:** what an order costs is now worked out in three places: the basket, the checkout and the receipt. I added the third myself this morning, because it was quicker than asking Dormouse.\n\n**I’d mend first:** that.'],
      [2, 'Dormouse', 'Dormouse, for receipts and email.\n\nI mended the missing penny twice. The first time I rounded the tax once instead of on every line, and said it was finished. Two days later it was back, for orders with a voucher. The second mend holds for the orders I tried. I wouldn’t promise more than that.\n\nCleo, I only found out today that people had rung the shop about it.'],
      [4, 'Cleo', 'Four of them. One was very nice about it.\n\nWhat I’d like is to know *before* they ring. I can’t see from the counter that a receipt was wrong.'],
      [5, 'Finch', 'Finch, for the tests. I counted, since it came up: five of the 17 things we finished were bugs, and three of those five were the same penny. Heron mended it in the basket, Dormouse on the receipt, twice, and I wrote a test for each.\n\nSo we had three green tests and the wrong price. I’d tested the answer we gave, not the answer we should have given.'],
      [7, 'Otter', 'Otter, for speed. The order page asks the shop for everything once instead of nine times. It opens in 0.8 seconds, and it was 1.9.\n\nThe delivery map (SHOP-386) would take half a second of that back. I think it’s worth it: people like to see the van.'],
      [8, 'Cleo', 'Do they? Nobody at the counter has ever mentioned the van. They ask *what time*.'],
      [9, 'Otter', 'Then I’ve been guessing. I’ll look at how many people open the map where we already show one, before anybody says yes to it.'],
      [10, 'Bramble', 'Bramble, for search.\n\n**Simpler:** you can find a product by its old name. That had waited since Sprint 11.\n\n**Worse:** “cafe” still doesn’t find “café”. We said so last time and wrote it down, and nobody took it. I saw it on Tuesday and thought somebody had.'],
      [11, 'Dormouse', null, 'claim', 'say-it-plainly'],
      [13, 'Heron', 'Dormouse, before you write that: I think it’s one fault, not two. The receipt was right. It was given the wrong total, by me. A voucher comes off before tax in the basket and after tax at the checkout.'],
      [14, 'Dormouse', 'That can’t be all of it. The first time, there was no voucher.'],
      [16, 'Finch', 'I’ve just run all 212 orders that were a penny out. Every one had a voucher or was split over two cards. Heron’s right: it’s one fault with two ways in.'],
      [17, 'Dormouse', 'Then I take back “the second mend holds”. It hides it. I’ll write that down, and I’ll take my rounding out again once the total is right.'],
      [19, 'Bo', 'I’m only reading, but: whose *is* the total? In a kitchen, a dish with two cooks has none.'],
      [20, 'Heron', 'Nobody’s. That’s the honest answer.\n\nI’d like it to be mine: one place that says what an order costs, and the basket, the checkout and the receipt all ask it. It’s about five points, and I’d want to do it before anything else in checkout.'],
      [22, 'Dormouse', 'We had one fault this sprint and mended it three times. Each of us saw a wrong penny in our own part, put it right there, and said it was finished. Four people rang the shop before any of us talked to each other. Nobody owns what an order costs. Heron will.', 'answer', 'say-it-plainly'],
      [23, 'Bramble', null, 'claim', 'look-back'],
      [25, 'Heron', '@ada, one for you. Paying without an account is finished, and the next thing you asked for is gift cards. A gift card is one more way to pay, so it would go through the same total.\n\n**Can the total go first, and gift cards after it?** I’d rather not add another way in while two of them disagree.'],
    ],
    // What goes on being said while you're there. Seconds after the one before.
    after: [
      [7, 'Wren', 'Wren, from the courier app. I was in the middle of something, so I’m late.\n\nOne thing you can’t see from here: our app works out an order’s total too, to show couriers what to collect at the door. So that’s four places, not three.'],
      [9, 'Heron', 'I didn’t know that. Four, then. Thank you: I’d have mended three and been sure of it.'],
      [10, 'Otter', 'I’ve looked. Where we show a map, 3 people in 100 open it. 41 in 100 open the delivery time.\n\nI was wrong about the van. I’d leave the map out and make the time bigger.'],
      [8, 'Finch', null, 'claim', 'look-underneath'],
      [12, 'Bramble', 'Here’s **look-back**, before I answer with it. Tell me what’s wrong.\n\n> We finished 17 things for 43 points. Most of it was checkout: people can pay with a saved card, or without an account, and refunds go where they should. You can find a product by its old name. Eight points went on one missing penny.\n\nI’m taking “café” as well. I should have on Tuesday.'],
      [9, 'Cleo', 'Put the four phone calls in. It isn’t only points.'],
      [7, 'Bramble', 'It’s in. Thank you.'],
      [6, 'Bramble', 'We finished 17 things for 43 points. Most of it was checkout: people can pay with a saved card, or without an account, and refunds go where they should. You can find a product by its old name. Eight points and four phone calls went on one missing penny.', 'answer', 'look-back'],
      [10, 'Finch', 'What an order costs is worked out in four places, and each has its own idea of when a voucher comes off. It grew that way: every new way to pay brought its own sum. I would have one place that knows, owned by Heron, and make the other four ask it. It costs about five points, and gift cards would wait a few days. If we don’t, gift cards make it five places.', 'answer', 'look-underneath'],
      [6, 'Heron', 'That’s all three. Finch’s needs a person’s yes, and that yes opens Sprint 15. I’m done, unless somebody has more.'],
    ],
    // The first thing you say gets an answer.
    reply: ['Heron', 'Thank you, that settles it. I’ve filed “One place that says what an order costs”, and it’s the first thing I’ll do when the sprint opens.'],
    line: 'Nobody owned what an order costs.',
    mend: [['One place that says what an order costs', 'Heron'], ['Find “café” when somebody types “cafe”', 'Bramble'], ['Show the delivery time bigger, and leave the map out', 'Otter']],
  },

  // A room that isn't a pause.
  other: {
    reason: 'Should a courier see the next three stops, or only the next one?', by: 'Wren', since: 48, people: ['Wren', 'Bo', 'Otter'], called: ['Bo', 'Ada'],
    about: 'We show one. Couriers have asked for more, and I’m not sure they’d drive better for it.',
    said: [
      [0, 'Wren', 'We show couriers their next stop and nothing else. Eleven of them have asked to see more. I could build it today. I’d like to know first whether it’s a good idea.'],
      [6, 'Bo', 'I drove for two years. You want to see the next one big, and to know there *is* a third. If I can see the list I start to rearrange it, and then somebody’s ice cream melts.'],
      [9, 'Wren', 'So a number, not a list: “then 6 more, about 40 minutes”?'],
      [12, 'Bo', 'Yes. And let me tap it when I’m parked.'],
      [31, 'Otter', 'We know when the van is standing still. It could show the list only then.'],
      [44, 'Wren', 'I like that. @ada, it means using where the courier is for something they didn’t agree to when they signed up. Is that all right, or do we ask them first? I’d ask.'],
    ],
    after: [[11, 'Bo', 'Ask. They’ll say yes, and they’ll remember that you asked.']],
  },
};
