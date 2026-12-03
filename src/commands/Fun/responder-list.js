import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { createEmbed } from '../../utils/embeds.js';
import { withErrorHandling, createError, ErrorTypes } from '../../utils/errorHandler.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { FRIENDLY_RESPONSES, TSUNDERE_GIFS, ROXY_PROFILE } from '../../events/messageCreate.js';

const CATEGORY_LABELS = {
    funny: 'Funny',
    flirty: 'Flirty',
    greeting: 'Greetings',
    help: 'Help',
    thanks: 'Thanks',
    sad: 'Sad & Comforting',
    annoyed: 'Annoyed & Frustrated',
    identity: 'About Her',
    food: 'Favorite Food',
    favorites: 'Favorite Things',
    hobbies: 'Hobbies',
    music: 'Music',
    followup: 'Conversation Follow-ups',
    mood: 'Her Mood',
    compliment: 'Compliments',
    apology: 'Apologies',
    bored: 'Bored & Looking For Fun',
    excited: 'Excited',
    confused: 'Confused',
    goodbye: 'Goodbyes',
    roleplay: 'Roleplay',
    weather: 'Weather',
    time: 'Time',
    sleep: 'Sleepy',
    encouragement: 'Encouragement',
    celebration: 'Celebrations',
    game: 'Games & Challenges',
    opinion: 'Opinions',
    lore: 'Fantasy Lore',
    default: 'General Tsundere',
};

const RESPONSES_PER_PAGE = 10;

export default {
    data: new SlashCommandBuilder()
        .setName('responder-list')
        .setDescription('View the bot responder messages')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addStringOption(option => option
            .setName('category')
            .setDescription('Optional category key to view its replies')
            .setRequired(false)
            .setMaxLength(32))
        .addIntegerOption(option => option
            .setName('page')
            .setDescription('Reply page number when viewing a category')
            .setRequired(false)
            .setMinValue(1)
            .setMaxValue(100)),
    category: 'Fun',

    execute: withErrorHandling(async (interaction) => {
        const deferred = await InteractionHelper.safeDefer(interaction, { ephemeral: true });
        if (!deferred) return;

        if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
            throw createError(
                'Missing permission',
                ErrorTypes.PERMISSION,
                'You need the **Manage Server** permission to view responder messages.',
            );
        }

        const category = interaction.options.getString('category')?.trim().toLowerCase();
        const requestedPage = interaction.options.getInteger('page') || 1;

        if (category && !FRIENDLY_RESPONSES[category]) {
            throw createError('Unknown response category', ErrorTypes.VALIDATION, 'That category does not exist. Use `/responder-list` to see category keys.');
        }

        let title = 'Roxy Responder Catalog';
        let description;
        let fields = [];

        if (category) {
            const responses = FRIENDLY_RESPONSES[category];
            const pageCount = Math.ceil(responses.length / RESPONSES_PER_PAGE);
            const page = Math.min(requestedPage, pageCount);
            const pageResponses = responses.slice((page - 1) * RESPONSES_PER_PAGE, page * RESPONSES_PER_PAGE);
            title = `${CATEGORY_LABELS[category] || category} Replies`;
            description = pageResponses.map((response, index) => {
                const responseNumber = (page - 1) * RESPONSES_PER_PAGE + index + 1;
                return `**${responseNumber}.** ${response}`;
            }).join('\n\n');
            description += `\n\n**GIF reactions:** ${(TSUNDERE_GIFS[category] || []).length}`;
            fields = [{ name: `Page ${page} of ${pageCount}`, value: `${responses.length} replies in this category`, inline: false }];
        } else {
            const categorySummary = Object.entries(FRIENDLY_RESPONSES)
                .map(([key, responses]) => `• **${CATEGORY_LABELS[key] || key}** (\`${key}\`) — ${responses.length} replies`)
                .join('\n');
            description = `**${Object.keys(FRIENDLY_RESPONSES).length} categories · 200 extra variations per category**\n\n${categorySummary}\n\nBrowse a category with \\`/responder-list category:<key> page:1\\`.`;
            fields = [{
                name: 'Character Profile',
                value: [
                    `**Name:** ${ROXY_PROFILE.name}`,
                    `**Role:** ${ROXY_PROFILE.role}`,
                    `**Traits:** ${ROXY_PROFILE.traits.join(', ')}`,
                    `**Likes:** ${ROXY_PROFILE.likes.join(', ')}`,
                    `**Dislikes:** ${ROXY_PROFILE.dislikes.join(', ')}`,
                    `**Habits:** ${ROXY_PROFILE.habits.join(', ')}`,
                    `**Boundaries:** ${ROXY_PROFILE.boundaries.join('; ')}`,
                ].join('\n'),
                inline: false,
            }];
        }

        await InteractionHelper.safeEditReply(interaction, {
            embeds: [createEmbed({
                title,
                description,
                fields,
                color: '#7776E8',
            })],
        });
    }, { command: 'responder-list' }),
};