export function demonstrateContinuity(items: string[]): string[] {
    if (items.length > 0) {
        const longDescription =
            'This intentionally long string wraps across multiple visual lines when word wrap is enabled so you can verify that every rainbow indentation guide continues down through the wrapped continuation lines with zero gaps.';

        // Empty line above should keep all 2 indent guides continuous.

        const result = items.map((item) => {
            if (item.trim().length > 0) {
                return `${longDescription}: ${item}`;

            }
            return item;
        });

        return result;
    }

    return [];
}
