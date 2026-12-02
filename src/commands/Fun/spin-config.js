import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { createEmbed } from '../../utils/embeds.js';
import { getGuildConfig, setGuildConfig } from '../../services/config/guildConfig.js';
import { withErrorHandling, createError, ErrorTypes } from '../../utils/errorHandler.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { logger } from '../../utils/logger.js';
import { SPIN_TABLES, SPIN_TYPE_LABELS, SPIN_RARITY_WEIGHTS, SPIN_RARITY_COLORS, getSpinTable, normalizeSpinType, getSpinTypes } from '../../config/ocSpin.js';

function getTypeOption(option, required = true) {
    return option
        .setName('type')
        .setDescription('Category key, such as race or a custom category')
        .setRequired(required)
        .setMaxLength(32);
}

function getListTypeOption(option) {
    return option
        .setName('type')
        .setDescription('Choose a built-in spin category')
        .setRequired(false)
        .addChoices(...Object.entries(SPIN_TYPE_LABELS).map(([value, name]) => ({ name, value })));
}

function getConfiguredTables(config) {
    return { ...(config.spinTables || {}) };
}

function getOptionalStringOption(interaction, subcommand, optionName) {
    const subcommandData = interaction.options.data?.find(option => option.name === subcommand);
    if (!subcommandData?.options?.some(option => option.name === optionName)) {
        return null;
    }
    return interaction.options.getString(optionName);
}

function getOptionalStringOption(interaction, subcommand, optionName) {
    const subcommandData = interaction.options.data?.find(option => option.name === subcommand);
    const hasOption = subcommandData?.options?.some(option => option.name === optionName);
    return hasOption ? interaction.options.getString(optionName) : null;
}

