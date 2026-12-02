import { SlashCommandBuilder } from 'discord.js';
import { getGuildConfig } from '../../services/config/guildConfig.js';
import { withErrorHandling, createError, ErrorTypes } from '../../utils/errorHandler.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { SPIN_TYPE_LABELS, getSpinTypes, normalizeSpinType } from '../../config/ocSpin.js';
import { buildSpinListEmbeds } from '../../utils/spinListEmbeds.js';

function addCategoryDropdown(option) {
    return option
        .setName('type')
        .setDescription('Choose a spin category, or leave empty to show all')
        .setRequired(false)
        .addChoices(...Object.entries(SPIN_TYPE_LABELS).map(([value, name]) => ({ name, value })));
}

export default {
    data: new SlashCommandBuilder()
        .setName('spin-list')
        .setDescription('View spin categories, outcomes, and odds')
        .addStringOption(addCategoryDropdown)
        .addStringOption(option => option
            .setName('custom_type')
            .setDescription('Optional key for a custom spin category')
            .setRequired(false)
            .setMaxLength(32)),
    category: 'Fun',

    execute: withErrorHandling(async (interaction, config, client) => {
        const deferred = await InteractionHelper.safeDefer(interaction);
        if (!deferred) return;

        const dropdownType = interaction.options.getString('type');
        const customType = interaction.options.getString('custom_type');
        if (dropdownType && customType) {
            throw createError('Choose one category', ErrorTypes.VALIDATION, 'Choose a category from the dropdown or enter a custom category key, not both.');
        }

        const guildConfig = await getGuildConfig(client, interaction.guildId);
        const requestedType = normalizeSpinType(customType || dropdownType);
        const spinTypes = requestedType ? [requestedType] : getSpinTypes(guildConfig);
        const knownTypes = getSpinTypes(guildConfig);

        if (spinTypes.some(type => !knownTypes.includes(type))) {
            throw createError('Spin category not found', ErrorTypes.VALIDATION, 'That spin category does not exist.');
        }

        const embeds = spinTypes.flatMap(type => buildSpinListEmbeds(guildConfig, type));
        if (embeds.length === 0) {
            throw createError('No spin categories', ErrorTypes.VALIDATION, 'There are no spin categories to list.');
        }

        for (let index = 0; index < embeds.length; index += 10) {
            const batch = embeds.slice(index, index + 10);
            if (index === 0) {
                await InteractionHelper.safeEditReply(interaction, { embeds: batch });
            } else {
                await interaction.followUp({ embeds: batch });
            }
        }
    }, { command: 'spin-list' }),
};
