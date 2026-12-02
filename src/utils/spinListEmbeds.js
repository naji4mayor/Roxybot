import { createEmbed } from './embeds.js';
import { SPIN_RARITY_WEIGHTS, getSpinTable, getSpinTypeLabel } from '../config/ocSpin.js';

export function buildSpinListEmbeds(config, type) {
    const table = getSpinTable(config, type);
    if (table.length === 0) {
        return [createEmbed({
            title: `${getSpinTypeLabel(config, type)} Spin List`,
            description: 'No results configured yet.',
            color: '#7776E8',
        })];
    }

    const rarityOrder = Object.keys(SPIN_RARITY_WEIGHTS);
    const availableRarities = [...new Set(table.map(([rarity]) => rarity))].sort((left, right) => {
        const leftIndex = rarityOrder.indexOf(left);
        const rightIndex = rarityOrder.indexOf(right);
        if (leftIndex === -1 && rightIndex === -1) return left.localeCompare(right);
        if (leftIndex === -1) return 1;
        if (rightIndex === -1) return -1;
        return leftIndex - rightIndex;
    });

    const totalWeight = availableRarities.reduce(
        (total, rarity) => total + (SPIN_RARITY_WEIGHTS[rarity] || 0),
        0,
    );

    const fields = availableRarities.map(rarity => {
        const entries = table.filter(([entryRarity]) => entryRarity === rarity);
        const rarityChance = totalWeight > 0
            ? ((SPIN_RARITY_WEIGHTS[rarity] || 0) / totalWeight) * 100
            : 0;
        const resultChance = entries.length > 0 ? rarityChance / entries.length : 0;
        const outcomes = entries
            .map(([, result]) => `• **${result}** — ${resultChance.toFixed(2)}%`)
            .join('\n');

        return {
            name: `${rarity}  |  ${rarityChance.toFixed(2)}%`,
            value: outcomes,
            inline: false,
        };
    });

    const pages = [];
    for (let index = 0; index < fields.length; index += 8) {
        pages.push(createEmbed({
            title: `${getSpinTypeLabel(config, type)} Spin List${fields.length > 8 ? ` · Page ${Math.floor(index / 8) + 1}` : ''}`,
            description: `**${table.length} possible outcomes**\n━━━━━━━━━━━━━━━━━━━━━━━━`,
            fields: fields.slice(index, index + 8),
            color: '#7776E8',
        }).setFooter({ text: 'Results show their individual chance within the selected rarity.' }));
    }

    return pages;
}