export default {
    data: new SlashCommandBuilder()
        .setName('spin-config')
        .setDescription('Customize the results and rarities for spin categories')
        .addSubcommand(subcommand => subcommand
            .setName('create')
            .setDescription('Create a new custom spin category')
            .addStringOption(option => option
                .setName('type')
                .setDescription('Unique category key')
                .setRequired(true)
                .setMaxLength(32))
            .addStringOption(option => option
                .setName('name')
                .setDescription('Display name for the category')
                .setRequired(true)
                .setMaxLength(32)))
        .addSubcommand(subcommand => subcommand
            .setName('add')
            .setDescription('Add a result with its rarity to a spin category')
            .addStringOption(getTypeOption)
            .addStringOption(option => option
                .setName('rarity')
                .setDescription('Rarity label, such as Common, Ancient, Mythic, or ???')
                .setRequired(true)
                .setMaxLength(32))
            .addStringOption(option => option
                .setName('result')
                .setDescription('The result users can spin')
                .setRequired(true)
                .setMaxLength(100)))
        .addSubcommand(subcommand => subcommand
            .setName('remove')
            .setDescription('Remove a result from a spin category')
            .addStringOption(getTypeOption)
            .addStringOption(option => option
                .setName('result')
                .setDescription('The exact result to remove')
                .setRequired(true)
                .setMaxLength(100)))
        .addSubcommand(subcommand => subcommand
            .setName('reset')
            .setDescription('Restore a category to the default results')
            .addStringOption(getTypeOption))
        .addSubcommand(subcommand => subcommand
            .setName('list')
            .setDescription('Show the current results and rarities')
            .addStringOption(getListTypeOption)
            .addStringOption(option => option
                .setName('custom_type')
                .setDescription('Optional custom category key instead of a built-in category')
                .setRequired(false)
                .setMaxLength(32)))
        .addSubcommand(subcommand => subcommand
            .setName('rename')
            .setDescription('Change the display name of a spin category')
            .addStringOption(getTypeOption)
            .addStringOption(option => option
                .setName('name')
                .setDescription('The new display name')
                .setRequired(true)
                .setMaxLength(32))),
    category: 'Fun',

    execute: withErrorHandling(async (interaction, config, client) => {
        const deferred = await InteractionHelper.safeDefer(interaction);
        if (!deferred) return;

        const subcommand = interaction.options.getSubcommand();
        if (subcommand !== 'list' && !interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
            throw createError('Missing permission', ErrorTypes.PERMISSION, 'You need the **Manage Server** permission to customize spin categories.');
        }

        const listType = subcommand === 'list' ? getOptionalStringOption(interaction, subcommand, 'type') : null;
        const customListType = subcommand === 'list' ? getOptionalStringOption(interaction, subcommand, 'custom_type') : null;
        const selectedType = subcommand === 'list'
            ? customListType || listType
            : interaction.options.getString('type');
        if (customListType && listType) {
            throw createError('Choose one category', ErrorTypes.VALIDATION, 'Choose either a built-in category from the dropdown or enter a custom category key, not both.');
        }
        const type = normalizeSpinType(selectedType);
        const guildConfig = await getGuildConfig(client, interaction.guildId);
        const tables = getConfiguredTables(guildConfig);

        if (subcommand === 'list') {
            try {
                const spinTypes = type ? [type] : getSpinTypes(guildConfig);
                const knownTypes = getSpinTypes(guildConfig);
                if (spinTypes.some(spinType => !knownTypes.includes(spinType))) {
                    throw createError('Invalid spin type', ErrorTypes.VALIDATION, 'That spin category does not exist.');
                }

                const embeds = spinTypes.flatMap(spinType => buildSpinListEmbeds(guildConfig, spinType));
                for (let index = 0; index < embeds.length; index += 10) {
                    const batch = embeds.slice(index, index + 10);
                    if (index === 0) {
                        await InteractionHelper.safeEditReply(interaction, { embeds: batch });
                    } else {
                        await interaction.followUp({ embeds: batch });
                    }
                }
            } catch (error) {
                logger.error('Spin list display failed', {
                    command: 'spin-config',
                    subcommand,
                    selectedType: type || 'all',
                    guildId: interaction.guildId,
                    traceId: interaction.traceId,
                    error: error.message,
                    stack: error.stack,
                });
                throw error;
            }
            return;
        }

        if (subcommand === 'create') {
            const name = interaction.options.getString('name').trim();
            if (!type || getSpinTypes(guildConfig).includes(type)) {
                throw createError('Category already exists', ErrorTypes.VALIDATION, `The **${type}** category already exists.`);
            }
            tables[type] = [];
            await setGuildConfig(client, interaction.guildId, {
                ...guildConfig,
                spinTables: tables,
                spinNames: { ...(guildConfig.spinNames || {}), [type]: name },
            });
            await InteractionHelper.safeEditReply(interaction, {
                embeds: [createEmbed({ title: 'Spin Category Created', description: `Created **${name}**. Add results with **/spin-config add** using type **${type}**.`, color: '#2ECC71' })],
            });
            return;
        }

        if (!type || !getSpinTypes(guildConfig).includes(type)) {
            throw createError('Invalid spin type', ErrorTypes.VALIDATION, 'That spin category does not exist. Create it first with **/spin-config create**.');
        }

        if (subcommand === 'rename') {
            const name = interaction.options.getString('name').trim();
            const names = { ...(guildConfig.spinNames || {}), [type]: name };
            await setGuildConfig(client, interaction.guildId, { ...guildConfig, spinNames: names });
            await InteractionHelper.safeEditReply(interaction, {
                embeds: [createEmbed({ title: 'Spin Name Updated', description: `The **${SPIN_TYPE_LABELS[type]}** category is now displayed as **${name}**.`, color: '#2ECC71' })],
            });
            return;
        }

        if (subcommand === 'add') {
            const rarity = interaction.options.getString('rarity').trim();
            const result = interaction.options.getString('result').trim();
            const table = [...getSpinTable(guildConfig, type)];
            table.push([rarity, result]);
            tables[type] = table;
            await setGuildConfig(client, interaction.guildId, { ...guildConfig, spinTables: tables });
            await InteractionHelper.safeEditReply(interaction, {
                embeds: [createEmbed({ title: 'Spin Result Added', description: `Added **${result}** to **${SPIN_TYPE_LABELS[type]}** with rarity **${rarity}**.`, color: '#2ECC71' })],
            });
            return;
        }

        if (subcommand === 'remove') {
            const result = interaction.options.getString('result').trim();
            const table = [...getSpinTable(guildConfig, type)];
            const updated = table.filter(([, value]) => value.toLowerCase() !== result.toLowerCase());
            if (updated.length === table.length) {
                throw createError('Result not found', ErrorTypes.VALIDATION, `**${result}** is not in the **${SPIN_TYPE_LABELS[type]}** table.`);
            }
            if (updated.length === 0) {
                throw createError('Cannot empty category', ErrorTypes.VALIDATION, 'A spin category must have at least one result.');
            }
            tables[type] = updated;
            await setGuildConfig(client, interaction.guildId, { ...guildConfig, spinTables: tables });
            await InteractionHelper.safeEditReply(interaction, {
                embeds: [createEmbed({ title: 'Spin Result Removed', description: `Removed **${result}** from **${SPIN_TYPE_LABELS[type]}**.`, color: '#E67E22' })],
            });
            return;
        }

        if (subcommand === 'reset') {
            delete tables[type];
            await setGuildConfig(client, interaction.guildId, { ...guildConfig, spinTables: tables });
            await InteractionHelper.safeEditReply(interaction, {
                embeds: [createEmbed({ title: 'Spin Category Reset', description: `**${SPIN_TYPE_LABELS[type]}** is back to its default table.`, color: '#3498DB' })],
            });
            return;
        }

    }, { command: 'spin-config' }),
};

