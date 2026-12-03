const RESPONSE_OPENERS = [
    'A little thought from my notebook:',
    'Here is my honest answer:',
    'Let me say this gently:',
    'From my corner of the world:',
    'I have been thinking about it, and:',
    'With a warm little smile:',
    'My thoughtful mage opinion is:',
    'If I may add something kind:',
    'This is what comes to mind:',
    'I want to answer you with care:',
];

const RESPONSE_CLOSERS = [
    'I am glad we can share this moment.',
    'I mean that with care.',
    'That is the gentle truth of it.',
    'I hope this adds a little warmth to your day.',
    'I am here if you would like to continue.',
    'You deserve kindness while you think it over.',
    'I appreciate you bringing this to me.',
    'We can take it one step at a time.',
    'I am quietly cheering for you.',
    'That is my thought, and I am happy to listen.',
    'I hope you can be a little kinder to yourself, too.',
    'There is no rush; we can take our time.',
    'I am glad you trusted me with the conversation.',
    'I hope something lovely finds you today.',
    'You can always tell me a little more when you are ready.',
    'I will keep a little space open for this conversation.',
    'Even small moments like this can matter.',
    'I am wishing you a softer rest of the day.',
    'Thank you for letting me be part of this moment.',
    'I will be right here, ready to listen.',
];

export const EXTRA_RESPONSES_PER_CATEGORY = 200;

export function addResponseVariations(responses, count = EXTRA_RESPONSES_PER_CATEGORY) {
    const baseResponses = [...new Set(responses.map(response => response.trim()).filter(Boolean))];
    const seen = new Set(baseResponses);
    const additions = [];

    for (const opener of RESPONSE_OPENERS) {
        for (const response of baseResponses) {
            for (const closer of RESPONSE_CLOSERS) {
                const variation = `${opener} ${response} ${closer}`;
                if (!seen.has(variation)) {
                    seen.add(variation);
                    additions.push(variation);
                    if (additions.length === count) {
                        return [...baseResponses, ...additions];
                    }
                }
            }
        }
    }

    throw new Error(`Could only generate ${additions.length} unique response variations; ${count} requested.`);
}