function buildSpinListEmbeds(config, type) {
    const table = getSpinTable(config, type);
    if (table.length === 0) {
        return [createEmbed({
            title: `${getSpinTypeLabel(config, type)} Spin List`,
            description: 'No results configured yet.',
            color: '#3498DB',
        })];
    }

    const rarityOrder = Object.keys(SPIN_RARITY_WEIGHTS);
    const rarities = [...new Set(table.map(([rarity]) => rarity))].sort((left, right) => {
        const leftIndex = rarityOrder.indexOf(left);
        const rightIndex = rarityOrder.indexOf(right);
        if (leftIndex === -1 && rightIndex === -1) return left.localeCompare(right);
        if (leftIndex === -1) return 1;
        if (rightIndex === -1) return -1;
        return leftIndex - rightIndex;
    });
    const totalWeight = rarities.reduce((total, rarity) => total + (SPIN_RARITY_WEIGHTS[rarity] || 0), 0);
    const fields = [];

    for (const rarity of rarities) {
        const entries = table.filter(([entryRarity]) => entryRarity === rarity);
        const rarityChance = totalWeight > 0
            ? ((SPIN_RARITY_WEIGHTS[rarity] || 0) / totalWeight) * 100
            : 0;
        const resultChance = rarityChance / entries.length;
        let value = '';
        for (const [, result] of entries) {
            const line = `• **${result}**\n${resultChance.toFixed(2)}% chance`;
            if (value && `${value}\n${line}`.length > 1000) {
                fields.push({
                    name: `${rarity} · ${rarityChance.toFixed(2)}%`,
                    value,
                    inline: true,
                });
                value = line;
            } else {
                value = value ? `${value}\n${line}` : line;
            }
        }
        if (value) {
            fields.push({
                name: `${rarity} · ${rarityChance.toFixed(2)}%`,
                value,
                inline: true,
            });
        }
    }

    const embedPages = [];
    for (let index = 0; index < fields.length; index += 25) {
        embedPages.push(createEmbed({
            title: `${getSpinTypeLabel(config, type)} Spin List${fields.length > 25 ? ` · Page ${Math.floor(index / 25) + 1}` : ''}`,
            description: `**${table.length} possible results**\nEach rarity shows its category chance; each result shows its individual chance.`,
            fields: fields.slice(index, index + 25),
            color: '#7776E8',
        }).setFooter({ text: 'Rarity chances are normalized across the rarities used in this category.' }));
    }
    return embedPages;
}